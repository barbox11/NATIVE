import { supabaseDisponible } from '@/lib/supabase'
import { crearFuenteEntradasLocal, crearFuenteEscriturasLocal } from './local'
import { crearFuenteEntradasRemota, crearFuenteEscriturasRemota } from './remota'
import type {
  CargadorEntradasLocal,
  FeedEntradas,
  FuenteEntradas,
  FuenteEscrituras,
} from './types'
import type { Post, SocialUser } from '@/types/social'

export * from './types'
export { crearFuenteEntradasLocal, crearFuenteEscriturasLocal } from './local'
export { crearFuenteEntradasRemota, crearFuenteEscriturasRemota } from './remota'
export {
  GUIA_COLUMNAS,
  GUIAS_CACHE_KEY,
  MAX_GUIAS,
  type AlmacenGuias,
  aconsejarGuiaEnRuta,
  crearFuenteGuias,
  crearFuenteGuiasLocal,
  crearFuenteGuiasRemota,
  hoyISO,
  mapearGuia,
  type GuiaRemota,
  type PerfilGuiaRemoto,
} from './guias'
export {
  MAX_RETOS,
  RETO_COLUMNAS,
  crearFuenteRetos,
  crearFuenteRetosLocal,
  crearFuenteRetosRemota,
  mapearReclamacion,
  mapearReto,
  type CargadorRetosLocal,
  type OpcionesFuenteRetos,
  type OpcionesRetosRemotas,
  type RetoReclamadoRemoto,
  type RetoRemoto,
} from './retos'
export {
  TIPOS_EVENTO_METRICA,
  crearFuenteMetricas,
  limpiarDatosMetrica,
  registrarEvento,
  type OpcionesMetricas,
} from './metricas'
export {
  MAX_NOTIFICACIONES,
  NOTIFICACION_COLUMNAS,
  crearFuenteNotificaciones,
  crearFuenteNotificacionesLocal,
  crearFuenteNotificacionesRemota,
  mapearNotificacion,
  type CargadorNotificacionesLocal,
  type NotificacionRemota,
  type OpcionesFuenteNotificaciones,
  type OpcionesNotificacionesRemotas,
} from './notificaciones'
export {
  DENUNCIA_COLUMNAS,
  MAX_DENUNCIAS,
  MAX_REGISTRO_MODERACION,
  REGISTRO_MODERACION_COLUMNAS,
  aDenunciaRemota,
  crearFuenteModeracion,
  crearFuenteModeracionLocal,
  crearFuenteModeracionRemota,
  mapearDenuncia,
  mapearRegistroModeracion,
  type DenunciaInsert,
  type DenunciaRemota,
  type OpcionesFuenteModeracion,
  type OpcionesModeracionRemotas,
  type RegistroModeracionRemoto,
} from './moderacion'

export interface OpcionesFuenteEntradas {
  /** Cargador del feed local; el store presta su estado. */
  local: CargadorEntradasLocal
  /** Fuente remota ya construida (tests). Por defecto se usa Supabase. */
  remota?: FuenteEntradas | null
  /** ¿Hay backend configurado? Por defecto, `supabaseDisponible`. */
  disponible?: boolean
}

/**
 * Selector del feed de entradas (paso 3a).
 *
 * - Sin backend configurado: local, sin tocar la red.
 * - Con backend: se intenta la remota; si falla o vuelve vacía, local.
 *   Mientras las filas demo no estén migradas, el feed remoto viene vacío:
 *   la regla de oro es que el feed NUNCA se quede en blanco.
 */
export function crearFuenteEntradas({
  local,
  remota,
  disponible = supabaseDisponible,
}: OpcionesFuenteEntradas): FuenteEntradas {
  const fuenteLocal = crearFuenteEntradasLocal(local)
  if (!disponible) return fuenteLocal

  const fuenteRemota = remota ?? crearFuenteEntradasRemota()

  return {
    async listar(): Promise<FeedEntradas> {
      try {
        const feed = await fuenteRemota.listar()
        if (feed.entradas.length > 0) return feed
      } catch {
        /* Sin red, sin permiso o sin backend: se sigue con lo local. */
      }
      return fuenteLocal.listar()
    },
  }
}

/** Foto del estado del store que la fusión puede ampliar. */
export interface EstadoFeed {
  posts: Post[]
  usuarios: SocialUser[]
}

/**
 * Selector de escrituras (paso 3c).
 *
 * Sin backend configurado devuelve las locales (no-op: el estado del store
 * ya tiene el cambio). Con backend, la remota; ella misma decide en cada
 * llamada si hay sesión real (`identidad()`), así que entrar o salir no
 * obliga a reconstruir nada.
 */
export interface OpcionesFuenteEscrituras {
  /** Id real de la persona en sesión; getter porque la sesión cambia. */
  identidad: () => string | null
  /** Perfil visible propio, para asegurarlo antes de escribir. */
  perfil?: () => { apodo: string; nombre: string } | null
  /** Fuente remota ya construida (tests). Por defecto se usa Supabase. */
  remota?: FuenteEscrituras | null
  /** ¿Hay backend configurado? Por defecto, `supabaseDisponible`. */
  disponible?: boolean
}

export function crearFuenteEscrituras({
  identidad,
  perfil,
  remota,
  disponible = supabaseDisponible,
}: OpcionesFuenteEscrituras): FuenteEscrituras {
  if (!disponible) return crearFuenteEscriturasLocal()
  return remota ?? crearFuenteEscriturasRemota({ identidad, perfil })
}

/**
 * Fusión aditiva remoto → local.
 *
 * El local manda: una entrada que ya existe (misma id) no se toca, así no se
 * pisan «útil», guardados, comentarios, fotos ni la moderación local. Del
 * remoto solo entran entradas nuevas y perfiles de autores nuevos.
 *
 * Si el autor remoto ya existe en local con el mismo `@apodo` (la demo
 * migrada o mi propio perfil), la entrada apunta al id local en vez de
 * duplicar al usuario. Las entradas cuyo autor no se conoce se descartan:
 * mejor no pintarlas que atribuirlas a otra persona.
 */
export function fusionarFeed(estado: EstadoFeed, feed: FeedEntradas): EstadoFeed {
  if (feed.origen !== 'remoto' || feed.entradas.length === 0) return estado

  const usuarios = [...estado.usuarios]
  const posts = [...estado.posts]
  const idsPost = new Set(posts.map((post) => post.id))
  const idsUsuario = new Set(usuarios.map((usuario) => usuario.id))
  const idPorApodo = new Map(
    usuarios.map((usuario) => [usuario.handle.toLowerCase(), usuario.id]),
  )

  /* 1. Resolver autores remotos: reutilizar el id local si el apodo coincide. */
  const idRemotoALocal = new Map<string, string>()
  for (const autor of feed.autores) {
    const idLocal = idPorApodo.get(autor.handle.toLowerCase())
    if (idLocal) {
      idRemotoALocal.set(autor.id, idLocal)
      continue
    }
    if (!idsUsuario.has(autor.id)) {
      usuarios.push(autor)
      idsUsuario.add(autor.id)
      idPorApodo.set(autor.handle.toLowerCase(), autor.id)
    }
    idRemotoALocal.set(autor.id, autor.id)
  }

  /* 2. Añadir solo entradas nuevas y con autor conocido. */
  for (const entrada of feed.entradas) {
    if (idsPost.has(entrada.id)) continue
    const authorId = idRemotoALocal.get(entrada.authorId)
    if (!authorId || !idsUsuario.has(authorId)) continue
    posts.push(authorId === entrada.authorId ? entrada : { ...entrada, authorId })
    idsPost.add(entrada.id)
  }

  return { posts, usuarios }
}
