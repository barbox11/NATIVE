import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  crearFuenteEntradasRemota,
  mapearEntrada,
  mapearPerfil,
  type EntradaRemota,
  type PerfilRemoto,
} from './remota'

const perfil: PerfilRemoto = {
  id: 'uuid-valentina',
  apodo: 'vale.niebla',
  nombre: 'Valentina Restrepo',
  biografia: 'Biología, niebla y cámaras viejas.',
  avatar_url: null,
  huellas: 2480,
  huellas_mes: 320,
  en_bienvenida: true,
  demo: true,
  creado_en: '2024-08-02T10:00:00.000Z',
}

function fila(overrides: Partial<EntradaRemota> = {}): EntradaRemota {
  return {
    id: 'p01',
    autor_id: perfil.id,
    tipo: 'salida',
    titulo: 'El cañón amaneció con niebla baja',
    cuerpo: 'Salí a las 5:40 con la idea de llegar antes que el sol.',
    categoria: 'rio',
    visibilidad: 'publico',
    ruta_id: 'r01',
    lugar_id: null,
    fotos: [{ id: 'ph01', alt: 'Niebla sobre el cañón', seed: 12 }],
    estadisticas: { distanceKm: 12.8, elevationGainM: 620, durationMin: 285 },
    etiquetas: ['Niebla', 'Cascada'],
    area_protegida_id: null,
    guia: null,
    puntos_utiles: 10,
    oculta: false,
    demo: true,
    creado_en: '2026-12-20T10:00:00.000Z',
    autor: perfil,
    ...overrides,
  }
}

/** Cliente Supabase mínimo: imita la cadena de PostgREST usada por la fuente. */
function clienteFalso(respuesta: {
  data?: unknown
  error?: { message: string } | null
}) {
  const limit = vi.fn(async () => ({
    data: respuesta.data ?? null,
    error: respuesta.error ?? null,
  }))
  const order = vi.fn(() => ({ limit }))
  const select = vi.fn(() => ({ order }))
  const from = vi.fn(() => ({ select }))
  return {
    cliente: { from } as unknown as SupabaseClient,
    from,
    select,
    order,
    limit,
  }
}

describe('mapeo remoto → dominio', () => {
  it('traduce las columnas en español al Post de la app', () => {
    const post = mapearEntrada(fila())

    expect(post).toMatchObject({
      id: 'p01',
      authorId: 'uuid-valentina',
      type: 'salida',
      title: 'El cañón amaneció con niebla baja',
      body: 'Salí a las 5:40 con la idea de llegar antes que el sol.',
      category: 'rio',
      routeId: 'r01',
      location: 'Aguas termales y cascadas',
      createdAt: '2026-12-20T10:00:00.000Z',
      usefulPoints: 10,
      visibility: 'publico',
      tags: ['Niebla', 'Cascada'],
    })
    expect(post.stats).toEqual({ distanceKm: 12.8, elevationGainM: 620, durationMin: 285 })
    expect(post.photos).toEqual([{ id: 'ph01', alt: 'Niebla sobre el cañón', seed: 12 }])
    /* Lo que aún no lee el remoto queda vacío: la fusión conserva lo local. */
    expect(post.useful).toEqual([])
    expect(post.comments).toEqual([])
    expect(post.savedBy).toEqual([])
    expect(post.hidden).toBe(false)
  })

  it('tolera campos raros de jsonb y valores fuera de dominio', () => {
    const post = mapearEntrada(
      fila({
        categoria: 'inventada',
        visibilidad: 'otra',
        fotos: 'no-es-array',
        estadisticas: { raro: true },
        guia: { name: 'sin credencial' },
        autor: null,
        area_protegida_id: 'pnn-los-nevados',
        oculta: true,
      }),
    )

    expect(post.category).toBe('sendero')
    expect(post.visibility).toBe('publico')
    expect(post.photos).toEqual([])
    expect(post.stats).toBeUndefined()
    expect(post.guide).toBeUndefined()
    expect(post.authorId).toBe('uuid-valentina')
    expect(post.protectedAreaId).toBe('pnn-los-nevados')
    expect(post.hidden).toBe(true)
  })

  it('mapea el aval de guía cuando viene completo', () => {
    const post = mapearEntrada(
      fila({
        guia: {
          name: 'Guía de PNN Los Nevados',
          credentialId: 'NAT-2026-0001',
          kind: 'persona_juridica',
        },
      }),
    )
    expect(post.guide).toEqual({
      name: 'Guía de PNN Los Nevados',
      credentialId: 'NAT-2026-0001',
      kind: 'persona_juridica',
    })
  })

  it('mapea el perfil remoto al SocialUser de la app', () => {
    const usuario = mapearPerfil({ ...perfil, avatar_url: 'https://foto/avatar.jpg' })

    expect(usuario).toMatchObject({
      id: 'uuid-valentina',
      name: 'Valentina Restrepo',
      handle: 'vale.niebla',
      bio: 'Biología, niebla y cámaras viejas.',
      huellas: 2480,
      monthlyHuellas: 320,
      joinedAt: '2024-08-02T10:00:00.000Z',
      avatar_url: 'https://foto/avatar.jpg',
    })
    expect(usuario.stats).toEqual({ outings: 0, distanceKm: 0, elevationGainM: 0 })
  })
})

describe('fuente remota de entradas', () => {
  it('lee entradas y deduplica los autores embebidos', async () => {
    const { cliente, from, select, order, limit } = clienteFalso({
      data: [fila(), fila({ id: 'p02', titulo: 'Otra entrada del cañón' })],
    })

    const feed = await crearFuenteEntradasRemota(cliente).listar()

    expect(feed.origen).toBe('remoto')
    expect(feed.entradas.map((entrada) => entrada.id)).toEqual(['p01', 'p02'])
    expect(feed.autores).toHaveLength(1)
    expect(feed.autores[0]?.id).toBe('uuid-valentina')

    expect(from).toHaveBeenCalledWith('entradas')
    expect(select).toHaveBeenCalledWith(
      expect.stringContaining('autor:perfiles!entradas_autor_id_fkey'),
    )
    expect(order).toHaveBeenCalledWith('creado_en', { ascending: false })
    expect(limit).toHaveBeenCalled()
  })

  it('si PostgREST devuelve error, rechaza para que el selector caiga a local', async () => {
    const { cliente } = clienteFalso({ error: { message: 'permission denied' } })

    await expect(crearFuenteEntradasRemota(cliente).listar()).rejects.toThrow(
      'permission denied',
    )
  })

  it('si la red falla, rechaza de forma controlada', async () => {
    const cliente = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient

    await expect(crearFuenteEntradasRemota(cliente).listar()).rejects.toThrow(
      'Failed to fetch',
    )
  })

  it('sin cliente configurado, rechaza y no toca la red', async () => {
    await expect(crearFuenteEntradasRemota(null).listar()).rejects.toThrow(
      'Supabase no está configurado',
    )
  })
})
