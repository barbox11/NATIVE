/**
 * Exportación local de datos del usuario («Descargar mis datos (JSON)»).
 *
 * Incluye lo que vive en este navegador: perfil, entradas propias,
 * comentarios propios, seguimientos y cuaderno. Nada se envía a ningún
 * servidor. Las imágenes NO se incluyen: `photosIncluded: false`. Las fotos
 * viven en IndexedDB (y algunas en memoria) como data URLs y pueden pesar
 * más de ~2 MB; se conservan solo los metadatos (id, alt, seed). Lo mismo
 * para `profile.avatarSrc`. El formato es un único JSON versionado.
 */

import type { Post, PostComment, PostPhoto, SocialUser } from '@/types/social'

export const USER_DATA_EXPORT_VERSION = 1

export interface UserDataExportSocial {
  me: SocialUser
  state: {
    posts: Post[]
    following: string[]
    followers?: string[]
  }
}

export interface UserDataExportCuaderno {
  state: {
    routes: string[]
    places: string[]
    notes: Record<string, string>
  }
}

export type ExportedPhoto = Omit<PostPhoto, 'src'>
export type ExportedPost = Omit<Post, 'photos'> & { photos: ExportedPhoto[] }
export type ExportedComment = PostComment & { postId: string; postTitle: string }
export type ExportedProfile = Omit<SocialUser, 'avatarSrc'>

export interface UserDataExport {
  app: 'NATIVE'
  version: number
  exportedAt: string
  /** Las imágenes no se incluyen en este JSON; `photosIncluded: false`. */
  photosIncluded: false
  profile: ExportedProfile
  posts: ExportedPost[]
  comments: ExportedComment[]
  /** Ids de quien sigo. */
  following: string[]
  /** Ids de quien me sigue, si el store los expone. */
  followers: string[]
  cuaderno: {
    /** Ids de rutas guardadas. */
    routes: string[]
    /** Ids de lugares guardados. */
    places: string[]
    /** Notas por clave `route:<id>` / `place:<id>`. */
    notes: Record<string, string>
  }
}

function stripPhotoSrc(photo: PostPhoto): ExportedPhoto {
  const copy = { ...photo }
  delete copy.src
  return copy
}

function stripProfilePhoto(profile: SocialUser): ExportedProfile {
  const copy = { ...profile }
  delete copy.avatarSrc
  return copy
}

function stripPostPhotos(post: Post): ExportedPost {
  return { ...post, photos: post.photos.map(stripPhotoSrc) }
}

export function buildUserDataExport(
  social: UserDataExportSocial,
  cuaderno: UserDataExportCuaderno,
  now: Date = new Date(),
): UserDataExport {
  const meId = social.me.id
  const posts = social.state.posts

  const myPosts = posts.filter((post) => post.authorId === meId).map(stripPostPhotos)

  const myComments: ExportedComment[] = posts.flatMap((post) =>
    post.comments
      .filter((comment) => comment.authorId === meId)
      .map((comment) => ({
        ...comment,
        postId: post.id,
        postTitle: post.title,
      })),
  )

  return {
    app: 'NATIVE',
    version: USER_DATA_EXPORT_VERSION,
    exportedAt: now.toISOString(),
    photosIncluded: false,
    profile: stripProfilePhoto(social.me),
    posts: myPosts,
    comments: myComments,
    following: [...social.state.following],
    followers: [...(social.state.followers ?? [])],
    cuaderno: {
      routes: [...cuaderno.state.routes],
      places: [...cuaderno.state.places],
      notes: { ...cuaderno.state.notes },
    },
  }
}

/** `native-datos-<fecha>.json`, con fecha `YYYY-MM-DD`. */
export function userDataFilename(now: Date = new Date()): string {
  const stamp = now.toISOString().slice(0, 10)
  return `native-datos-${stamp}.json`
}

export function downloadUserDataExport(
  payload: UserDataExport,
  filename: string = userDataFilename(),
): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
