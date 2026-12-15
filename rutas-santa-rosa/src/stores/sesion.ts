import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { User } from '@supabase/supabase-js'
import { obtenerCliente, supabaseDisponible } from '@/lib/supabase'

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
  const estadoEnvio = ref<EstadoEnvio>('reposo')
  const estadoVerificacion = ref<EstadoVerificacion>('reposo')

  const dentro = computed(() => usuario.value !== null)
  const correoUsuario = computed(() => usuario.value?.email ?? '')

  /** Arranca la escucha de sesión. Se llama una vez, desde App.vue. */
  function iniciar() {
    const cliente = obtenerCliente()
    if (!cliente) {
      cargando.value = false
      return
    }

    void cliente.auth.getSession().then(async ({ data }) => {
      usuario.value = data.session?.user ?? null
      if (usuario.value) await sincronizarPerfil()
      cargando.value = false
    })

    cliente.auth.onAuthStateChange((_evento, session) => {
      usuario.value = session?.user ?? null
      if (usuario.value) {
        void sincronizarPerfil()
      } else {
        perfil.value = null
        consentimientoPendiente.value = false
      }
    })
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
    if (cliente) await cliente.auth.signOut()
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
      const intento = await cliente.from('perfiles').insert({
        id,
        apodo: apodo.length >= 3 ? apodo : 'explorador',
        nombre: (usuario.value?.user_metadata?.full_name ?? usuario.value?.user_metadata?.name ?? 'Explorador').slice(0, 40),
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
    consentimientoPendiente.value = false
    return true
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
    consentimientoPendiente,
    error,
    correo,
    codigo,
    estadoEnvio,
    estadoVerificacion,
    iniciar,
    enviarCodigo,
    verificarCodigo,
    entrarConGoogle,
    salir,
    aceptarConsentimiento,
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
