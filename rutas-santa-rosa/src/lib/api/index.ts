import { supabaseDisponible } from '@/lib/supabase'
import { SEED_POST_IDS, SEED_USER_IDS } from '@/data/social'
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
  esIdUuid,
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
  /** Id real en sesión; cuando existe, el remoto manda y no se mezclan semillas demo. */
  identidad?: () => string | null
}

/** ¿Parece un id generado localmente (uid('p') => p-xxxxxxxx)? */
function esIdLocalPendiente(id: string): boolean {
  return /^p-[a-z0-9]+$/i.test(id)
}

function esPostSemillaDemo(post: Post): boolean {
  return SEED_POST_IDS.has(post.id)
}

function esUsuarioSemillaDemo(usuario: SocialUser): boolean {
  return SEED_USER_IDS.has(usuario.id)
}

function filtrarFeedDemoLocal(feed: FeedEntradas): FeedEntradas {
  const autores = feed.autores.filter((usuario) => !esUsuarioSemillaDemo(usuario))
  const idsAutor = new Set(autores.map((usuario) => usuario.id))
  return {
    ...feed,
    autores,
    entradas: feed.entradas.filter(
      (post) => !esPostSemillaDemo(post) && (!post.authorId || idsAutor.has(post.authorId) || !SEED_USER_IDS.has(post.authorId)),
    ),
  }
}

/**
 * Selector del feed de entradas (paso 3a).
 *
 * - Sin backend configurado: local, sin tocar la red.
 * - Con backend: se intenta la remota. Si responde OK (aunque venga vacía),
 *   se confía en ella: el remoto es la fuente de verdad. Si falla (red/RLS),
 *   se cae al local. Con sesión real, la caída local se limpia de semillas
 *   demo para no contaminar la cuenta.
 */
export function crearFuenteEntradas({
  local,
  remota,
  disponible = supabaseDisponible,
  identidad = () => null,
}: OpcionesFuenteEntradas): FuenteEntradas {
  const fuenteLocal = crearFuenteEntradasLocal(local)
  if (!disponible) return fuenteLocal

  const fuenteRemota = remota ?? crearFuenteEntradasRemota()

  return {
    async listar(): Promise<FeedEntradas> {
      try {
        const feed = await fuenteRemota.listar()
        if (feed.origen === 'remoto') {
          // Con sesión real el remoto manda aunque venga vacío (vacío real).
          // Sin sesión, un remoto vacío conserva el fallback local para no dejar
          // la app en blanco cuando no hay sesión/semilla remota disponible.
          if (feed.entradas.length > 0 || identidad()) return feed
        }
      } catch {
        /* Sin red, sin permiso o sin backend: se sigue con lo local. */
      }
      const localFeed = await fuenteLocal.listar()
      if (identidad()) return filtrarFeedDemoLocal(localFeed)
      return localFeed
    },
  }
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

/** Foto del estado del store que la fusión puede ampliar. */
export interface EstadoFeed {
  posts: Post[]
  usuarios: SocialUser[]
}

export interface OpcionesFusionFeed {
  /** Con sesión real el remoto es la fuente de verdad y no se mezclan semillas demo. */
  sesionReal?: boolean
  /** Id real de la persona en sesión (para conservar borradores locales pendientes). */
  usuarioId?: string | null
}

function marcaTiempo(post: Post): number {
  const valor = post.updatedAt ?? post.createdAt
  const tiempo = Date.parse(valor)
  return Number.isFinite(tiempo) ? tiempo : 0
}

function mezclarPost(local: Post, remoto: Post): Post {
  // El remoto gana en contenido/campos canónicos, pero conserva interacciones
  // locales que el remoto no trae (útil/comentarios/guardados/verificado).
  const remotoEsMasNuevo = marcaTiempo(remoto) >= marcaTiempo(local)
  const base = remotoEsMasNuevo ? { ...local, ...remoto } : { ...local }
  // Preservar interacciones locales (el remoto no las modela en este feed).
  base.useful = local.useful.length > 0 ? local.useful : remoto.useful
  base.usefulAwarded = local.usefulAwarded.length > 0 ? local.usefulAwarded : remoto.usefulAwarded
  base.comments = local.comments.length > 0 ? local.comments : remoto.comments
  base.savedBy = local.savedBy.length > 0 ? local.savedBy : remoto.savedBy
  // Si local ya marcó útil/puntos por interacción optimista, no retroceder.
  if (!remotoEsMasNuevo) {
    base.usefulPoints = local.usefulPoints
  } else {
    base.usefulPoints = Math.max(local.usefulPoints ?? 0, remoto.usefulPoints ?? 0)
    // Mantener contadores/interacciones locales si existen.
    if (local.useful.length > 0) base.useful = local.useful
    if (local.usefulAwarded.length > 0) base.usefulAwarded = local.usefulAwarded
    if (local.comments.length > 0) base.comments = local.comments
    if (local.savedBy.length > 0) base.savedBy = local.savedBy
  }
  base.verified = local.verified || remoto.verified
  // Mantener campos locales que el remoto puede no traer.
  if (local.routeId && !base.routeId) base.routeId = local.routeId
  if (local.placeId && !base.placeId) base.placeId = local.placeId
  if (local.stats && !base.stats) base.stats = local.stats
  if (local.report && !base.report) base.report = local.report
  return base
}

/**
 * Fusión remoto ↔ local.
 *
 * - Sin sesión real (demo): aditiva, el local manda y las semillas siguen.
 * - Con sesión real: el remoto es la fuente de verdad. Se reconcilia por id
 *   y `actualizado_en`/`creado_en` (remoto más reciente gana); las entradas
 *   que el remoto ya no trae se respetan como borradas/ocultas y NO se
 *   reinsertan. Solo se conservan locales pendientes de publicar (id local
 *   `p-...` del propio usuario). Las semillas demo nunca se mezclan.
 */
export function fusionarFeed(
  estado: EstadoFeed,
  feed: FeedEntradas,
  opciones: OpcionesFusionFeed = {},
): EstadoFeed {
  if (feed.origen !== 'remoto') return estado

  const sesionReal = opciones.sesionReal === true
  const usuarioId = opciones.usuarioId ?? null

  // Sin sesión real conservamos el comportamiento aditivo (demo/offline).
  if (!sesionReal) {
    if (feed.entradas.length === 0) return estado
    const usuarios = [...estado.usuarios]
    const posts = [...estado.posts]
    const idsPost = new Set(posts.map((post) => post.id))
    const idsUsuario = new Set(usuarios.map((usuario) => usuario.id))
    const idPorApodo = new Map(
      usuarios.map((usuario) => [usuario.handle.toLowerCase(), usuario.id]),
    )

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

    for (const entrada of feed.entradas) {
      if (idsPost.has(entrada.id)) continue
      const authorId = idRemotoALocal.get(entrada.authorId)
      if (!authorId || !idsUsuario.has(authorId)) continue
      posts.push(authorId === entrada.authorId ? entrada : { ...entrada, authorId })
      idsPost.add(entrada.id)
    }

    return { posts, usuarios }
  }

  // Sesión real: el remoto manda. Reconciliar por id + marca de tiempo.
  const remotosPorId = new Map(feed.entradas.map((post) => [post.id, post]))
  const autoresRemotosPorId = new Map(feed.autores.map((user) => [user.id, user]))

  // Resolver autores: preferir el usuario local existente por apodo para no duplicar.
  const usuariosPorId = new Map<string, SocialUser>()
  const idPorApodo = new Map<string, string>()
  for (const usuario of estado.usuarios) {
    // Con sesión real, no sembrar usuarios demo salvo que sigan referenciados por un post remoto.
    if (esUsuarioSemillaDemo(usuario)) continue
    usuariosPorId.set(usuario.id, usuario)
    idPorApodo.set(usuario.handle.toLowerCase(), usuario.id)
  }
  const idRemotoALocal = new Map<string, string>()
  for (const autor of feed.autores) {
    const localId = idPorApodo.get(autor.handle.toLowerCase())
    if (localId) {
      idRemotoALocal.set(autor.id, localId)
      // refrescar datos básicos del perfil conocido con los remotos si vienen
      const local = usuariosPorId.get(localId)
      if (local) {
        usuariosPorId.set(localId, {
          ...local,
          name: autor.name || local.name,
          handle: autor.handle || local.handle,
          bio: autor.bio || local.bio,
          avatar_url: autor.avatar_url ?? local.avatar_url,
          updatedAt: autor.updatedAt ?? local.updatedAt,
        })
      }
      continue
    }
    if (!usuariosPorId.has(autor.id)) {
      usuariosPorId.set(autor.id, autor)
      idPorApodo.set(autor.handle.toLowerCase(), autor.id)
    }
    idRemotoALocal.set(autor.id, autor.id)
  }

  const resultado: Post[] = []
  const vistos = new Set<string>()

  // 1) Posts remotos (fuente de verdad) reconciliados con copia local si existe.
  for (const remoto of feed.entradas) {
    const authorId = idRemotoALocal.get(remoto.authorId) ?? remoto.authorId
    const remotoNormalizado = authorId === remoto.authorId ? remoto : { ...remoto, authorId }
    const local = estado.posts.find((post) => post.id === remoto.id)
    if (local) {
      resultado.push(mezclarPost(local, remotoNormalizado))
    } else {
      // Solo si conocemos al autor.
      if (!usuariosPorId.has(authorId)) continue
      resultado.push(remotoNormalizado)
    }
    vistos.add(remoto.id)
  }

  // 2) Conservar solo borradores locales pendientes propios que el remoto aún no trae.
  for (const local of estado.posts) {
    if (vistos.has(local.id)) continue
    if (remotosPorId.has(local.id)) continue
    const esPendientePropio =
      esIdLocalPendiente(local.id) &&
      !!usuarioId &&
      local.authorId === usuarioId
    if (esPendientePropio) {
      resultado.push(local)
      vistos.add(local.id)
      // asegurar que el autor propio exista
      if (!usuariosPorId.has(local.authorId)) {
        const autorLocal = estado.usuarios.find((u) => u.id === local.authorId)
        if (autorLocal) usuariosPorId.set(autorLocal.id, autorLocal)
      }
    }
    // si no es pendiente propio: se descarta (semilla demo o borrado remoto)
  }

  // 3) Asegurar autores referenciados por los posts conservados.
  const idsAutorNecesarios = new Set(resultado.map((post) => post.authorId))
  // mantener el usuario de sesión si estaba en local (por ejemplo recién renombrado)
  if (usuarioId) {
    const propio = estado.usuarios.find((u) => u.id === usuarioId)
    if (propio && !usuariosPorId.has(propio.id) && !esUsuarioSemillaDemo(propio)) {
      usuariosPorId.set(propio.id, propio)
    }
  }
  for (const autorId of idsAutorNecesarios) {
    if (usuariosPorId.has(autorId)) continue
    const local = estado.usuarios.find((u) => u.id === autorId)
    if (local && !esUsuarioSemillaDemo(local)) usuariosPorId.set(local.id, local)
    const remoto = autoresRemotosPorId.get(autorId)
    if (remoto && !usuariosPorId.has(remoto.id)) usuariosPorId.set(remoto.id, remoto)
  }

  // Filtrar usuarios no referenciados (limpieza de semillas demo / huérfanos).
  const usuarios = [...usuariosPorId.values()].filter((usuario) => {
    if (idsAutorNecesarios.has(usuario.id)) return true
    if (usuarioId && usuario.id === usuarioId) return true
    // conservar no-semillas locales que puedan ser útiles (seguimientos) solo en modo no real
    return false
  })

  return { posts: resultado, usuarios }
}
