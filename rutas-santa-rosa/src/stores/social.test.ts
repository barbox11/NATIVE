// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { CURRENT_USER_ID } from '@/data/social'
import type {
  Challenge,
  ModerationLogEntry,
  ModerationReport,
  Post,
  SocialNotification,
  SocialUser,
} from '@/types/social'

/* Fuente remota fingida (paso 3b): por defecto se delega en la real con
   `disponible: false` (local, sin red) para no cambiar el resto de la
   suite; el describe de sesión la activa para contar reintentos. Las
   escrituras (3c) se fingen igual: sin esto, con `.env.local` presente los
   tests con sesión intentarían POST reales contra Supabase. */
const estadoApiMock = vi.hoisted(() => ({
  disponible: false,
  listarRemota: vi.fn(
    async (): Promise<{
      entradas: Post[]
      autores: SocialUser[]
      origen: 'remoto' | 'local'
    }> => ({ entradas: [], autores: [], origen: 'local' }),
  ),
  crearEntrada: vi.fn(async (): Promise<{ ok: boolean; id?: string }> => ({ ok: false })),
  marcarUtil: vi.fn(async (): Promise<{ ok: boolean; id?: string }> => ({ ok: false })),
  crearComentario: vi.fn(async (): Promise<{ ok: boolean; id?: string }> => ({ ok: false })),
  seguir: vi.fn(async (): Promise<{ ok: boolean; id?: string }> => ({ ok: false })),
  listarRetos: vi.fn(
    async (): Promise<{ retos: Challenge[]; origen: 'remoto' | 'local' }> => ({
      retos: [],
      origen: 'remoto',
    }),
  ),
  listarReclamados: vi.fn(async (): Promise<Array<{ retoId: string; reclamadoEn: string | null }>> => []),
  reclamarReto: vi.fn(async (): Promise<{ ok: boolean; id?: string }> => ({ ok: false })),
  registrarEventoMetrica: vi.fn(async (): Promise<{ ok: boolean; id?: string }> => ({ ok: false })),
  listarNotificaciones: vi.fn(
    async (): Promise<{ notificaciones: SocialNotification[]; origen: 'remoto' | 'local' }> => ({
      notificaciones: [],
      origen: 'remoto',
    }),
  ),
  marcarLeidaNotificacion: vi.fn(
    async (): Promise<{ ok: boolean; id?: string }> => ({ ok: false }),
  ),
  marcarTodasLeidasNotificacion: vi.fn(
    async (): Promise<{ ok: boolean; id?: string }> => ({ ok: false }),
  ),
  listarDenuncias: vi.fn(
    async (): Promise<{ denuncias: ModerationReport[]; origen: 'remoto' | 'local' }> => ({
      denuncias: [],
      origen: 'remoto',
    }),
  ),
  crearDenuncia: vi.fn(async (): Promise<{ ok: boolean; id?: string }> => ({ ok: false })),
  resolverDenuncia: vi.fn(async (): Promise<{ ok: boolean; id?: string }> => ({ ok: false })),
  listarRegistroModeracion: vi.fn(
    async (): Promise<{ registro: ModerationLogEntry[]; origen: 'remoto' | 'local' }> => ({
      registro: [],
      origen: 'remoto',
    }),
  ),
}))

vi.mock('@/lib/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...real,
    crearFuenteEntradas: vi.fn((opciones: Parameters<typeof real.crearFuenteEntradas>[0]) =>
      estadoApiMock.disponible
        ? { listar: estadoApiMock.listarRemota }
        : real.crearFuenteEntradas({ ...opciones, disponible: false }),
    ),
    crearFuenteEscrituras: vi.fn(
      (opciones: Parameters<typeof real.crearFuenteEscrituras>[0]) =>
        estadoApiMock.disponible
          ? {
              entradas: {
                crear: estadoApiMock.crearEntrada,
                marcarUtil: estadoApiMock.marcarUtil,
              },
              comentarios: { crear: estadoApiMock.crearComentario },
              seguimientos: { seguir: estadoApiMock.seguir },
            }
          : real.crearFuenteEscrituras({ ...opciones, disponible: false }),
    ),
    crearFuenteRetos: vi.fn((opciones: Parameters<typeof real.crearFuenteRetos>[0]) =>
      estadoApiMock.disponible
        ? {
            listarRetos: estadoApiMock.listarRetos,
            listarReclamados: estadoApiMock.listarReclamados,
            reclamarReto: estadoApiMock.reclamarReto,
          }
        : real.crearFuenteRetos({ ...opciones, disponible: false }),
    ),
    crearFuenteMetricas: vi.fn((opciones: Parameters<typeof real.crearFuenteMetricas>[0]) =>
      estadoApiMock.disponible
        ? { registrarEvento: estadoApiMock.registrarEventoMetrica }
        : real.crearFuenteMetricas({ ...opciones, cliente: null }),
    ),
    crearFuenteNotificaciones: vi.fn(
      (opciones: Parameters<typeof real.crearFuenteNotificaciones>[0]) =>
        estadoApiMock.disponible
          ? {
              listarNotificaciones: estadoApiMock.listarNotificaciones,
              marcarLeida: estadoApiMock.marcarLeidaNotificacion,
              marcarTodasLeidas: estadoApiMock.marcarTodasLeidasNotificacion,
            }
          : real.crearFuenteNotificaciones({ ...opciones, disponible: false }),
    ),
    crearFuenteModeracion: vi.fn(
      (opciones: Parameters<typeof real.crearFuenteModeracion>[0]) =>
        estadoApiMock.disponible
          ? {
              listarDenuncias: estadoApiMock.listarDenuncias,
              crearDenuncia: estadoApiMock.crearDenuncia,
              resolverDenuncia: estadoApiMock.resolverDenuncia,
              listarRegistroModeracion: estadoApiMock.listarRegistroModeracion,
            }
          : real.crearFuenteModeracion({ ...opciones, disponible: false }),
    ),
  }
})

import { useSocialStore } from './social'
import { useSesionStore } from './sesion'
import { fusionarFeed } from '@/lib/api'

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
  /* Escrituras remotas (3c): por defecto fallan en silencio, como el local. */
  estadoApiMock.disponible = false
  estadoApiMock.crearEntrada.mockReset().mockResolvedValue({ ok: false })
  estadoApiMock.marcarUtil.mockReset().mockResolvedValue({ ok: false })
  estadoApiMock.crearComentario.mockReset().mockResolvedValue({ ok: false })
  estadoApiMock.seguir.mockReset().mockResolvedValue({ ok: false })
  estadoApiMock.listarRetos.mockReset().mockResolvedValue({ retos: [], origen: 'remoto' })
  estadoApiMock.listarReclamados.mockReset().mockResolvedValue([])
  estadoApiMock.reclamarReto.mockReset().mockResolvedValue({ ok: false })
  estadoApiMock.registrarEventoMetrica.mockReset().mockResolvedValue({ ok: false })
  estadoApiMock.listarNotificaciones.mockReset().mockResolvedValue({
    notificaciones: [],
    origen: 'remoto',
  })
  estadoApiMock.marcarLeidaNotificacion.mockReset().mockResolvedValue({ ok: false })
  estadoApiMock.marcarTodasLeidasNotificacion.mockReset().mockResolvedValue({ ok: false })
  estadoApiMock.listarDenuncias.mockReset().mockResolvedValue({
    denuncias: [],
    origen: 'remoto',
  })
  estadoApiMock.crearDenuncia.mockReset().mockResolvedValue({ ok: false })
  estadoApiMock.resolverDenuncia.mockReset().mockResolvedValue({ ok: false })
  estadoApiMock.listarRegistroModeracion.mockReset().mockResolvedValue({
    registro: [],
    origen: 'remoto',
  })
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

/* Paso 3d-B: la campana lee del adaptador remoto con sesión (las
   filas las crean los disparadores de 0007 con el destinatario
   real) y «marcar leída» escribe en remoto en segundo plano. Sin
   sesión no se intenta nada: el cambio se queda en local. */
describe('notificaciones remotas (3d-B)', () => {
  const UUID_ANA = '11111111-1111-4111-8111-111111111111'

  function entrarComoAna(sesion: ReturnType<typeof useSesionStore>) {
    sesion.usuario = { id: UUID_ANA, email: 'ana@correo.com', user_metadata: {} } as never
    sesion.perfil = {
      id: UUID_ANA,
      apodo: 'ana',
      nombre: 'Ana Exploradora',
      biografia: '',
      avatar_url: null,
      huellas: 10,
      huellas_mes: 3,
      en_bienvenida: false,
      demo: false,
    }
  }

  const avisoRemoto: SocialNotification = {
    id: 'n-remota-3db',
    kind: 'comment',
    text: 'Alguien comentó tu entrada.',
    href: '/comunidad/p09',
    createdAt: '2026-12-21T09:00:00.000Z',
    read: false,
  }

  it('con sesión fusiona las remotas una sola vez, sin duplicar ni perder las locales', async () => {
    estadoApiMock.disponible = true
    estadoApiMock.listarNotificaciones.mockResolvedValue({
      notificaciones: [avisoRemoto],
      origen: 'remoto',
    })

    const social = freshStore()
    const sesion = useSesionStore()

    /* Sin sesión, la lectura remota ni se intenta. */
    await social.cargarNotificacionesRemotas()
    expect(estadoApiMock.listarNotificaciones).not.toHaveBeenCalled()

    entrarComoAna(sesion)
    await vi.waitFor(() =>
      expect(
        social.state.notifications.filter((item) => item.id === 'n-remota-3db'),
      ).toHaveLength(1),
    )
    // Con sesión real no se conservan semillas demo (n01-n05); solo la remota.
    expect(social.state.notifications).toHaveLength(1)

    /* Una segunda lectura no duplica la misma notificación. */
    await social.cargarNotificacionesRemotas()
    expect(
      social.state.notifications.filter((item) => item.id === 'n-remota-3db'),
    ).toHaveLength(1)
  })

  it('marcar leída y marcar todas escriben en remoto solo con sesión real', async () => {
    estadoApiMock.disponible = true
    estadoApiMock.marcarLeidaNotificacion.mockResolvedValue({ ok: true })
    estadoApiMock.marcarTodasLeidasNotificacion.mockResolvedValue({ ok: true })

    const social = freshStore()
    const primera = social.state.notifications[0]
    if (!primera) throw new Error('La siembra local trae notificaciones')

    /* Sin sesión: solo local, la fuente remota no se toca. */
    social.markNotificationRead(primera.id)
    expect(primera.read).toBe(true)
    expect(estadoApiMock.marcarLeidaNotificacion).not.toHaveBeenCalled()

    // Con sesión real, un id local (no UUID) sigue sin tocar el remoto.
    entrarComoAna(useSesionStore())
    await vi.waitFor(() => expect(estadoApiMock.listarNotificaciones).toHaveBeenCalled())
    // Las semillas demo se purgan al cargar remoto; probamos con un id local no-UUID.
    social.state.notifications.unshift({ id: 'n-local-test', kind: 'comment', text: 'Local', createdAt: new Date().toISOString(), read: false })
    social.markNotificationRead('n-local-test')
    expect(social.state.notifications.find((n) => n.id === 'n-local-test')?.read).toBe(true)
    expect(estadoApiMock.marcarLeidaNotificacion).not.toHaveBeenCalled()

    // Pero un id UUID sí se envía al remoto.
    const uuidId = '33333333-3333-4333-8333-333333333333'
    social.state.notifications.unshift({
      id: uuidId,
      kind: 'comment',
      text: 'Aviso remoto',
      createdAt: new Date().toISOString(),
      read: false,
    })
    social.markNotificationRead(uuidId)
    await vi.waitFor(() =>
      expect(estadoApiMock.marcarLeidaNotificacion).toHaveBeenCalledWith(uuidId, {
        usuarioId: UUID_ANA,
      }),
    )

    social.markAllNotificationsRead()
    expect(social.state.notifications.every((item) => item.read)).toBe(true)
    await vi.waitFor(() =>
      expect(estadoApiMock.marcarTodasLeidasNotificacion).toHaveBeenCalledWith({
        usuarioId: UUID_ANA,
      }),
    )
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

  it('si el remoto falla al ocultar, el estado local optimista se conserva', async () => {
    const UUID_ANA = '11111111-1111-4111-8111-111111111111'
    estadoApiMock.disponible = true
    estadoApiMock.resolverDenuncia.mockResolvedValue({ ok: false })

    const social = freshStore()
    const sesion = useSesionStore()
    sesion.usuario = { id: UUID_ANA, email: 'ana@correo.com', user_metadata: {} } as never
    sesion.perfil = {
      id: UUID_ANA,
      apodo: 'ana',
      nombre: 'Ana Exploradora',
      biografia: '',
      avatar_url: null,
      huellas: 4000,
      huellas_mes: 0,
      en_bienvenida: false,
      demo: false,
    }

    const other = strangerId(social.state.following)
    const targetId = social.state.posts.find((post) => post.authorId === other)?.id
    if (!targetId) throw new Error('No hay entradas de autores ajenos')

    social.reportContent('post', targetId, 'Contenido ofensivo')
    social.me.huellas = 4000
    const report = social.moderationQueue[0]

    expect(social.moderateReport(report.id, 'ocultar')).toBe(true)
    expect(social.postById(targetId)?.hidden).toBe(true)
    expect(report.status).toBe('oculto')

    await vi.waitFor(() =>
      expect(estadoApiMock.resolverDenuncia).toHaveBeenCalledWith(report.id, 'ocultar', {
        usuarioId: UUID_ANA,
      }),
    )

    /* El fallo remoto (ok:false) no revierte el cambio local. */
    expect(social.postById(targetId)?.hidden).toBe(true)
    expect(social.feedPosts.map((post) => post.id)).not.toContain(targetId)
    expect(report.status).toBe('oculto')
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

/* ---------------- Paso 3b: sesión real ↔ identidad social ----------------
   La sesión se simula sobre la tienda `sesion` (mismos refs que llena
   `onAuthStateChange` en `sesion.ts`); el feed remoto va mockeado vía
   `@/lib/api`. `perfiles.id` ES `auth.uid()` (migración 0002:34). */
describe('sesión real (3b) · identidad', () => {
  const UUID_ANA = '11111111-1111-4111-8111-111111111111'

  function entrarComoAna(sesion: ReturnType<typeof useSesionStore>) {
    sesion.usuario = { id: UUID_ANA, email: 'ana@correo.com', user_metadata: {} } as never
    sesion.perfil = {
      id: UUID_ANA,
      apodo: 'ana',
      nombre: 'Ana Exploradora',
      biografia: 'Camino con niebla.',
      avatar_url: null,
      huellas: 10,
      huellas_mes: 3,
      en_bienvenida: false,
      demo: false,
    }
  }

  function salirDeSesion(sesion: ReturnType<typeof useSesionStore>) {
    sesion.usuario = null
    sesion.perfil = null
  }

  afterEach(() => {
    estadoApiMock.disponible = false
    estadoApiMock.listarRemota.mockClear()
    estadoApiMock.listarRemota.mockImplementation(async () => ({
      entradas: [],
      autores: [],
      origen: 'local',
    }))
  })

  it('sin sesión manda el demo local: miId y autoría son «me»', () => {
    const social = freshStore()
    const sesion = useSesionStore()

    expect(sesion.idReal).toBeNull()
    expect(social.miId).toBe(CURRENT_USER_ID)
    expect(social.me.id).toBe(CURRENT_USER_ID)

    const resultado = social.addPost({
      type: 'nota',
      title: 'Nota sin sesión',
      body: 'Cuerpo suficiente para publicar sin cuenta.',
      photos: [],
      visibility: 'publico',
    })

    expect(resultado.post.authorId).toBe(CURRENT_USER_ID)
    expect(social.myPosts.map((post) => post.id)).toContain(resultado.post.id)
  })

  it('con sesión el «yo» es el id real: me, autoría y checks propios lo usan', () => {
    const social = freshStore()
    const sesion = useSesionStore()
    const usuariosAntes = social.state.users.length

    entrarComoAna(sesion)

    expect(sesion.idReal).toBe(UUID_ANA)
    expect(social.miId).toBe(UUID_ANA)
    expect(social.me.id).toBe(UUID_ANA)
    expect(social.me.handle).toBe('ana')
    expect(social.me.name).toBe('Ana Exploradora')
    /* Ana no existía en local: se crea una sola vez, sin tocar al demo. */
    expect(social.state.users).toHaveLength(usuariosAntes + 1)
    expect(social.state.users.filter((user) => user.id === UUID_ANA)).toHaveLength(1)

    const resultado = social.addPost({
      type: 'nota',
      title: 'Nota con sesión',
      body: 'Cuerpo suficiente para publicar con cuenta real.',
      photos: [],
      visibility: 'publico',
    })
    expect(resultado.post.authorId).toBe(UUID_ANA)
    expect(social.myPosts.map((post) => post.id)).toContain(resultado.post.id)

    /* Checks de identidad propia con el id real… */
    expect(social.toggleUseful(resultado.post.id).active).toBe(false)
    social.toggleSave(resultado.post.id)
    expect(social.savedPosts.map((post) => post.id)).toContain(resultado.post.id)
    expect(
      social.updatePost(resultado.post.id, {
        title: 'Nota con sesión editada',
        body: 'Cuerpo suficiente para editar la nota.',
        tags: '',
        visibility: 'publico',
      }).ok,
    ).toBe(true)

    /* …y un comentario mío se puede editar como tal. */
    const ajena = social.state.posts.find((post) => post.authorId !== UUID_ANA)
    if (!ajena) throw new Error('No hay entradas ajenas')
    social.addComment(ajena.id, 'Comentario con sesión')
    const comentario = ajena.comments.at(-1)
    expect(comentario?.authorId).toBe(UUID_ANA)
    expect(social.updateComment(ajena.id, comentario?.id ?? '', 'Comentario editado')).toBe(true)
  })

  it('con solo el usuario de Auth (perfil aún en camino) ya manda el id real', () => {
    const social = freshStore()
    const sesion = useSesionStore()

    sesion.usuario = {
      id: UUID_ANA,
      email: 'ana@correo.com',
      user_metadata: { full_name: 'Ana Exploradora' },
    } as never

    expect(social.miId).toBe(UUID_ANA)
    expect(social.me.id).toBe(UUID_ANA)
    expect(social.me.handle).toBe('ana')
  })

  it('perfil en sesión con el mismo @apodo que el demo: no duplica y remapea «me» al id real', () => {
    const social = freshStore()
    const sesion = useSesionStore()
    const usuariosAntes = social.state.users.length
    const miaAntes = social.state.posts.find((post) => post.authorId === CURRENT_USER_ID)
    if (!miaAntes) throw new Error('No hay entradas propias sembradas')
    const idMiaAntes = miaAntes.id

    sesion.usuario = { id: UUID_ANA, email: 'explorador@correo.com', user_metadata: {} } as never
    sesion.perfil = {
      id: UUID_ANA,
      apodo: social.userByHandle('explorador')?.handle ?? 'explorador',
      nombre: 'Explorador NATIVE',
      biografia: '',
      avatar_url: null,
      huellas: 860,
      huellas_mes: 145,
      en_bienvenida: true,
      demo: false,
    }

    expect(social.state.users).toHaveLength(usuariosAntes)
    expect(social.miId).toBe(UUID_ANA)
    expect(social.me.id).toBe(UUID_ANA)
    expect(social.me.handle).toBe('explorador')
    /* Las entradas demo de «me» quedan remapeadas al id real. */
    expect(social.postById(idMiaAntes)?.authorId).toBe(UUID_ANA)
    expect(social.myPosts.map((post) => post.id)).toContain(idMiaAntes)

    /* Al salir en la misma sesión, el demo se restaura tal cual. */
    salirDeSesion(sesion)
    expect(social.miId).toBe(CURRENT_USER_ID)
    expect(social.me.id).toBe(CURRENT_USER_ID)
    expect(social.state.users).toHaveLength(usuariosAntes)
    expect(social.postById(idMiaAntes)?.authorId).toBe(CURRENT_USER_ID)
  })

  it('salir vuelve al demo «me» y reentrar no duplica al usuario real', () => {
    const social = freshStore()
    const sesion = useSesionStore()

    entrarComoAna(sesion)
    expect(social.me.id).toBe(UUID_ANA)

    salirDeSesion(sesion)
    expect(sesion.idReal).toBeNull()
    expect(social.miId).toBe(CURRENT_USER_ID)
    expect(social.me.id).toBe(CURRENT_USER_ID)

    entrarComoAna(sesion)
    expect(social.state.users.filter((user) => user.id === UUID_ANA)).toHaveLength(1)
    expect(social.state.users.filter((user) => user.handle === 'ana')).toHaveLength(1)
    expect(social.me.id).toBe(UUID_ANA)
  })

  it('cambiar de sesión reintenta el feed remoto; la fusión no duplica', async () => {
    const autoraRemota: SocialUser = {
      id: UUID_ANA,
      name: 'Ana Exploradora',
      handle: 'ana',
      bio: 'Camino con niebla.',
      huellas: 10,
      monthlyHuellas: 3,
      avatarColor: '#078080',
      joinedAt: '2026-01-01T00:00:00.000Z',
      location: 'Santa Rosa de Cabal',
      followers: 0,
      stats: { outings: 0, distanceKm: 0, elevationGainM: 0 },
    }
    const entradaRemota = makePost({ id: 'p-remoto-3b', authorId: UUID_ANA })

    estadoApiMock.disponible = true
    estadoApiMock.listarRemota.mockImplementation(async () => ({
      entradas: [entradaRemota],
      autores: [autoraRemota],
      origen: 'remoto',
    }))

    const social = freshStore()
    const sesion = useSesionStore()

    /* La lectura inicial fusiona la entrada remota una sola vez. */
    await vi.waitFor(() => expect(estadoApiMock.listarRemota).toHaveBeenCalledTimes(1))
    await vi.waitFor(() =>
      expect(social.state.posts.filter((post) => post.id === 'p-remoto-3b')).toHaveLength(1),
    )

    /* Entrar: se reintenta el feed con la identidad nueva… */
    entrarComoAna(sesion)
    await vi.waitFor(() => expect(estadoApiMock.listarRemota).toHaveBeenCalledTimes(2))

    /* …y salir también; en ambos casos sin duplicar entrada ni usuaria. */
    salirDeSesion(sesion)
    await vi.waitFor(() => expect(estadoApiMock.listarRemota).toHaveBeenCalledTimes(3))

    expect(social.state.posts.filter((post) => post.id === 'p-remoto-3b')).toHaveLength(1)
    expect(social.state.users.filter((user) => user.id === UUID_ANA)).toHaveLength(1)
    expect(social.state.users.filter((user) => user.handle === 'ana')).toHaveLength(1)
  })
})

/* ---------------- Paso 3c: escrituras remotas en segundo plano ----------------
   El estado local manda: la escritura remota solo se intenta con sesión real,
   nunca bloquea y su fallo no borra el cambio del usuario. La fuente va
   fingida vía `@/lib/api` (arriba): sin esto, con `.env.local` los tests
   intentarían POST reales. */
describe('escrituras remotas (3c)', () => {
  const UUID_ANA = '11111111-1111-4111-8111-111111111111'

  function entrarComoAna(sesion: ReturnType<typeof useSesionStore>) {
    sesion.usuario = { id: UUID_ANA, email: 'ana@correo.com', user_metadata: {} } as never
    sesion.perfil = {
      id: UUID_ANA,
      apodo: 'ana',
      nombre: 'Ana Exploradora',
      biografia: '',
      avatar_url: null,
      huellas: 10,
      huellas_mes: 3,
      en_bienvenida: false,
      demo: false,
    }
  }

  function publicar(social: ReturnType<typeof useSocialStore>) {
    return social.addPost({
      type: 'nota',
      title: 'Nota de prueba 3c',
      body: 'Cuerpo suficiente para una escritura remota de prueba.',
      photos: [],
      visibility: 'publico',
    }).post
  }

  it('sin sesión no se intenta ninguna escritura remota', () => {
    estadoApiMock.disponible = true
    const social = freshStore()

    publicar(social)
    const ajena = social.state.posts.find((post) => post.authorId !== CURRENT_USER_ID)
    if (!ajena) throw new Error('No hay entradas ajenas sembradas')
    social.addComment(ajena.id, 'Comentario sin sesión')
    social.toggleUseful(ajena.id)
    social.toggleFollow(ajena.authorId)

    expect(estadoApiMock.crearEntrada).not.toHaveBeenCalled()
    expect(estadoApiMock.crearComentario).not.toHaveBeenCalled()
    expect(estadoApiMock.marcarUtil).not.toHaveBeenCalled()
    expect(estadoApiMock.seguir).not.toHaveBeenCalled()
  })

  it('con sesión, las cuatro acciones escriben en remoto con el id real', () => {
    estadoApiMock.disponible = true
    const social = freshStore()
    const sesion = useSesionStore()
    entrarComoAna(sesion)

    const mia = publicar(social)
    expect(estadoApiMock.crearEntrada).toHaveBeenCalledWith(mia, { usuarioId: UUID_ANA })

    const ajena = social.state.posts.find(
      (post) => post.authorId !== UUID_ANA && post.authorId !== CURRENT_USER_ID,
    )
    if (!ajena) throw new Error('No hay entradas ajenas sembradas')

    social.addComment(ajena.id, 'Comentario con sesión')
    const comentario = ajena.comments.at(-1)
    expect(estadoApiMock.crearComentario).toHaveBeenCalledWith(ajena.id, comentario, {
      usuarioId: UUID_ANA,
    })

    social.toggleUseful(ajena.id)
    expect(estadoApiMock.marcarUtil).toHaveBeenCalledWith(ajena.id, true, {
      usuarioId: UUID_ANA,
    })
    social.toggleUseful(ajena.id)
    expect(estadoApiMock.marcarUtil).toHaveBeenLastCalledWith(ajena.id, false, {
      usuarioId: UUID_ANA,
    })

    const otro = strangerId(social.state.following)
    social.toggleFollow(otro)
    expect(estadoApiMock.seguir).toHaveBeenCalledWith(otro, true, { usuarioId: UUID_ANA })
    social.toggleFollow(otro)
    expect(estadoApiMock.seguir).toHaveBeenLastCalledWith(otro, false, {
      usuarioId: UUID_ANA,
    })
  })

  it('si la escritura remota falla, el cambio local sobrevive en silencio', async () => {
    estadoApiMock.disponible = true
    estadoApiMock.crearEntrada.mockResolvedValueOnce({ ok: false })
    const social = freshStore()
    const sesion = useSesionStore()
    entrarComoAna(sesion)

    const mia = publicar(social)
    await vi.waitFor(() => expect(estadoApiMock.crearEntrada).toHaveBeenCalled())

    expect(social.postById(mia.id)).toEqual(mia)
    expect(social.myPosts.map((post) => post.id)).toContain(mia.id)
  })

  it('reconcilia el id remoto de la entrada y no duplica al releer el feed', async () => {
    estadoApiMock.disponible = true
    estadoApiMock.crearEntrada.mockResolvedValueOnce({ ok: true, id: 'p-remoto-3c' })
    const social = freshStore()
    const sesion = useSesionStore()
    entrarComoAna(sesion)

    const mia = publicar(social)
    const idLocal = mia.id
    await vi.waitFor(() => expect(social.postById('p-remoto-3c')).toBeTruthy())

    expect(social.postById(idLocal)).toBeUndefined()

    /* Releer el feed remoto con el id ya reconciliado no crea otra entrada. */
    const fusion = fusionarFeed(
      { posts: social.state.posts, usuarios: social.state.users },
      {
        entradas: [makePost({ id: 'p-remoto-3c', authorId: UUID_ANA })],
        autores: [],
        origen: 'remoto',
      },
    )
    expect(fusion.posts.filter((post) => post.id === 'p-remoto-3c')).toHaveLength(1)
  })

  it('reconcilia el id remoto del comentario y remapea sus respuestas', async () => {
    estadoApiMock.disponible = true
    estadoApiMock.crearComentario
      .mockResolvedValueOnce({ ok: true, id: 'c-remoto-3c' })
      .mockResolvedValueOnce({ ok: false })
    const social = freshStore()
    const sesion = useSesionStore()
    entrarComoAna(sesion)

    const ajena = social.state.posts.find(
      (post) => post.authorId !== UUID_ANA && post.authorId !== CURRENT_USER_ID,
    )
    if (!ajena) throw new Error('No hay entradas ajenas sembradas')

    social.addComment(ajena.id, 'Comentario raíz')
    const raiz = ajena.comments.at(-1)
    if (!raiz) throw new Error('El comentario raíz no se creó')
    social.addComment(ajena.id, 'Respuesta al comentario', raiz.id)
    const respuesta = ajena.comments.at(-1)
    if (!respuesta) throw new Error('La respuesta no se creó')
    expect(respuesta.parentId).toBe(raiz.id)

    await vi.waitFor(() =>
      expect(ajena.comments.some((item) => item.id === 'c-remoto-3c')).toBe(true),
    )
    expect(respuesta.parentId).toBe('c-remoto-3c')
  })
})

/* ---------------- Paso 3d: retos y métricas ----------------
   Retos: catálogo remoto fusionado con progreso local y reclamo remoto con
   sesión. Métricas: envío en segundo plano solo con sesión real y sin PII. */
describe('retos y métricas remotas (3d)', () => {
  const UUID_ANA = '11111111-1111-4111-8111-111111111111'

  function entrarComoAna(sesion: ReturnType<typeof useSesionStore>) {
    sesion.usuario = { id: UUID_ANA, email: 'ana@correo.com', user_metadata: {} } as never
    sesion.perfil = {
      id: UUID_ANA,
      apodo: 'ana',
      nombre: 'Ana Exploradora',
      biografia: '',
      avatar_url: null,
      huellas: 10,
      huellas_mes: 3,
      en_bienvenida: false,
      demo: false,
    }
  }

  const retoRemoto: Challenge = {
    id: 'ch1',
    title: 'Tres salidas, tres veredas',
    description: 'Registra tres salidas en veredas distintas este mes.',
    target: 3,
    current: 0,
    unit: 'salidas',
    rewardPoints: 50,
    rewardLabel: '+50 huellas',
    endsAt: '2026-12-31T23:59:59.000Z',
    claimed: false,
  }

  it('fusiona catálogo remoto sin perder el progreso local y aplica reclamaciones', async () => {
    estadoApiMock.disponible = true
    estadoApiMock.listarRetos.mockResolvedValue({
      retos: [retoRemoto, { ...retoRemoto, id: 'ch-nuevo', title: 'Reto nuevo remoto' }],
      origen: 'remoto',
    })
    estadoApiMock.listarReclamados.mockResolvedValue([
      { retoId: 'ch1', reclamadoEn: '2026-12-20T10:00:00.000Z' },
    ])

    const social = freshStore()

    await vi.waitFor(() =>
      expect(social.state.challenges.some((item) => item.id === 'ch-nuevo')).toBe(true),
    )
    const ch1 = social.state.challenges.find((item) => item.id === 'ch1')
    expect(ch1?.current).toBe(1)
    expect(ch1?.claimed).toBe(true)
    const nuevo = social.state.challenges.find((item) => item.id === 'ch-nuevo')
    expect(nuevo?.current).toBe(0)
    expect(nuevo?.claimed).toBe(false)
  })

  it('reclamar reto: con sesión escribe remoto, métrica y no rompe si falla', async () => {
    estadoApiMock.disponible = true
    estadoApiMock.reclamarReto.mockResolvedValue({ ok: false })
    const social = freshStore()
    const sesion = useSesionStore()
    entrarComoAna(sesion)

    const reto = social.state.challenges.find((item) => item.id === 'ch3')
    if (!reto) throw new Error('No hay reto ch3 sembrado')
    expect(reto.current).toBeGreaterThanOrEqual(reto.target)

    const resultado = social.claimChallenge(reto.id)

    expect(resultado.ok).toBe(true)
    expect(reto.claimed).toBe(true)
    expect(estadoApiMock.reclamarReto).toHaveBeenCalledWith(reto.id, { usuarioId: UUID_ANA })
    expect(estadoApiMock.registrarEventoMetrica).toHaveBeenCalledWith('challenge_claimed', {
      retoId: reto.id,
    })
  })

  it('reclamar reto sin sesión no toca la escritura remota ni las métricas', () => {
    estadoApiMock.disponible = true
    const social = freshStore()

    const reto = social.state.challenges.find((item) => item.id === 'ch3')
    if (!reto) throw new Error('No hay reto ch3 sembrado')
    social.claimChallenge(reto.id)

    expect(reto.claimed).toBe(true)
    expect(estadoApiMock.reclamarReto).not.toHaveBeenCalled()
    expect(estadoApiMock.registrarEventoMetrica).not.toHaveBeenCalled()
  })

  it('las métricas remotas solo se envían con sesión y viajan limpias', async () => {
    estadoApiMock.disponible = true
    const social = freshStore()
    const sesion = useSesionStore()

    social.addPost({
      type: 'nota',
      title: 'Nota sin sesión',
      body: 'Cuerpo suficiente para publicar sin cuenta real.',
      photos: [],
      visibility: 'publico',
    })
    expect(estadoApiMock.registrarEventoMetrica).not.toHaveBeenCalled()

    entrarComoAna(sesion)
    social.addPost({
      type: 'nota',
      title: 'Nota con sesión',
      body: 'Cuerpo suficiente para publicar con cuenta real.',
      photos: [],
      visibility: 'publico',
    })
    expect(estadoApiMock.registrarEventoMetrica).toHaveBeenCalledWith('published', {
      type: 'nota',
    })

    const ajena = social.state.posts.find(
      (post) => post.authorId !== UUID_ANA && post.authorId !== CURRENT_USER_ID,
    )
    if (!ajena) throw new Error('No hay entradas ajenas sembradas')
    social.addComment(ajena.id, 'Comentario con sesión 3d')
    expect(estadoApiMock.registrarEventoMetrica).toHaveBeenCalledWith('commented', {
      postType: ajena.type,
    })

    social.registrarVistaRuta('r01')
    expect(estadoApiMock.registrarEventoMetrica).toHaveBeenCalledWith('route_viewed', {
      routeId: 'r01',
    })
  })
})

