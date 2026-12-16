// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { CURRENT_USER_ID } from '@/data/social'
import type { Post, SocialUser } from '@/types/social'
import {
  buildUserDataExport,
  userDataFilename,
  type UserDataExportCuaderno,
  type UserDataExportSocial,
} from './export-data'

function makeUser(overrides: Partial<SocialUser> = {}): SocialUser {
  return {
    id: CURRENT_USER_ID,
    name: 'Explorador NATIVE',
    handle: 'explorador',
    bio: '',
    huellas: 100,
    monthlyHuellas: 10,
    avatarColor: '#078080',
    joinedAt: '2025-03-12T10:00:00.000Z',
    location: 'Santa Rosa de Cabal',
    followers: 3,
    stats: { outings: 1, distanceKm: 2, elevationGainM: 50 },
    avatarSrc: 'data:image/jpeg;base64,AAAA',
    ...overrides,
  }
}

function makePost(overrides: Partial<Post> & Pick<Post, 'id' | 'authorId'>): Post {
  return {
    type: 'nota',
    title: 'Entrada',
    body: 'Cuerpo',
    category: 'sendero',
    location: 'Santa Rosa',
    photos: [],
    createdAt: '2026-12-01T10:00:00.000Z',
    useful: [],
    usefulPoints: 0,
    usefulAwarded: [],
    comments: [],
    savedBy: [],
    tags: [],
    verified: false,
    visibility: 'publico',
    ...overrides,
  }
}

const cuaderno: UserDataExportCuaderno = {
  state: {
    routes: ['r01'],
    places: ['p01'],
    notes: { 'route:r01': 'Llevar agua.' },
  },
}

describe('buildUserDataExport', () => {
  it('incluye perfil, entradas propias, comentarios, seguimientos y cuaderno; sin imágenes', () => {
    const me = makeUser()
    const myPost = makePost({
      id: 'mine',
      authorId: CURRENT_USER_ID,
      title: 'Mi entrada',
      photos: [
        { id: 'ph1', alt: 'Foto', seed: 1, src: 'data:image/jpeg;base64,BBBB' },
        { id: 'ph2', alt: 'Otra', seed: 2 },
      ],
      comments: [
        { id: 'c1', authorId: CURRENT_USER_ID, body: 'Mi comentario', createdAt: '2026-12-01' },
        { id: 'c2', authorId: 'u-otro', body: 'Comentario ajeno', createdAt: '2026-12-02' },
      ],
    })
    const otherPost = makePost({
      id: 'other',
      authorId: 'u-otro',
      title: 'Entrada ajena',
      comments: [
        { id: 'c3', authorId: CURRENT_USER_ID, body: 'Respondo aquí', createdAt: '2026-12-03' },
      ],
    })

    const social: UserDataExportSocial = {
      me,
      state: {
        posts: [myPost, otherPost],
        following: ['u-valentina'],
        followers: ['u-camilo'],
      },
    }

    const payload = buildUserDataExport(social, cuaderno, new Date('2026-12-10T12:00:00.000Z'))

    expect(payload.app).toBe('NATIVE')
    expect(payload.version).toBe(1)
    expect(payload.exportedAt).toBe('2026-12-10T12:00:00.000Z')
    expect(payload.photosIncluded).toBe(false)

    /* Perfil completo: con su foto (derecho de acceso, Ley 1581). */
    expect(payload.profile.name).toBe(me.name)
    expect(payload.profile.avatarSrc).toBe('data:image/jpeg;base64,AAAA')

    /* Solo entradas propias; fotos sin `src`. */
    expect(payload.posts.map((post) => post.id)).toEqual(['mine'])
    expect(payload.posts[0].photos).toHaveLength(2)
    expect(payload.posts[0].photos.every((photo) => !('src' in photo))).toBe(true)

    /* Comentarios propios, también en entradas ajenas; con contexto. */
    expect(payload.comments.map((comment) => comment.id).sort()).toEqual(['c1', 'c3'])
    expect(payload.comments.find((comment) => comment.id === 'c3')?.postId).toBe('other')

    expect(payload.following).toEqual(['u-valentina'])
    expect(payload.followers).toEqual(['u-camilo'])
    expect(payload.cuaderno).toEqual(cuaderno.state)

    /* Ninguna foto de entrada en base64 se cuela; la de perfil sí va. */
    const serialized = JSON.stringify(payload)
    expect(serialized).not.toContain('base64,BBBB')
    expect(serialized).toContain('base64,AAAA')
  })

  it('no muta el estado original', () => {
    const myPost = makePost({
      id: 'mine',
      authorId: CURRENT_USER_ID,
      photos: [{ id: 'ph1', alt: 'Foto', seed: 1, src: 'data:image/jpeg;base64,CCCC' }],
    })
    const me = makeUser()
    const social: UserDataExportSocial = { me, state: { posts: [myPost], following: [] } }

    buildUserDataExport(social, cuaderno)

    expect(myPost.photos[0].src).toBe('data:image/jpeg;base64,CCCC')
    expect(me.avatarSrc).toBe('data:image/jpeg;base64,AAAA')
  })
})

describe('userDataFilename', () => {
  it('native-datos-<fecha>.json', () => {
    expect(userDataFilename(new Date('2026-12-10T12:00:00.000Z'))).toBe(
      'native-datos-2026-12-10.json',
    )
  })
})
