import { describe, expect, it, vi } from 'vitest'
import { CURRENT_USER_ID } from '@/data/social'
import type { Post, SocialUser } from '@/types/social'
import { crearFuenteEntradas, fusionarFeed } from './index'
import type { FeedEntradas, FuenteEntradas } from './types'

/* En vitest no hay VITE_SUPABASE_URL: el selector real debe ver el backend
   como no disponible y no tocar la red. */
vi.mock('@/lib/supabase', () => ({
  supabaseDisponible: false,
  obtenerCliente: () => null,
}))

function post(overrides: Partial<Post> & Pick<Post, 'id' | 'authorId'>): Post {
  return {
    type: 'nota',
    title: 'Entrada de prueba',
    body: 'Cuerpo de prueba con suficiente texto para el feed.',
    category: 'sendero',
    location: 'Santa Rosa de Cabal',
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

function usuario(
  overrides: Partial<SocialUser> & Pick<SocialUser, 'id' | 'handle'>,
): SocialUser {
  return {
    name: 'Persona',
    bio: '',
    huellas: 0,
    monthlyHuellas: 0,
    avatarColor: '#078080',
    joinedAt: '2026-01-01T00:00:00.000Z',
    location: 'Santa Rosa de Cabal',
    followers: 0,
    stats: { outings: 0, distanceKm: 0, elevationGainM: 0 },
    ...overrides,
  }
}

function feed(overrides: Partial<FeedEntradas> = {}): FeedEntradas {
  return { entradas: [], autores: [], origen: 'remoto', ...overrides }
}

describe('selector de fuente de entradas', () => {
  it('sin supabaseDisponible usa el local sin tocar la remota', async () => {
    const listarRemota = vi.fn(async () => feed({ entradas: [post({ id: 'remoto', authorId: 'x' })] }))
    const remota: FuenteEntradas = { listar: listarRemota }
    const local = [post({ id: 'local', authorId: CURRENT_USER_ID })]

    const resultado = await crearFuenteEntradas({ local: () => local, remota }).listar()

    expect(resultado).toEqual({ entradas: local, autores: [], origen: 'local' })
    expect(listarRemota).not.toHaveBeenCalled()
  })

  it('con backend devuelve el feed remoto cuando trae filas', async () => {
    const remoto = feed({
      entradas: [post({ id: 'p-remoto', authorId: 'uuid-1' })],
      autores: [usuario({ id: 'uuid-1', handle: 'remota' })],
    })
    const fuente = crearFuenteEntradas({
      local: () => [],
      remota: { listar: async () => remoto },
      disponible: true,
    })

    await expect(fuente.listar()).resolves.toBe(remoto)
  })

  it('si la remota lanza (red/RLS/sesión), cae al feed local', async () => {
    const local = [post({ id: 'local', authorId: CURRENT_USER_ID })]
    const fuente = crearFuenteEntradas({
      local: () => local,
      remota: {
        listar: async () => {
          throw new Error('Failed to fetch')
        },
      },
      disponible: true,
    })

    const resultado = await fuente.listar()

    expect(resultado.origen).toBe('local')
    expect(resultado.entradas).toBe(local)
  })

  it('si la remota vuelve vacía, conserva el feed local (regla de oro)', async () => {
    const local = [post({ id: 'local', authorId: CURRENT_USER_ID })]
    const fuente = crearFuenteEntradas({
      local: () => local,
      remota: { listar: async () => feed({ entradas: [] }) },
      disponible: true,
    })

    const resultado = await fuente.listar()

    expect(resultado.origen).toBe('local')
    expect(resultado.entradas).toBe(local)
  })

  it('si remota y local están vacías, devuelve local vacío sin lanzar', async () => {
    const fuente = crearFuenteEntradas({
      local: () => [],
      remota: { listar: async () => feed({ entradas: [] }) },
      disponible: true,
    })

    await expect(fuente.listar()).resolves.toEqual({
      entradas: [],
      autores: [],
      origen: 'local',
    })
  })
})

describe('fusión remoto → local', () => {
  it('conserva las entradas locales con sus interacciones y añade las remotas nuevas', () => {
    const local = post({
      id: 'p01',
      authorId: 'u-valentina',
      useful: [CURRENT_USER_ID],
      savedBy: [CURRENT_USER_ID],
      comments: [
        {
          id: 'c01',
          authorId: CURRENT_USER_ID,
          body: 'Comentario local que no se debe perder.',
          createdAt: '2026-12-02T10:00:00.000Z',
        },
      ],
    })
    const remotaMisma = post({ id: 'p01', authorId: 'uuid-valentina', useful: [], savedBy: [] })
    const remotaNueva = post({ id: 'p02', authorId: 'uuid-valentina' })
    const estado = {
      posts: [local],
      usuarios: [
        usuario({ id: 'u-valentina', handle: 'vale.niebla' }),
        usuario({ id: CURRENT_USER_ID, handle: 'explorador' }),
      ],
    }

    const fusion = fusionarFeed(
      estado,
      feed({
        entradas: [remotaMisma, remotaNueva],
        autores: [usuario({ id: 'uuid-valentina', handle: 'vale.niebla' })],
      }),
    )

    /* La local manda: mismo objeto, mismas interacciones. */
    expect(fusion.posts[0]).toBe(local)
    expect(fusion.posts.map((entrada) => entrada.id)).toEqual(['p01', 'p02'])
    /* El autor remoto se reconoce por @apodo: no se duplica el usuario. */
    expect(fusion.usuarios.map((item) => item.id)).toEqual(['u-valentina', CURRENT_USER_ID])
    expect(fusion.posts[1]?.authorId).toBe('u-valentina')
  })

  it('añade los autores remotos que no existen en local', () => {
    const fusion = fusionarFeed(
      { posts: [], usuarios: [] },
      feed({
        entradas: [post({ id: 'p10', authorId: 'uuid-nuevo' })],
        autores: [usuario({ id: 'uuid-nuevo', handle: 'nuevo' })],
      }),
    )

    expect(fusion.usuarios.map((item) => item.id)).toEqual(['uuid-nuevo'])
    expect(fusion.posts[0]?.authorId).toBe('uuid-nuevo')
  })

  it('descarta entradas cuyo autor no se conoce (mejor no pintarlas)', () => {
    const fusion = fusionarFeed(
      { posts: [], usuarios: [] },
      feed({ entradas: [post({ id: 'p-x', authorId: 'uuid-fantasma' })] }),
    )

    expect(fusion.posts).toEqual([])
    expect(fusion.usuarios).toEqual([])
  })

  it('un feed de origen local no cambia el estado', () => {
    const estado = {
      posts: [post({ id: 'p01', authorId: CURRENT_USER_ID })],
      usuarios: [usuario({ id: CURRENT_USER_ID, handle: 'explorador' })],
    }

    const fusion = fusionarFeed(
      estado,
      feed({ origen: 'local', entradas: [post({ id: 'p02', authorId: CURRENT_USER_ID })] }),
    )

    expect(fusion).toBe(estado)
  })
})
