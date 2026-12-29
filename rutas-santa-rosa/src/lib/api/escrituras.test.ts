import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Post, PostComment } from '@/types/social'
import { crearFuenteEscrituras } from './index'
import { crearFuenteEscriturasRemota } from './remota'
import type { FuenteEscrituras } from './types'

const UUID_ANA = '11111111-1111-4111-8111-111111111111'
const UUID_OTRO = '22222222-2222-4222-8222-222222222222'
const PERFIL = { apodo: 'ana', nombre: 'Ana Exploradora' }

function entrada(overrides: Partial<Post> = {}): Post {
  return {
    id: 'p-3c',
    authorId: UUID_ANA,
    type: 'salida',
    title: 'Subida al termal con niebla',
    body: 'Cuerpo largo suficiente para pasar los checks del esquema remoto.',
    category: 'rio',
    routeId: 'r01',
    location: 'Aguas termales y cascadas',
    photos: [{ id: 'ph1', alt: 'Niebla', seed: 3, src: 'data:image/jpeg;base64,xx' }],
    createdAt: '2026-12-20T10:00:00.000Z',
    useful: [],
    usefulPoints: 4,
    usefulAwarded: [],
    comments: [],
    savedBy: [],
    tags: ['Niebla'],
    verified: false,
    visibility: 'publico',
    ...overrides,
  }
}

function comentario(overrides: Partial<PostComment> = {}): PostComment {
  return {
    id: 'c-3c',
    authorId: UUID_ANA,
    body: 'Buen dato, gracias.',
    createdAt: '2026-12-20T11:00:00.000Z',
    ...overrides,
  }
}

interface RespuestaFalsa {
  data?: unknown
  error?: { message: string; code?: string } | null
}

type ClaveRespuesta =
  | 'perfiles.upsert'
  | 'perfiles.select'
  | 'entradas.insert'
  | 'comentarios.insert'
  | 'entradas_utiles.insert'
  | 'entradas_utiles.delete'
  | 'seguimientos.insert'
  | 'seguimientos.delete'

interface Registro {
  tabla: string
  accion: 'insert' | 'upsert' | 'delete' | 'select'
  payload?: unknown
  opciones?: unknown
  filtros: Array<[string, unknown]>
}

/**
 * Cliente Supabase mínimo para escrituras: registra cada operación con su
 * payload y filtros, y responde lo que diga `respuestas` (éxito por defecto).
 */
function clienteFalso(
  respuestas: Partial<Record<ClaveRespuesta, RespuestaFalsa>> = {},
) {
  const registros: Registro[] = []

  const responder = (tabla: string, accion: Registro['accion']) => {
    const respuesta = respuestas[`${tabla}.${accion}` as ClaveRespuesta] ?? {}
    return { data: respuesta.data ?? null, error: respuesta.error ?? null }
  }

  const from = vi.fn((tabla: string) => {
    const registrar = (accion: Registro['accion']) => {
      const registro: Registro = { tabla, accion, filtros: [] }
      registros.push(registro)
      return registro
    }

    /* Constructor awaitable de PostgREST: `delete().eq().eq()` y
       `select().eq().maybeSingle()`. */
    const filtro = (registro: Registro) => {
      const builder = {
        eq: vi.fn((columna: string, valor: unknown) => {
          registro.filtros.push([columna, valor])
          return builder
        }),
        maybeSingle: vi.fn(async () => responder(tabla, registro.accion)),
        then: (resolver: (valor: unknown) => unknown) =>
          Promise.resolve(responder(tabla, registro.accion)).then(resolver),
      }
      return builder
    }

    return {
      insert: vi.fn((payload: unknown) => {
        registrar('insert').payload = payload
        return Promise.resolve(responder(tabla, 'insert'))
      }),
      upsert: vi.fn((payload: unknown, opciones?: unknown) => {
        const registro = registrar('upsert')
        registro.payload = payload
        registro.opciones = opciones
        return Promise.resolve(responder(tabla, 'upsert'))
      }),
      delete: vi.fn(() => filtro(registrar('delete'))),
      select: vi.fn(() => filtro(registrar('select'))),
    }
  })

  return { cliente: { from } as unknown as SupabaseClient, registros, from }
}

describe('selector de escrituras', () => {
  it('sin backend devuelve no-ops locales: nunca hay red ni error visible', async () => {
    const fuente = crearFuenteEscrituras({ identidad: () => UUID_ANA, disponible: false })

    await expect(
      fuente.entradas.crear(entrada(), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
    await expect(
      fuente.entradas.marcarUtil('p-3c', true, { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
    await expect(
      fuente.comentarios.crear('p-3c', comentario(), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
    await expect(
      fuente.seguimientos.seguir(UUID_OTRO, true, { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
  })

  it('con backend delega en la fuente remota inyectada', async () => {
    const remota: FuenteEscrituras = {
      entradas: {
        crear: vi.fn(async () => ({ ok: true, id: 'p-remoto' })),
        marcarUtil: vi.fn(async () => ({ ok: true })),
      },
      comentarios: { crear: vi.fn(async () => ({ ok: true })) },
      seguimientos: { seguir: vi.fn(async () => ({ ok: true })) },
    }
    const fuente = crearFuenteEscrituras({
      identidad: () => UUID_ANA,
      remota,
      disponible: true,
    })

    await expect(
      fuente.entradas.crear(entrada(), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: true, id: 'p-remoto' })
    expect(remota.entradas.crear).toHaveBeenCalledTimes(1)
  })
})

describe('escrituras remotas · sesión', () => {
  it('sin sesión no toca el cliente', async () => {
    const { cliente, from } = clienteFalso()
    const fuente = crearFuenteEscriturasRemota({
      identidad: () => null,
      perfil: () => PERFIL,
      cliente,
    })

    const resultado = await fuente.entradas.crear(entrada(), { usuarioId: 'me' })

    expect(resultado).toEqual({ ok: false })
    expect(from).not.toHaveBeenCalled()
  })

  it('con un contexto de otra persona tampoco escribe', async () => {
    const { cliente, from } = clienteFalso()
    const fuente = crearFuenteEscriturasRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    })

    const resultado = await fuente.seguimientos.seguir(UUID_OTRO, true, {
      usuarioId: 'me',
    })

    expect(resultado).toEqual({ ok: false })
    expect(from).not.toHaveBeenCalled()
  })
})

describe('escrituras remotas · entradas', () => {
  it('asegura el perfil una vez y publica con las columnas exactas', async () => {
    const { cliente, registros } = clienteFalso()
    const fuente = crearFuenteEscriturasRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    })
    const post = entrada()

    const resultado = await fuente.entradas.crear(post, { usuarioId: UUID_ANA })

    expect(resultado).toEqual({ ok: true, id: post.id })

    const perfil = registros.find(
      (registro) => registro.tabla === 'perfiles' && registro.accion === 'upsert',
    )
    expect(perfil?.payload).toEqual({ id: UUID_ANA, ...PERFIL })
    expect(perfil?.opciones).toEqual({ onConflict: 'id', ignoreDuplicates: true })

    const insert = registros.find(
      (registro) => registro.tabla === 'entradas' && registro.accion === 'insert',
    )
    expect(insert?.payload).toEqual({
      id: 'p-3c',
      autor_id: UUID_ANA,
      tipo: 'salida',
      titulo: 'Subida al termal con niebla',
      cuerpo: 'Cuerpo largo suficiente para pasar los checks del esquema remoto.',
      categoria: 'rio',
      visibilidad: 'publico',
      ruta_id: 'r01',
      lugar_id: null,
      fotos: [{ id: 'ph1', alt: 'Niebla', seed: 3 }],
      estadisticas: null,
      etiquetas: ['Niebla'],
      area_protegida_id: null,
      guia: null,
      puntos_utiles: 4,
    })

    /* Segunda escritura: el perfil ya está asegurado, no se repite. */
    await fuente.entradas.marcarUtil('p-3c', true, { usuarioId: UUID_ANA })
    expect(
      registros.filter(
        (registro) => registro.tabla === 'perfiles' && registro.accion === 'upsert',
      ),
    ).toHaveLength(1)
  })

  it('un error de PostgREST (RLS 42501) devuelve ok:false sin lanzar', async () => {
    const { cliente } = clienteFalso({
      'entradas.insert': {
        error: {
          message: 'new row violates row-level security policy for table "entradas"',
          code: '42501',
        },
      },
    })
    const fuente = crearFuenteEscriturasRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    })

    await expect(
      fuente.entradas.crear(entrada(), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
  })

  it('una caída de red devuelve ok:false sin lanzar', async () => {
    const cliente = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    const fuente = crearFuenteEscriturasRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    })

    await expect(
      fuente.entradas.crear(entrada(), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
  })
})

describe('escrituras remotas · útil y seguimientos', () => {
  it('marca y desmarca «útil» con las claves de entradas_utiles', async () => {
    const { cliente, registros } = clienteFalso()
    const fuente = crearFuenteEscriturasRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    })

    await fuente.entradas.marcarUtil('p-3c', true, { usuarioId: UUID_ANA })
    const alta = registros.find(
      (registro) => registro.tabla === 'entradas_utiles' && registro.accion === 'insert',
    )
    expect(alta?.payload).toEqual({ entrada_id: 'p-3c', usuario_id: UUID_ANA })

    await fuente.entradas.marcarUtil('p-3c', false, { usuarioId: UUID_ANA })
    const baja = registros.find(
      (registro) => registro.tabla === 'entradas_utiles' && registro.accion === 'delete',
    )
    expect(baja?.filtros).toEqual([
      ['entrada_id', 'p-3c'],
      ['usuario_id', UUID_ANA],
    ])
  })

  it('sigue y deja de seguir con las claves de seguimientos', async () => {
    const { cliente, registros } = clienteFalso()
    const fuente = crearFuenteEscriturasRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    })

    await fuente.seguimientos.seguir(UUID_OTRO, true, { usuarioId: UUID_ANA })
    const alta = registros.find(
      (registro) => registro.tabla === 'seguimientos' && registro.accion === 'insert',
    )
    expect(alta?.payload).toEqual({ seguidor_id: UUID_ANA, seguido_id: UUID_OTRO })

    await fuente.seguimientos.seguir(UUID_OTRO, false, { usuarioId: UUID_ANA })
    const baja = registros.find(
      (registro) => registro.tabla === 'seguimientos' && registro.accion === 'delete',
    )
    expect(baja?.filtros).toEqual([
      ['seguidor_id', UUID_ANA],
      ['seguido_id', UUID_OTRO],
    ])
  })
})

describe('escrituras remotas · comentarios y perfil', () => {
  it('añade un comentario con entrada, autor y padre', async () => {
    const { cliente, registros } = clienteFalso()
    const fuente = crearFuenteEscriturasRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    })
    const nuevo = comentario({ parentId: 'c-padre' })

    const resultado = await fuente.comentarios.crear('p-3c', nuevo, {
      usuarioId: UUID_ANA,
    })

    expect(resultado).toEqual({ ok: true, id: nuevo.id })
    const insert = registros.find(
      (registro) => registro.tabla === 'comentarios' && registro.accion === 'insert',
    )
    expect(insert?.payload).toEqual({
      id: 'c-3c',
      entrada_id: 'p-3c',
      autor_id: UUID_ANA,
      padre_id: 'c-padre',
      cuerpo: 'Buen dato, gracias.',
    })
  })

  it('si el upsert del perfil falla pero la fila existe, la escritura sigue', async () => {
    const { cliente, registros } = clienteFalso({
      'perfiles.upsert': {
        error: { message: 'duplicate key value violates unique constraint "perfiles_apodo_key"' },
      },
      'perfiles.select': { data: { id: UUID_ANA } },
    })
    const fuente = crearFuenteEscriturasRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    })

    const resultado = await fuente.seguimientos.seguir(UUID_OTRO, true, {
      usuarioId: UUID_ANA,
    })

    expect(resultado).toEqual({ ok: true })
    expect(
      registros.some(
        (registro) => registro.tabla === 'seguimientos' && registro.accion === 'insert',
      ),
    ).toBe(true)
  })
})
