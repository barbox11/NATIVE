// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { CURRENT_USER_ID } from '@/data/social'
import type { Post } from '@/types/social'
import { useSocialStore } from './social'

function freshStore() {
  setActivePinia(createPinia())
  return useSocialStore()
}

/** Usuario sembrado que no sigo (para probar autores ajenos). */
function strangerId(following: string[]): string {
  const store = useSocialStore()
  const user = store.state.users.find(
    (item) => item.id !== CURRENT_USER_ID && !following.includes(item.id),
  )
  if (!user) throw new Error('No hay usuarios sembrados disponibles')
  return user.id
}

function makePost(overrides: Partial<Post> & Pick<Post, 'id' | 'authorId'>): Post {
  return {
    type: 'nota',
    title: 'Entrada de prueba',
    body: 'Cuerpo de prueba para el filtro de visibilidad y el ranking de Para ti.',
    category: 'sendero',
    location: 'Santa Rosa de Cabal',
    photos: [],
    createdAt: '2026-11-01T10:00:00.000Z',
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

beforeEach(() => {
  window.localStorage.clear()
})

describe('feedPosts · visibilidad', () => {
  it('oculta las entradas "para seguidores" de autores que no sigo', () => {
    const social = freshStore()
    const other = strangerId(social.state.following)

    social.state.posts.push(
      makePost({ id: 't-publica', authorId: other, visibility: 'publico' }),
      makePost({ id: 't-privada', authorId: other, visibility: 'seguidores' }),
    )

    const ids = () => social.feedPosts.map((post) => post.id)
    expect(ids()).toContain('t-publica')
    expect(ids()).not.toContain('t-privada')

    /* Al seguir al autor, la entrada "para seguidores" sí se muestra. */
    social.toggleFollow(other)
    expect(ids()).toContain('t-privada')
  })

  it('mis propias entradas "para seguidores" se ven sin seguir a nadie', () => {
    const social = freshStore()

    social.state.posts.push(
      makePost({ id: 't-mia', authorId: CURRENT_USER_ID, visibility: 'seguidores' }),
    )

    expect(social.feedPosts.map((post) => post.id)).toContain('t-mia')
  })
})

describe('feedPosts · Para ti', () => {
  it('no es cronológico: una entrada antigua con conversación va antes que una reciente sin nada', () => {
    const social = freshStore()
    const strangerA = strangerId(social.state.following)
    const strangerB = strangerId([...social.state.following, strangerA])

    const oldBuzzing = makePost({
      id: 't-vieja-ruidosa',
      authorId: strangerA,
      createdAt: '2026-06-01T10:00:00.000Z',
      useful: Array.from({ length: 20 }, (_, i) => `u${i}`),
    })
    const freshQuiet = makePost({
      id: 't-nueva-silenciosa',
      authorId: strangerB,
      createdAt: new Date().toISOString(),
    })
    social.state.posts.push(oldBuzzing, freshQuiet)

    const ids = social.feedPosts.map((post) => post.id)
    const buzzIndex = ids.indexOf('t-vieja-ruidosa')
    const quietIndex = ids.indexOf('t-nueva-silenciosa')

    expect(buzzIndex).toBeGreaterThan(-1)
    expect(quietIndex).toBeGreaterThan(-1)
    expect(buzzIndex).toBeLessThan(quietIndex)
  })

  it('es estable: seguir o dejar de seguir no reordena la lista bajo el cursor', () => {
    const social = freshStore()
    const other = strangerId(social.state.following)

    const before = social.feedPosts.map((post) => post.id)
    social.toggleFollow(other)
    const afterFollow = social.feedPosts.map((post) => post.id)
    social.toggleFollow(other)
    const afterUnfollow = social.feedPosts.map((post) => post.id)

    expect(afterFollow).toEqual(before)
    expect(afterUnfollow).toEqual(before)
  })

  it('el filtro por tipo sigue funcionando sobre el feed', () => {
    const social = freshStore()

    social.feedFilter = 'salidas'
    expect(social.feedPosts.every((post) => post.type === 'salida')).toBe(true)

    social.feedFilter = 'reportes'
    expect(social.feedPosts.every((post) => post.type === 'reporte')).toBe(true)

    social.feedFilter = 'parati'
    expect(social.feedPosts.length).toBeGreaterThan(0)
  })
})
