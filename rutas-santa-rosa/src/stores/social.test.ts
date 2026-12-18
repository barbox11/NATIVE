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

describe('feedPosts · ámbito territorial', () => {
  it('el ámbito de una ruta cierra el feed a esa ruta y se puede quitar', () => {
    const social = freshStore()
    const routeId = 'r-nevados'
    social.state.posts.push(
      makePost({ id: 't-de-ruta', authorId: CURRENT_USER_ID, routeId }),
      makePost({ id: 't-otra', authorId: CURRENT_USER_ID, routeId: 'r-otra' }),
    )

    social.setFeedScope('ruta', routeId)
    const ids = () => social.feedPosts.map((post) => post.id)
    expect(ids()).toContain('t-de-ruta')
    expect(ids()).not.toContain('t-otra')

    social.clearFeedScope()
    expect(ids()).toContain('t-otra')
  })

  it('el ámbito de un lugar se mantiene aunque cambie el filtro de tipo', () => {
    const social = freshStore()
    social.state.posts.push(
      makePost({ id: 't-lugar', authorId: CURRENT_USER_ID, placeId: 'p-catarata' }),
      makePost({ id: 't-sin-lugar', authorId: CURRENT_USER_ID }),
    )

    social.setFeedScope('lugar', 'p-catarata')
    social.feedFilter = 'salidas'
    const ids = social.feedPosts.map((post) => post.id)

    expect(ids).not.toContain('t-sin-lugar')
  })

  it('visiblePostsForPlace cuenta solo las entradas visibles de ese lugar', () => {
    const social = freshStore()
    const other = strangerId(social.state.following)

    social.state.posts.push(
      makePost({ id: 't-visible', authorId: CURRENT_USER_ID, placeId: 'p-playa' }),
      makePost({
        id: 't-privada-ajena',
        authorId: other,
        placeId: 'p-playa',
        visibility: 'seguidores',
      }),
    )

    expect(social.visiblePostsForPlace('p-playa')).toBe(1)
    expect(social.visiblePostsForPlace('p-inexistente')).toBe(0)
  })
})

describe('comentarios · respuestas de un nivel', () => {
  it('una respuesta a una respuesta se cuelga del hilo principal', () => {
    const social = freshStore()
    const postId = social.state.posts[0].id

    social.addComment(postId, 'Comentario raíz')
    const root = social.state.posts[0].comments.at(-1)
    expect(root).toBeDefined()

    social.addComment(postId, 'Primera respuesta', root?.id)
    const reply = social.state.posts[0].comments.at(-1)
    expect(reply?.parentId).toBe(root?.id)

    /* Responder a la respuesta no anida: vuelve al hilo principal. */
    social.addComment(postId, 'Segunda respuesta', reply?.id)
    const nested = social.state.posts[0].comments.at(-1)
    expect(nested?.parentId).toBe(root?.id)
  })

  it('solo se puede borrar el comentario propio', () => {
    const social = freshStore()
    const postId = social.state.posts[0].id
    const other = strangerId(social.state.following)

    social.addComment(postId, 'Mío para borrar')
    const mine = social.state.posts[0].comments.at(-1)

    social.state.posts[0].comments.push({
      id: 'c-ajeno',
      authorId: other,
      body: 'Comentario de otra persona',
      createdAt: new Date().toISOString(),
    })

    expect(social.deleteComment(postId, 'c-ajeno')).toBe(false)
    expect(social.deleteComment(postId, mine?.id ?? '')).toBe(true)
    expect(social.state.posts[0].comments.some((item) => item.id === 'c-ajeno')).toBe(true)
  })

  it('al borrar un hilo, sus respuestas suben en lugar de perderse', () => {
    const social = freshStore()
    const postId = social.state.posts[0].id

    social.addComment(postId, 'Hilo principal')
    const root = social.state.posts[0].comments.at(-1)
    social.addComment(postId, 'Respuesta huérfana', root?.id)

    expect(social.deleteComment(postId, root?.id ?? '')).toBe(true)
    const orphan = social.state.posts[0].comments.at(-1)
    expect(orphan?.body).toBe('Respuesta huérfana')
    expect(orphan?.parentId).toBeUndefined()
  })
})

describe('comentarios · edición propia', () => {
  it('edita un comentario propio, recorta espacios y valida longitud 2..500', () => {
    const social = freshStore()
    social.state.posts.push(
      makePost({
        id: 't-editar',
        authorId: strangerId(social.state.following),
        comments: [
          {
            id: 'c-propio',
            authorId: CURRENT_USER_ID,
            body: 'Texto original',
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    )

    expect(social.updateComment('t-editar', 'c-propio', '  Comentario actualizado.  ')).toBe(true)
    expect(social.postById('t-editar')?.comments[0].body).toBe('Comentario actualizado.')

    for (const invalidBody of ['', '   ', 'x', ' x ', 'a'.repeat(501)]) {
      expect(social.updateComment('t-editar', 'c-propio', invalidBody)).toBe(false)
    }
    expect(social.postById('t-editar')?.comments[0].body).toBe('Comentario actualizado.')

    expect(social.updateComment('t-editar', 'c-propio', 'a'.repeat(500))).toBe(true)
    expect(social.postById('t-editar')?.comments[0].body).toHaveLength(500)
  })

  it('persiste la edición y la recupera al recargar', async () => {
    const social = freshStore()
    social.state.posts.push(
      makePost({
        id: 't-editar-persistir',
        authorId: CURRENT_USER_ID,
        comments: [
          {
            id: 'c-persistir',
            authorId: CURRENT_USER_ID,
            body: 'Comentario antes',
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    )

    expect(
      social.updateComment(
        't-editar-persistir',
        'c-persistir',
        'Comentario después con condiciones verificadas.',
      ),
    ).toBe(true)

    /* Espera al persist diferido (debounce de 240 ms). */
    await new Promise((resolve) => setTimeout(resolve, 450))

    const raw = window.localStorage.getItem('native.social.v2')
    expect(raw).toBeTruthy()
    const saved = JSON.parse(raw as string) as { posts: Post[] }
    const savedComment = saved.posts
      .find((post) => post.id === 't-editar-persistir')
      ?.comments.find((comment) => comment.id === 'c-persistir')
    expect(savedComment?.body).toBe('Comentario después con condiciones verificadas.')

    /* Recarga: el estado se vuelve a leer desde localStorage. */
    const reloaded = freshStore()
    const reloadedComment = reloaded
      .postById('t-editar-persistir')
      ?.comments.find((comment) => comment.id === 'c-persistir')
    expect(reloadedComment?.body).toBe('Comentario después con condiciones verificadas.')
  })

  it('rechaza editar un comentario ajeno', () => {
    const social = freshStore()
    const other = strangerId(social.state.following)
    const original = 'Comentario de otra persona'
    social.state.posts.push(
      makePost({
        id: 't-editar-ajeno',
        authorId: other,
        comments: [
          {
            id: 'c-ajeno',
            authorId: other,
            body: original,
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    )

    expect(social.updateComment('t-editar-ajeno', 'c-ajeno', 'Texto editado sin permiso')).toBe(false)
    expect(social.postById('t-editar-ajeno')?.comments[0].body).toBe(original)
  })
})

describe('notificaciones · acciones sobre entradas y personas ajenas', () => {
  /** Cada prueba arranca con la campana vacía para contar solo lo suyo. */
  function quietStore() {
    const social = freshStore()
    social.state.notifications = []
    return social
  }

  it('comentar la entrada de otra persona crea un aviso «comment» con atajo a la entrada', () => {
    const social = quietStore()
    const other = strangerId(social.state.following)
    social.state.posts.push(makePost({ id: 't-comentable', authorId: other }))

    /* Texto corto (<8): no suma huellas ni aviso de rango, solo el de comentario. */
    social.addComment('t-comentable', 'Vale')

    expect(social.state.notifications).toHaveLength(1)
    const aviso = social.state.notifications[0]
    expect(aviso.kind).toBe('comment')
    expect(aviso.href).toBe('/comunidad/t-comentable')
    expect(aviso.text).toContain('Entrada de prueba')
    expect(aviso.read).toBe(false)
    expect(aviso.createdAt).toBeTruthy()
  })

  it('comentar mi propia entrada no me avisa a mí mismo', () => {
    const social = quietStore()
    social.state.posts.push(makePost({ id: 't-mia-comentable', authorId: CURRENT_USER_ID }))

    social.addComment('t-mia-comentable', 'Vale')

    expect(social.state.notifications).toHaveLength(0)
  })

  it('marcar «me sirvió» avisa al autor y le otorga las huellas; desmarcar no avisa', () => {
    const social = quietStore()
    const other = strangerId(social.state.following)
    social.state.posts.push(makePost({ id: 't-util', authorId: other }))
    const author = social.userById(other)
    const huellasAntes = author.huellas

    const activa = social.toggleUseful('t-util')
    expect(activa.active).toBe(true)
    expect(activa.awarded).toBe(2)
    expect(social.userById(other).huellas).toBe(huellasAntes + 2)

    expect(social.state.notifications).toHaveLength(1)
    const aviso = social.state.notifications[0]
    expect(aviso.kind).toBe('useful')
    expect(aviso.href).toBe('/comunidad/t-util')
    expect(aviso.text).toContain(author.name)
    expect(aviso.read).toBe(false)

    const desactiva = social.toggleUseful('t-util')
    expect(desactiva.active).toBe(false)
    expect(social.state.notifications).toHaveLength(1)
  })

  it('seguir a alguien crea un aviso «follow» con atajo a su perfil; dejar de seguir no avisa', () => {
    const social = quietStore()
    const other = strangerId(social.state.following)
    const target = social.userById(other)

    social.toggleFollow(other)

    expect(social.state.notifications).toHaveLength(1)
    const aviso = social.state.notifications[0]
    expect(aviso.kind).toBe('follow')
    expect(aviso.href).toBe(`/perfil/${target.handle}`)
    expect(aviso.text).toContain(target.name)

    social.toggleFollow(other)
    expect(social.isFollowing(other)).toBe(false)
    expect(social.state.notifications).toHaveLength(1)
  })
})

describe('moderación · cola cooperativa', () => {
  it('un rango bajo puede denunciar pero no moderar', () => {
    const social = freshStore()
    /* La cuenta sembrada empieza en rango 3: para probar la puerta hay que
       volver a principiante a propósito. */
    social.me.huellas = 40
    const other = strangerId(social.state.following)
    const targetId = social.state.posts.find((post) => post.authorId === other)?.id
    if (!targetId) throw new Error('No hay entradas de autores ajenos')

    expect(social.canModerate).toBe(false)
    expect(social.reportContent('post', targetId, 'Spam evidente').ok).toBe(true)
    expect(social.moderationQueue.length).toBe(1)
    expect(social.moderateReport(social.moderationQueue[0].id, 'ocultar')).toBe(false)
  })

  it('no se puede denunciar la propia entrada ni repetir el mismo reporte', () => {
    const social = freshStore()
    const mine = social.state.posts.find((post) => post.authorId === CURRENT_USER_ID)
    if (!mine) throw new Error('No hay entradas propias sembradas')

    expect(social.reportContent('post', mine.id, 'Motivo cualquiera').ok).toBe(false)

    const other = strangerId(social.state.following)
    const theirs = social.state.posts.find((post) => post.authorId === other)
    if (!theirs) throw new Error('No hay entradas ajenas sembradas')

    const first = social.reportContent('post', theirs.id, 'Información falsa')
    const second = social.reportContent('post', theirs.id, 'Información falsa')
    expect(first.ok).toBe(true)
    expect(second.already).toBe(true)
    expect(social.moderationQueue.length).toBe(1)
  })

  it('ocultar saca la entrada del feed y «Restaurar» la devuelve', () => {
    const social = freshStore()
    const other = strangerId(social.state.following)
    const targetId = social.state.posts.find((post) => post.authorId === other)?.id
    if (!targetId) throw new Error('No hay entradas de autores ajenos')

    social.reportContent('post', targetId, 'Contenido ofensivo')
    /* La puerta de moderación es el rango: subo el rango local para poder actuar. */
    social.me.huellas = 4000

    expect(social.canModerate).toBe(true)
    expect(social.moderateReport(social.moderationQueue[0].id, 'ocultar')).toBe(true)
    expect(social.feedPosts.map((post) => post.id)).not.toContain(targetId)

    const report = social.moderationQueue[0]
    expect(report.status).toBe('oculto')
    /* «Descartar» no puede dejar la entrada sin aclarar: solo «Restaurar». */
    expect(social.moderateReport(report.id, 'descartar')).toBe(false)
    expect(social.moderateReport(report.id, 'restaurar')).toBe(true)
    expect(social.feedPosts.map((post) => post.id)).toContain(targetId)
  })
})

describe('avatar · foto de perfil', () => {
  it('acepta una imagen comprimida y la quita de vuelta', () => {
    const social = freshStore()
    const dataUrl = `data:image/jpeg;base64,${'A'.repeat(64)}`

    expect(social.setAvatar(dataUrl).ok).toBe(true)
    expect(social.me.avatarSrc).toBe(dataUrl)

    social.removeAvatar()
    expect(social.me.avatarSrc).toBeUndefined()
  })

  it('rechaza algo que no es imagen o que pesa demasiado', () => {
    const social = freshStore()

    expect(social.setAvatar('javascript:alert(1)').ok).toBe(false)
    expect(social.setAvatar(`data:image/jpeg;base64,${'A'.repeat(400_001)}`).ok).toBe(false)
    expect(social.me.avatarSrc).toBeUndefined()
  })
})

describe('persistencia · entradas semilla borradas', () => {
  it('sin almacenamiento previo las semillas siguen presentes', () => {
    const social = freshStore()

    expect(social.postById('p09')).toBeTruthy()
    expect(social.postById('p10')).toBeTruthy()
    expect(social.postById('p22')).toBeTruthy()
  })

  it('una semilla borrada no vuelve al guardar y releer, y las huellas no divergen', async () => {
    const social = freshStore()
    const seed = social.postById('p09')
    expect(seed).toBeTruthy()

    const huellasAntes = social.me.huellas
    const monthlyAntes = social.me.monthlyHuellas
    const puntos = seed?.usefulPoints ?? 0

    expect(social.deletePost('p09')).toBe(true)
    expect(social.me.huellas).toBe(huellasAntes - puntos)
    expect(social.me.monthlyHuellas).toBe(monthlyAntes - puntos)

    /* Espera al persist diferido (debounce de 240 ms). */
    await new Promise((resolve) => setTimeout(resolve, 450))

    const raw = window.localStorage.getItem('native.social.v2')
    expect(raw).toBeTruthy()
    const saved = JSON.parse(raw as string) as { posts: Post[] }
    expect(saved.posts.some((post) => post.id === 'p09')).toBe(false)

    /* Recarga: el estado se vuelve a leer desde localStorage. */
    const reloaded = freshStore()
    expect(reloaded.postById('p09')).toBeUndefined()
    expect(reloaded.me.huellas).toBe(huellasAntes - puntos)
    expect(reloaded.me.monthlyHuellas).toBe(monthlyAntes - puntos)
    /* El resto de las propias sigue intacto: el merge no toca nada. */
    expect(reloaded.postById('p10')).toBeTruthy()
    expect(reloaded.postById('p22')).toBeTruthy()
  })

  it('un estado v2 sin entradas no se repuebla de semillas', () => {
    window.localStorage.setItem(
      'native.social.v2',
      JSON.stringify({ version: 2, posts: [] }),
    )

    const social = freshStore()
    expect(social.state.posts).toHaveLength(0)
  })

  it('la migración desde v1 sí repone las entradas semilla', () => {
    window.localStorage.setItem(
      'native.social.v1',
      JSON.stringify({ posts: [makePost({ id: 'legacy-1', authorId: 'u-camilo' })] }),
    )

    const social = freshStore()
    expect(social.postById('legacy-1')).toBeTruthy()
    expect(social.postById('p09')).toBeTruthy()
  })
})
