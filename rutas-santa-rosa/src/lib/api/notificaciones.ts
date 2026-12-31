import type { SupabaseClient } from '@supabase/supabase-js'
import { obtenerCliente, supabaseDisponible } from '@/lib/supabase'
import type { SocialNotification } from '@/types/social'
import type {
  CargadorNotificacionesLocal,
  ContextoEscritura,
  FuenteNotificaciones,
  ListadoNotificaciones,
  ResultadoEscritura,
  TipoNotificacion,
} from './types'

/**
 * Notificaciones propias (tabla `notificaciones`, migración
 * 0002:149-158; disparadores de creación en 0007).
 *
 * Reglas de la casa:
 * - Lectura solo de las propias: filtro explícito
 *   `usuario_id = identidad()` sobre la RLS `notificaciones_lectura`
 *   (0002:335). Sin sesión no se consulta nada.
 * - Marcar leída actualiza solo filas propias (`usuario_id` también
 *   en el filtro); la RLS `notificaciones_edita` (0002:337) es la
 *   segunda barrera. El store ya aplicó el cambio en local antes de
 *   llamar aquí, así que un fallo remoto no se nota en la UI.
 * - **Crear** notificaciones ajenas no se hace desde el cliente: lo
 *   impide la RLS `notificaciones_alta` (0002:336) y lo resuelven
 *   los disparadores `security definer` de 0007. Esta fuente nunca
 *   inserta filas.
 * - **Nunca lanza**: sin backend, sin red, sin sesión, con error de
 *   PostgREST o RLS denegada devuelve lista vacía / `{ ok: false }`.
 */

/** Tope por lectura: el mismo recorte a 40 de la migración 0007. */
export const MAX_NOTIFICACIONES = 40

/** Columnas exactas de `notificaciones` (0002:150-156). */
export const NOTIFICACION_COLUMNAS = [
  'id',
  'usuario_id',
  'tipo',
  'texto',
  'enlace',
  'leida',
  'creado_en',
].join(', ')

/** Fila de `notificaciones` tal como llega de PostgREST. */
export interface NotificacionRemota {
  id: string
  usuario_id?: string | null
  tipo: string
  texto: string | null
  enlace: string | null
  leida: boolean | null
  creado_en: string | null
}

/** `notificaciones.tipo` (español, 0002:152) → `kind` de dominio. */
const TIPO_A_KIND: Record<string, TipoNotificacion> = {
  util: 'useful',
  comentario: 'comment',
  seguir: 'follow',
  rango: 'rank',
  reto: 'challenge',
  entrada: 'post',
}

/**
 * ¿Forma de UUID (8-4-4-4-12 hex)? Las filas remotas nacen con
 * `gen_random_uuid()::text` en el disparador de 0007, así que todo id
 * remoto tiene esta forma. Los ids locales (`n01`, `n-xxxxxxxx` del
 * store) no: enviarlos a `notificaciones.id` sería un no-op a la BD.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function esIdUuid(valor: unknown): boolean {
  return typeof valor === 'string' && UUID_RE.test(valor.trim())
}

function fechaValida(valor: unknown): string | null {
  if (typeof valor !== 'string' || valor.trim() === '') return null
  return Number.isNaN(Date.parse(valor)) ? null : valor
}

/**
 * Fila remota → notificación de dominio (`SocialNotification`), o null.
 *
 * Mapeo defensivo: se descarta la fila sin id, con un `tipo` fuera
 * del CHECK de 0002:152, con texto vacío/no textual o con fecha no
 * parseable. `leida` solo cuenta como true si es booleano true (lo
 * demás es «sin leer», que es el lado seguro para el contador).
 * `enlace` vacío o no textual se omite (la vista cae a `/comunidad`).
 * El `usuario_id` remoto se ignora: el filtro de la consulta y la
 * RLS ya garantizan que todo es propio.
 */
export function mapearNotificacion(fila: NotificacionRemota): SocialNotification | null {
  if (!fila || typeof fila !== 'object') return null

  const id = typeof fila.id === 'string' ? fila.id.trim() : ''
  if (!id) return null

  const kind = typeof fila.tipo === 'string' ? TIPO_A_KIND[fila.tipo] : undefined
  if (!kind) return null

  const text = typeof fila.texto === 'string' ? fila.texto.trim().slice(0, 300) : ''
  if (!text) return null

  const createdAt = fechaValida(fila.creado_en)
  if (!createdAt) return null

  const notificacion: SocialNotification = {
    id,
    kind,
    text,
    createdAt,
    read: fila.leida === true,
  }

  const enlace = typeof fila.enlace === 'string' ? fila.enlace.trim() : ''
  if (enlace) notificacion.href = enlace

  return notificacion
}

/** Opciones de la fuente remota de notificaciones. */
export interface OpcionesNotificacionesRemotas {
  /** Id real en sesión (`perfiles.id` = `auth.uid()`) o null sin sesión. */
  identidad: () => string | null
  /** Cliente ya construido (tests). Por defecto, el de `@/lib/supabase`. */
  cliente?: SupabaseClient | null
}

/**
 * Fuente remota de notificaciones: lectura y marcado de leídas de
 * las propias. Nunca lanza; cada método se protege por su cuenta.
 */
export function crearFuenteNotificacionesRemota({
  identidad,
  cliente = obtenerCliente(),
}: OpcionesNotificacionesRemotas): FuenteNotificaciones {
  return {
    async listarNotificaciones(): Promise<ListadoNotificaciones> {
      const usuarioId = identidad()
      if (!cliente || !usuarioId) return { notificaciones: [], origen: 'remoto' }
      try {
        const { data, error } = await cliente
          .from('notificaciones')
          .select(NOTIFICACION_COLUMNAS)
          .eq('usuario_id', usuarioId)
          .order('creado_en', { ascending: false })
          .order('id', { ascending: false })
          .limit(MAX_NOTIFICACIONES)

        if (error) return { notificaciones: [], origen: 'remoto' }

        const filas = (data ?? []) as unknown as NotificacionRemota[]
        const notificaciones = filas
          .map((fila) => mapearNotificacion(fila))
          .filter((item): item is SocialNotification => item !== null)
        /* Respuesta OK aunque venga vacía: el vacío es real, no un fallo. */
        return { notificaciones, origen: 'remoto', vacioEsReal: true }
      } catch {
        return { notificaciones: [], origen: 'remoto' }
      }
    },

    async marcarLeida(
      id: string,
      contexto: ContextoEscritura,
    ): Promise<ResultadoEscritura> {
      const usuarioId = identidad()
      const idLimpio = typeof id === 'string' ? id.trim() : ''
      // Solo ids UUID van al remoto: los ids locales (n01, n-xxx) no existen en BD.
      if (
        !cliente ||
        !usuarioId ||
        usuarioId !== contexto.usuarioId ||
        !idLimpio ||
        !esIdUuid(idLimpio)
      ) {
        return { ok: false }
      }
      try {
        const { error } = await cliente
          .from('notificaciones')
          .update({ leida: true })
          .eq('id', idLimpio)
          .eq('usuario_id', usuarioId)
        return error ? { ok: false } : { ok: true, id: idLimpio }
      } catch {
        return { ok: false }
      }
    },

    async marcarTodasLeidas(contexto: ContextoEscritura): Promise<ResultadoEscritura> {
      const usuarioId = identidad()
      if (!cliente || !usuarioId || usuarioId !== contexto.usuarioId) {
        return { ok: false }
      }
      try {
        const { error } = await cliente
          .from('notificaciones')
          .update({ leida: true })
          .eq('usuario_id', usuarioId)
          .eq('leida', false)
        return error ? { ok: false } : { ok: true }
      } catch {
        return { ok: false }
      }
    },
  }
}

/**
 * Fuente local de notificaciones: devuelve el inventario que ya vive
 * en el store (`state.notifications`, localStorage + semillas) y no
 * escribe en ningún sitio (`{ ok: false }`): el cambio ya está en
 * local cuando el store llama a marcar.
 */
export function crearFuenteNotificacionesLocal(
  leer: CargadorNotificacionesLocal,
): FuenteNotificaciones {
  const leerSeguro = (): SocialNotification[] => {
    try {
      const notificaciones = leer()
      return Array.isArray(notificaciones) ? notificaciones : []
    } catch {
      return []
    }
  }

  return {
    async listarNotificaciones(): Promise<ListadoNotificaciones> {
      return { notificaciones: leerSeguro(), origen: 'local' }
    },
    async marcarLeida(): Promise<ResultadoEscritura> {
      return { ok: false }
    },
    async marcarTodasLeidas(): Promise<ResultadoEscritura> {
      return { ok: false }
    },
  }
}

/** Opciones del selector de notificaciones. */
export interface OpcionesFuenteNotificaciones {
  /** Inventario local ya hidratado de notificaciones. */
  local: CargadorNotificacionesLocal
  /** Id real en sesión; getter porque la sesión cambia. */
  identidad?: () => string | null
  /** Fuente remota ya construida (tests). */
  remota?: FuenteNotificaciones | null
  /** ¿Hay backend configurado? Por defecto, `supabaseDisponible`. */
  disponible?: boolean
}

/**
 * Selector de notificaciones: remoto con sesión, caída silenciosa a
 * local (misma regla que retos y el feed).
 *
 * - Sin backend configurado: local, sin tocar la red.
 * - Listar: sin sesión, local (nunca se consulta lo remoto); con
 *   sesión, la remota si trae filas; si vuelve vacía o falla, el
 *   inventario local (la campana nunca se queda vacía por un fallo
 *   de red; las semillas locales son el inventario demo hasta que
 *   existan filas remotas reales).
 * - Marcar leída(s): delega en la remota, que decide por sesión y
 *   contexto; la local devuelve `{ ok: false }`.
 * Ningún método lanza.
 */
export function crearFuenteNotificaciones({
  local,
  identidad = () => null,
  remota,
  disponible = supabaseDisponible,
}: OpcionesFuenteNotificaciones): FuenteNotificaciones {
  const fuenteLocal = crearFuenteNotificacionesLocal(local)
  if (!disponible) return fuenteLocal

  const fuenteRemota = remota ?? crearFuenteNotificacionesRemota({ identidad })

  return {
    async listarNotificaciones(): Promise<ListadoNotificaciones> {
      if (!identidad()) return fuenteLocal.listarNotificaciones()
      try {
        const listado = await fuenteRemota.listarNotificaciones()
        // Vacío real del remoto (OK) no debe reinyectar semillas demo.
        if (listado.notificaciones.length > 0 || listado.vacioEsReal === true) return listado
      } catch {
        /* Sin red, sin permiso o backend caído: se sigue con lo local. */
      }
      return fuenteLocal.listarNotificaciones()
    },

    async marcarLeida(
      id: string,
      contexto: ContextoEscritura,
    ): Promise<ResultadoEscritura> {
      try {
        return await fuenteRemota.marcarLeida(id, contexto)
      } catch {
        return { ok: false }
      }
    },

    async marcarTodasLeidas(contexto: ContextoEscritura): Promise<ResultadoEscritura> {
      try {
        return await fuenteRemota.marcarTodasLeidas(contexto)
      } catch {
        return { ok: false }
      }
    },
  }
}
