import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { User } from '@supabase/supabase-js'
import { obtenerCliente, supabaseDisponible } from '@/lib/supabase'
import { compressImage } from '@/utils/image'

/** Versión del texto legal aceptado — cambia cuando la PTI se actualiza. */
export const VERSION_CONSENTIMIENTO = 'pti-2026-12-15'

export interface Perfil {
  id: string
  apodo: string
  nombre: string
  biografia: string
  avatar_url: string | null
  huellas: number
  huellas_mes: number
  en_bienvenida: boolean
  demo: boolean
}

type EstadoEnvio = 'reposo' | 'enviando' | 'enviado'
type EstadoVerificacion = 'reposo' | 'verificando'

const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Traduce los errores de Supabase a mensajes que se entienden. */
function mensajeError(base: string | undefined, contexto: 'envio' | 'verificacion'): string {
  const e = (base ?? '').toLowerCase()
  if (!e) return contexto === 'envio' ? 'No pudimos enviar el código.' : 'No pudimos verificar el código.'
  if (e.includes('rate') || e.includes('429') || e.includes('too many'))
    return 'Demasiados intentos. Espera unos minutos y prueba otra vez.'
  if (e.includes('not authorized') || e.includes('email_address_not_authorized'))
    return 'Los correos de prueba solo llegan a cuentas del equipo hasta configurar el dominio.'
  if (e.includes('network') || e.includes('fetch') || e.includes('failed to fetch'))
    return 'Sin conexión. Revisa tu red e inténtalo de nuevo.'
  if (e.includes('otp') || e.includes('token') || e.includes('expired') || e.includes('invalid'))
    return 'El código no es correcto o ya expiró. Pide uno nuevo.'
  if (e.includes('provider') && e.includes('not enabled'))
    return 'El acceso con Google aún no está habilitado en el proyecto.'
  return contexto === 'envio' ? 'No pudimos enviar el código.' : 'No pudimos verificar el código.'
}

/** Convierte la data URL JPEG que devuelve `compressImage` en un Blob. */
function dataUrlABlob(dataUrl: string): Blob {
  const coma = dataUrl.indexOf(',')
  if (coma < 0) throw new Error('No pudimos procesar la imagen.')
  const cabecera = dataUrl.slice(0, coma)
  const mime = /data:([^;]+)/.exec(cabecera)?.[1] ?? 'image/jpeg'
  const binario = atob(dataUrl.slice(coma + 1))
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

/** ¿El error es «esa tabla/columna no existe» (entorno parcial)? Esas se omiten sin fallar. */
function esTablaAusente(err: { code?: string; message?: string }): boolean {
  const codigo = err.code ?? ''
  const mensaje = (err.message ?? '').toLowerCase()
  return (
    codigo === '42P01' ||
    codigo === 'PGRST205' ||
    codigo === '42703' ||
    mensaje.includes('does not exist') ||
    mensaje.includes('could not find the table') ||
    mensaje.includes('schema cache')
  )
}

/** Traduce fallos de compresión/Storage a mensajes claros en español. */
function mensajeErrorFoto(base: string | undefined): string {
  const original = (base ?? '').trim()
  const e = original.toLowerCase()
  if (!e) return 'No pudimos guardar tu foto. Inténtalo otra vez.'
  if (
    e.includes('no es una imagen') ||
    e.includes('no pudimos leer la imagen') ||
    e.includes('no permite procesar') ||
    e.includes('elige una más ligera')
  )
    return original
  if (e.includes('network') || e.includes('fetch') || e.includes('failed'))
    return 'Sin conexión. Revisa tu red e inténtalo de nuevo.'
  if (
    e.includes('row-level security') ||
    e.includes('unauthorized') ||
    e.includes('permission') ||
    e.includes('jwt')
  )
    return 'Tu sesión expiró o no tienes permiso para cambiar la foto. Vuelve a iniciar sesión.'
  if (e.includes('mime') || e.includes('size') || e.includes('too large') || e.includes('payload'))
    return 'La imagen no cumple el formato o tamaño permitido (JPEG, PNG o WebP de hasta 2 MB).'
  if (e.includes('bucket') || e.includes('not found'))
    return 'El almacenamiento de fotos aún no está disponible. Inténtalo más tarde.'
  return 'No pudimos guardar tu foto. Inténtalo otra vez.'
}

/**
 * Sesión real del usuario (Supabase Auth).
 *
 * Mientras no hay sesión, la app sigue siendo la de siempre: local, con el
 * usuario demo `me`. Esta tienda solo añade la capa de cuenta verdadera.
 */
export const useSesionStore = defineStore('sesion', () => {
  const disponible = supabaseDisponible
  const cargando = ref(true)
  const usuario = ref<User | null>(null)
  const perfil = ref<Perfil | null>(null)
  const consentimientoPendiente = ref(false)

  const error = ref('')
  const correo = ref('')
  const codigo = ref('')
  const clave = ref('')
  const estadoEnvio = ref<EstadoEnvio>('reposo')
  const estadoVerificacion = ref<EstadoVerificacion>('reposo')
  /** 'entrando' abre sesión; 'creando' registra la cuenta nueva. */
  const estadoClave = ref<'reposo' | 'entrando' | 'creando'>('reposo')

  const dentro = computed(() => usuario.value !== null)
  const correoUsuario = computed(() => usuario.value?.email ?? '')

  /**
   * Id real del usuario en sesión (paso 3b).
   *
   * `perfiles.id` ES `auth.uid()`, sin columna intermedia: así lo fijan
   * `0002_esquema_espanol.sql:34` (`id uuid primary key references
   * auth.users (id)`), la política `entradas_alta_propia`
   * (`autor_id = auth.uid()`, línea 295-296) y el disparador de
   * `0003_perfil_al_registrar.sql:59-60`, que inserta el perfil con
   * `new.id` (el id de `auth.users`). Por eso el id del perfil sincronizado
   * y el id del usuario de Auth son el mismo valor; se prefiere el del
   * perfil cuando ya llegó y se cae al de Auth mientras tanto.
   */
  const idReal = computed<string | null>(() => perfil.value?.id ?? usuario.value?.id ?? null)

  /** Contraseña mínima aceptada. */
  const CLAVE_MINIMA = 8

  /** Traduce los fallos de contraseña a mensajes que se entienden. */
  function mensajeErrorClave(base: string | undefined, modo: 'entrar' | 'crear'): string {
    const e = (base ?? '').toLowerCase()
    if (!e) return modo === 'entrar' ? 'No pudimos entrar.' : 'No pudimos crear la cuenta.'
    if (e.includes('invalid login') || e.includes('invalid_credentials'))
      return 'El correo o la contraseña no coinciden. Revísalos.'
    if (e.includes('already registered') || e.includes('already been registered'))
      return 'Ese correo ya tiene cuenta. Entra con tu contraseña.'
    if (e.includes('password') && e.includes('least'))
      return `La contraseña necesita al menos ${CLAVE_MINIMA} caracteres.`
    if (e.includes('rate') || e.includes('429') || e.includes('too many'))
      return 'Demasiados intentos. Espera unos minutos y prueba otra vez.'
    if (e.includes('network') || e.includes('fetch') || e.includes('failed to fetch'))
      return 'Sin conexión. Revisa tu red e inténtalo de nuevo.'
    if (e.includes('email') && e.includes('confirm'))
      return 'Revisa tu correo para confirmar la cuenta y luego entra.'
    return modo === 'entrar' ? 'No pudimos entrar.' : 'No pudimos crear la cuenta.'
  }

  /**
   * Entra con correo y contraseña (Supabase Auth). Si la cuenta no existe,
   * se puede crear con `crearCuenta`. No lanza excepciones.
   */
  async function entrarConClave() {
    error.value = ''
    const destino = correo.value.trim().toLowerCase()
    if (!CORREO_RE.test(destino)) {
      error.value = 'Escribe un correo válido, por ejemplo ana@correo.com'
      return
    }
    if (clave.value.length < CLAVE_MINIMA) {
      error.value = `La contraseña tiene al menos ${CLAVE_MINIMA} caracteres.`
      return
    }
    const cliente = obtenerCliente()
    if (!cliente) {
      error.value = 'El acceso aún no está disponible en esta versión.'
      return
    }

    estadoClave.value = 'entrando'
    const { err } = await tratar(
      cliente.auth.signInWithPassword({ email: destino, password: clave.value }),
    )
    estadoClave.value = 'reposo'
    if (err) {
      error.value = mensajeErrorClave(err.message, 'entrar')
      return
    }
    clave.value = ''
  }

  /** Crea la cuenta con correo y contraseña y entra directamente. */
  async function crearCuenta() {
    error.value = ''
    const destino = correo.value.trim().toLowerCase()
    if (!CORREO_RE.test(destino)) {
      error.value = 'Escribe un correo válido, por ejemplo ana@correo.com'
      return
    }
    if (clave.value.length < CLAVE_MINIMA) {
      error.value = `La contraseña necesita al menos ${CLAVE_MINIMA} caracteres.`
      return
    }
    const cliente = obtenerCliente()
    if (!cliente) {
      error.value = 'El registro aún no está disponible en esta versión.'
      return
    }

    estadoClave.value = 'creando'
    const { err } = await tratar(
      cliente.auth.signUp({
        email: destino,
        password: clave.value,
        options: {
          data: { full_name: destino.split('@')[0] },
          emailRedirectTo: `${window.location.origin}/acceso`,
        },
      }),
    )
    estadoClave.value = 'reposo'
    if (err) {
      error.value = mensajeErrorClave(err.message, 'crear')
      return
    }
    clave.value = ''
  }

  /* Suscripción viva a `onAuthStateChange`: arranca en `iniciar()` y se
     libera en `detener()`. Guardar la referencia evita doble registro si
     `iniciar()` se llama dos veces (p. ej. doble montaje en desarrollo). */
  let suscripcionAuth: { unsubscribe: () => void } | null = null

  /** Arranca la escucha de sesión. Se llama una vez, desde App.vue. */
  function iniciar() {
    const cliente = obtenerCliente()
    if (!cliente) {
      cargando.value = false
      return
    }
    if (suscripcionAuth) return

    /* Sin red, `getSession` puede rechazar (p. ej. al refrescar un token
       caducado): la app no se queda esperando ni deja un rechazo sin
       capturar; simplemente se queda en local/demo (`idReal` null) y
       `cargando` se apaga siempre en el `finally`. */
    void cliente.auth
      .getSession()
      .then(async ({ data }) => {
        usuario.value = data.session?.user ?? null
        if (usuario.value) await sincronizarPerfil()
      })
      .catch(() => {
        /* Red caída al restaurar la sesión: manda el modo local. */
      })
      .finally(() => {
        cargando.value = false
      })

    const { data } = cliente.auth.onAuthStateChange((_evento, session) => {
      usuario.value = session?.user ?? null
      if (usuario.value) {
        void sincronizarPerfil()
      } else {
        perfil.value = null
        consentimientoPendiente.value = false
      }
    })
    suscripcionAuth = data.subscription
  }

  /**
   * Deja de escuchar cambios de sesión (limpieza SPA): desuscribe el
   * listener de Auth. Volver a llamar a `iniciar()` lo rearma. Sin
   * suscripción activa no hace nada.
   */
  function detener() {
    suscripcionAuth?.unsubscribe()
    suscripcionAuth = null
  }

  /** Pide el código de 6 dígitos al correo. */
  async function enviarCodigo() {
    error.value = ''
    const destino = correo.value.trim().toLowerCase()
    if (!CORREO_RE.test(destino)) {
      error.value = 'Escribe un correo válido, por ejemplo ana@correo.com'
      return
    }
    const cliente = obtenerCliente()
    if (!cliente) {
      error.value = 'El acceso con correo aún no está disponible en esta versión.'
      return
    }

    estadoEnvio.value = 'enviando'
    const { err } = await tratar(
      cliente.auth.signInWithOtp({
        email: destino,
        options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/acceso` },
      }),
    )
    if (err) {
      estadoEnvio.value = 'reposo'
      error.value = mensajeError(err.message, 'envio')
      return
    }
    estadoEnvio.value = 'enviado'
  }

  /** Comprueba el código de 6 dígitos y abre la sesión. */
  async function verificarCodigo() {
    error.value = ''
    const destino = correo.value.trim().toLowerCase()
    const valor = codigo.value.trim()
    if (valor.length < 6) {
      error.value = 'El código tiene 6 dígitos.'
      return
    }
    const cliente = obtenerCliente()
    if (!cliente) return

    estadoVerificacion.value = 'verificando'
    const { err } = await tratar(cliente.auth.verifyOtp({ email: destino, token: valor, type: 'email' }))
    estadoVerificacion.value = 'reposo'
    if (err) {
      error.value = mensajeError(err.message, 'verificacion')
      return
    }
    codigo.value = ''
    estadoEnvio.value = 'reposo'
  }

  /** Abre la cuenta con Google (la sesión vuelve a /acceso). */
  async function entrarConGoogle() {
    error.value = ''
    const cliente = obtenerCliente()
    if (!cliente) return
    const { err } = await tratar(
      cliente.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/acceso` },
      }),
    )
    if (err) error.value = mensajeError(err.message, 'envio')
  }

  /** Cierra la sesión (los datos locales se quedan en el dispositivo). */
  async function salir() {
    const cliente = obtenerCliente()
    try {
      if (cliente) await cliente.auth.signOut()
    } catch {
      /* Sin red el cierre en servidor puede fallar: se cierra igual en local. */
    }
    usuario.value = null
    perfil.value = null
    consentimientoPendiente.value = false
    correo.value = ''
    estadoEnvio.value = 'reposo'
  }

  /**
   * Carga el perfil y comprueba si falta la autorización de privacidad.
   * Si el perfil no existe (cuentas antiguas al disparador), lo crea aquí:
   * RLS solo permite insertar el propio, así que no hay riesgo ajeno.
   */
  async function sincronizarPerfil() {
    try {
      await sincronizarPerfilInterno()
    } catch {
      /* Sin red (o con la BD caída) el perfil simplemente no se refresca:
         queda lo que hubiera (`usuario` de Auth sigue dando `idReal`) y la
         app sigue en local. Nunca lanza: se llama fire-and-forget desde
         `onAuthStateChange` y al arrancar. */
    }
  }

  async function sincronizarPerfilInterno() {
    const cliente = obtenerCliente()
    const id = usuario.value?.id
    if (!cliente || !id) return

    let { data, error: err } = await cliente.from('perfiles').select('*').eq('id', id).maybeSingle()
    if (err || !data) {
      const apodo = (usuario.value?.email?.split('@')[0] ?? 'explorador')
        .toLowerCase()
        .replace(/[^a-z0-9_.]+/g, '_')
        .replace(/^[_\.]+|[_\.]+$/g, '')
        .slice(0, 18)
      /* La foto que trae Google al registrarse (picture/avatar_url) se copia
         al perfil la primera vez, si existe. */
      const meta = usuario.value?.user_metadata as Record<string, unknown> | undefined
      const fotoGoogle =
        (typeof meta?.picture === 'string' && meta.picture.trim()) ||
        (typeof meta?.avatar_url === 'string' && meta.avatar_url.trim()) ||
        null
      const intento = await cliente.from('perfiles').insert({
        id,
        apodo: apodo.length >= 3 ? apodo : 'explorador',
        nombre: (usuario.value?.user_metadata?.full_name ?? usuario.value?.user_metadata?.name ?? 'Explorador').slice(0, 40),
        ...(fotoGoogle ? { avatar_url: fotoGoogle } : {}),
      })
      if (intento.error) return
      const reread = await cliente.from('perfiles').select('*').eq('id', id).maybeSingle()
      data = reread.data
      err = reread.error
    }
    if (err || !data) return
    perfil.value = data as Perfil

    const consent = await cliente
      .from('consentimientos')
      .select('id')
      .eq('usuario_id', id)
      .eq('tipo', 'privacidad')
      .limit(1)
    consentimientoPendiente.value = !(consent.data && consent.data.length > 0)
  }

  /** Guarda la autorización previa de tratamiento de datos (Ley 1581). */
  async function aceptarConsentimiento() {
    const cliente = obtenerCliente()
    const id = usuario.value?.id
    if (!cliente || !id) return false
    try {
      const { error: err } = await cliente.from('consentimientos').upsert(
        {
          usuario_id: id,
          tipo: 'privacidad',
          version: VERSION_CONSENTIMIENTO,
          ip: null,
        },
        { onConflict: 'usuario_id,tipo,version', ignoreDuplicates: true },
      )
      if (err) {
        error.value = 'No pudimos guardar tu autorización. Inténtalo otra vez.'
        return false
      }
    } catch {
      /* Sin red: mismo mensaje que un error del servidor, sin lanzar. */
      error.value = 'No pudimos guardar tu autorización. Inténtalo otra vez.'
      return false
    }
    consentimientoPendiente.value = false
    return true
  }

  /**
   * Sube la foto de perfil a Supabase Storage (bucket `avatars`), guarda la
   * URL pública en `perfiles.avatar_url` y refresca el perfil. Sin sesión o
   * sin cliente devuelve error sin lanzar excepciones.
   */
  async function subirAvatar(archivo: File): Promise<{ ok: boolean; error?: string }> {
    const cliente = obtenerCliente()
    const id = usuario.value?.id
    if (!cliente || !id) {
      return { ok: false, error: 'Inicia sesión para subir tu foto de perfil.' }
    }

    try {
      const dataUrl = await compressImage(archivo, 512, 0.8)
      const blob = dataUrlABlob(dataUrl)
      const ruta = `${id}/avatar.jpg`

      const { error: errSubida } = await cliente.storage
        .from('avatars')
        .upload(ruta, blob, { upsert: true, contentType: 'image/jpeg' })
      if (errSubida) return { ok: false, error: mensajeErrorFoto(errSubida.message) }

      /* Limpia objetos anteriores del mismo usuario para no acumular basura. */
      const { data: existentes } = await cliente.storage.from('avatars').list(id)
      const sobrantes = (existentes ?? [])
        .map((objeto) => objeto.name)
        .filter((nombre) => nombre !== 'avatar.jpg')
        .map((nombre) => `${id}/${nombre}`)
      if (sobrantes.length) {
        await cliente.storage.from('avatars').remove(sobrantes)
      }

      const { data: urlData } = cliente.storage.from('avatars').getPublicUrl(ruta)
      const url = urlData?.publicUrl
      if (!url) return { ok: false, error: 'No pudimos obtener el enlace de tu foto.' }

      const { error: errPerfil } = await cliente
        .from('perfiles')
        .update({ avatar_url: url })
        .eq('id', id)
      if (errPerfil) {
        return { ok: false, error: 'No pudimos guardar tu foto en el perfil. Inténtalo otra vez.' }
      }

      await sincronizarPerfil()
      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        error: mensajeErrorFoto(error instanceof Error ? error.message : undefined),
      }
    }
  }

  /**
   * Quita la foto de perfil: deja `avatar_url` en null y borra el objeto
   * del bucket `avatars` si existe. No lanza excepciones.
   */
  async function quitarFoto(): Promise<{ ok: boolean; error?: string }> {
    const cliente = obtenerCliente()
    const id = usuario.value?.id
    if (!cliente || !id) {
      return { ok: false, error: 'Inicia sesión para quitar tu foto de perfil.' }
    }

    try {
      const { error: errPerfil } = await cliente
        .from('perfiles')
        .update({ avatar_url: null })
        .eq('id', id)
      if (errPerfil) {
        return { ok: false, error: 'No pudimos quitar tu foto. Inténtalo otra vez.' }
      }

      const { data: objetos } = await cliente.storage.from('avatars').list(id)
      const rutas = (objetos ?? []).map((objeto) => `${id}/${objeto.name}`)
      if (rutas.length) {
        await cliente.storage.from('avatars').remove(rutas)
      }

      await sincronizarPerfil()
      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        error: mensajeErrorFoto(error instanceof Error ? error.message : undefined),
      }
    }
  }

  /**
   * Elimina la cuenta y los datos de la persona (Ley 1581, art. 9: supresión).
   *
   * Vía principal: la función de servidor `eliminar_mi_cuenta()`
   * (migración `0005_eliminar_cuenta.sql`), que en UNA sola transacción
   * borra la foto de Storage, las filas propias (incluidas las que no caen
   * en cascada) y el registro de autenticación; el resto se limpia por las
   * FK en cascada. Probada contra Supabase real.
   *
   * Si esa función no está disponible (base sin actualizar, red caída…)
   * se cae al borrado fila por fila desde el navegador: con RLS eso borra
   * lo propio y lo demás lo cubre la cascada, pero el registro de Auth
   * puede seguir existiendo (para eso hace falta la clave de servicio, que
   * nunca viaja al navegador) — por eso, en ese caso, se avisa.
   *
   * No se toca `registro_moderacion` (append-only, por deber legal).
   * Las tablas que no existan se omiten sin fallar. No lanza excepciones.
   */
  async function eliminarCuenta(): Promise<{ ok: boolean; error?: string }> {
    if (!supabaseDisponible) {
      return { ok: false, error: 'Eliminar la cuenta aún no está disponible en esta versión.' }
    }
    const cliente = obtenerCliente()
    if (!cliente) {
      return { ok: false, error: 'Eliminar la cuenta aún no está disponible en esta versión.' }
    }
    const id = usuario.value?.id
    if (!id) {
      return { ok: false, error: 'Inicia sesión para eliminar tu cuenta.' }
    }

    /* Vía principal: supresión total en el servidor. */
    let cuentaAuthEliminada = false
    let supresionTotal = false
    try {
      const { error: errRpc } = await cliente.rpc('eliminar_mi_cuenta')
      supresionTotal = !errRpc
      cuentaAuthEliminada = supresionTotal
    } catch {
      supresionTotal = false
    }

    let hayFallos = false

    if (!supresionTotal) {
      /* Respaldo: borrado fila por fila desde el navegador. Hijas antes que
         padres: `entradas` en cascada borra los comentarios y los «útil»
         ajenos sobre mis entradas; `perfiles` va de último. */
      const borrados: Array<{ tabla: string; columna: string }> = [
        { tabla: 'comentarios', columna: 'autor_id' },
        { tabla: 'entradas_utiles', columna: 'usuario_id' },
        { tabla: 'seguimientos', columna: 'seguidor_id' },
        { tabla: 'seguimientos', columna: 'seguido_id' },
        { tabla: 'denuncias', columna: 'denunciante_id' },
        { tabla: 'notificaciones', columna: 'usuario_id' },
        { tabla: 'eventos_metricas', columna: 'usuario_id' },
        { tabla: 'guias', columna: 'usuario_id' },
        { tabla: 'retos_reclamados', columna: 'usuario_id' },
        { tabla: 'rutas_guardadas', columna: 'usuario_id' },
        { tabla: 'lugares_guardados', columna: 'usuario_id' },
        { tabla: 'notas', columna: 'usuario_id' },
        { tabla: 'consentimientos', columna: 'usuario_id' },
        { tabla: 'entradas', columna: 'autor_id' },
        { tabla: 'perfiles', columna: 'id' },
      ]

      try {
        for (const { tabla, columna } of borrados) {
          const { error: err } = await cliente.from(tabla).delete().eq(columna, id)
          if (err && !esTablaAusente(err)) hayFallos = true
        }
      } catch {
        hayFallos = true
      }

      /* Foto de perfil en Storage: carpeta propia `<id>/` del bucket `avatars`.
         Tolerante: sin objetos o sin permiso no bloquea el resto. */
      try {
        const { data: objetos } = await cliente.storage.from('avatars').list(id)
        const rutas = (objetos ?? []).map((objeto) => `${id}/${objeto.name}`)
        if (rutas.length) {
          await cliente.storage.from('avatars').remove(rutas)
        }
      } catch {
        /* Sin foto en Storage: nada que borrar ahí. */
      }

      try {
        const { error: errAdmin } = await cliente.auth.admin.deleteUser(id)
        cuentaAuthEliminada = !errAdmin
      } catch {
        cuentaAuthEliminada = false
      }
    }

    /* Siempre se purga la sesión local; si Auth no se pudo borrar,
       `signOut` es el último recurso en este dispositivo. */
    try {
      await cliente.auth.signOut()
    } catch {
      /* La limpieza del estado local sigue igual. */
    }

    usuario.value = null
    perfil.value = null
    consentimientoPendiente.value = false
    correo.value = ''
    codigo.value = ''
    clave.value = ''
    estadoEnvio.value = 'reposo'
    estadoVerificacion.value = 'reposo'
    estadoClave.value = 'reposo'
    error.value = ''

    if (!cuentaAuthEliminada && hayFallos) {
      return {
        ok: false,
        error:
          'No pudimos borrar todos tus datos. Tu sesión se cerró: vuelve a entrar y prueba otra vez, o escribe a contacto@native.com.',
      }
    }
    return { ok: true }
  }

  /** Limpia el código cuando el usuario vuelve atrás. */
  function reiniciarEnvio() {
    estadoEnvio.value = 'reposo'
    error.value = ''
    codigo.value = ''
  }

  return {
    disponible,
    cargando,
    usuario,
    perfil,
    dentro,
    correoUsuario,
    /** Id real (`perfiles.id` = `auth.uid()`) o null sin sesión. */
    idReal,
    consentimientoPendiente,
    error,
    correo,
    codigo,
    clave,
    estadoEnvio,
    estadoVerificacion,
    estadoClave,
    iniciar,
    detener,
    enviarCodigo,
    verificarCodigo,
    entrarConClave,
    crearCuenta,
    entrarConGoogle,
    salir,
    aceptarConsentimiento,
    subirAvatar,
    quitarFoto,
    eliminarCuenta,
    reiniciarEnvio,
  }
})

/** Devuelve `{ err }` sin lanzar: Supabase resuelve con error en el objeto. */
async function tratar(promesa: Promise<{ error: { message: string } | null }>) {
  try {
    const r = await promesa
    return { err: r.error }
  } catch (e) {
    return { err: { message: e instanceof Error ? e.message : 'error de red' } }
  }
}
