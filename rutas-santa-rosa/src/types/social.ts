import type { CategoryId } from '@/data/categories'
import type { GuideKind } from '@/types/guides'

export type PostType = 'salida' | 'hallazgo' | 'reporte' | 'pregunta' | 'nota'

export type FeedFilter = 'parati' | 'siguiendo' | 'salidas' | 'reportes'

export type ReportStatusId =
  | 'crecido'
  | 'arbol'
  | 'derrumbe'
  | 'cerrado'
  | 'resbaloso'
  | 'despejado'

export type ReportSeverity = 'info' | 'precaucion' | 'peligro'

export interface PostReport {
  status: ReportStatusId
  severity: ReportSeverity
  /** Ids de quienes confirmaron que el reporte sigue vigente. */
  confirmations: string[]
  updatedAt: string
}

export interface SocialUser {
  id: string
  name: string
  handle: string
  bio: string
  /** Huellas acumuladas: definen el rango. */
  huellas: number
  /** Huellas ganadas en el mes en curso: definen la liga mensual. */
  monthlyHuellas: number
  avatarColor: string
  joinedAt: string
  location: string
  /** Seguidores visibles en el perfil. Se ajustan al seguir o dejar de seguir. */
  followers: number
  stats: {
    outings: number
    distanceKm: number
    elevationGainM: number
  }
  /** Última actualización conocida (`perfiles.actualizado_en` o edición local). */
  updatedAt?: string
  /** Ruta elegida en la bienvenida (paso 2 del onboarding). */
  favoriteRouteId?: string
  /** Foto de perfil comprimida; sin ella se dibuja la inicial. */
  avatarSrc?: string
  /** Foto de la cuenta real (Supabase Storage). Manda sobre `avatarSrc`. */
  avatar_url?: string | null
}

export interface PostPhoto {
  id: string
  alt: string
  /** Imagen comprimida en cliente; si no existe se dibuja una escena generada. */
  src?: string
  seed: number
}

export interface PostComment {
  id: string
  authorId: string
  body: string
  createdAt: string
  /** Respuesta a otro comentario (un solo nivel; vacío = hilo principal). */
  parentId?: string
}

export interface PostStats {
  distanceKm: number
  elevationGainM: number
  durationMin: number
}

/** Salida guiada dentro de un área protegida. */
export interface PostGuide {
  name: string
  credentialId: string
  kind: GuideKind
}

export interface Post {
  id: string
  authorId: string
  type: PostType
  title: string
  body: string
  category: CategoryId
  routeId?: string
  placeId?: string
  location: string
  stats?: PostStats
  photos: PostPhoto[]
  createdAt: string
  /** Última actualización conocida (`entradas.actualizado_en` o edición local). */
  updatedAt?: string
  /** Ids de quienes marcaron la entrada como útil. */
  useful: string[]
  /** Huellas ya entregadas al autor por los “útil” de esta entrada. */
  usefulPoints: number
  /** Ids que ya generaron huellas; evita farmear quitando y repitiendo. */
  usefulAwarded: string[]
  /** Presente solo en publicaciones de tipo `reporte`. */
  report?: PostReport
  /** Área protegida cuando la salida ocurre dentro de un parque. */
  protectedAreaId?: string
  /** Guía u operador avalado que acompaña la salida. */
  guide?: PostGuide
  comments: PostComment[]
  savedBy: string[]
  tags: string[]
  verified: boolean
  visibility: 'publico' | 'seguidores'
  /** Retirada del feed por moderación: el autor y los rangos altos la ven. */
  hidden?: boolean
}

export interface Challenge {
  id: string
  title: string
  description: string
  target: number
  current: number
  unit: 'salidas' | 'km' | 'fotos' | 'reportes'
  rewardPoints: number
  rewardLabel: string
  endsAt: string
  claimed: boolean
}

export interface SocialNotification {
  id: string
  kind: 'useful' | 'comment' | 'follow' | 'rank' | 'challenge' | 'post'
  text: string
  href?: string
  createdAt: string
  read: boolean
}

export type ModerationKind = 'post' | 'user'
export type ModerationStatus = 'pendiente' | 'oculto' | 'descartado'

export type ModerationLogAction = 'ocultar' | 'descartar' | 'restaurar' | 'reportar'

/**
 * Registro inmutable de decisiones de moderación (append-only).
 * `targetLabel` es el título de la entrada o `@handle` denunciado.
 */
export interface ModerationLogEntry {
  at: string
  actorId: string
  action: ModerationLogAction
  targetLabel: string
  reason?: string
}

/** Denuncia de una entrada o un usuario: materia de la cola de moderación. */
export interface ModerationReport {
  id: string
  kind: ModerationKind
  targetId: string
  /** Copia del título o usuario denunciado: la cola se lee sin ir a buscarlo. */
  targetLabel: string
  reason: string
  reporterId: string
  createdAt: string
  status: ModerationStatus
}

export interface NewPostInput {
  type: PostType
  title: string
  body: string
  routeId?: string
  placeId?: string
  photos: PostPhoto[]
  visibility: 'publico' | 'seguidores'
  reportStatus?: ReportStatusId
  protectedAreaId?: string
  guide?: PostGuide
}

export interface AddPostResult {
  post: Post
  gained: number
  potential: number
  capped: boolean
  rankUp: string | null
}

export interface ProfilePatch {
  name: string
  handle: string
  bio: string
}
