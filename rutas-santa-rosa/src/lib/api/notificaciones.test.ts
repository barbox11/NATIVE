import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { SocialNotification } from '@/types/social'
import type { FuenteNotificaciones } from './types'
import {
  MAX_NOTIFICACIONES,
  NOTIFICACION_COLUMNAS,
  crearFuenteNotificaciones,
  crearFuenteNotificacionesLocal,
  crearFuenteNotificacionesRemota,
  mapearNotificacion,
  type NotificacionRemota,
} from './notificaciones'

const UUID_ANA = '11111111-1111-4111-8111-111111111111'
const UUID_OTRO = '22222222-2222-4222-8222-222222222222'

function fila(overrides: Partial<NotificacionRemota> = {}): NotificacionRemota {
  return {
    id: 'n-remota-1',
    usuario_id: UUID_ANA,
    tipo: 'comentario',
    texto: 'Alguien comentó tu entrada.',
    enlace: '/comunidad/p01',
    leida: false,
    creado_en: '2026-12-20T10:00:00.000Z',
    ...overrides,
  }
}

function notificacion(overrides: Partial<SocialNotification> = {}): SocialNotification {
  return {
    id: 'n01',
    kind: 'comment',
    text: 'Alguien comentó tu entrada.',
    href: '/comunidad/p01',
    createdAt: '2026-12-20T10:00:00.000Z',
    read: false,
    ...overrides,
  }
}

interface RespuestaFalsa {
  data?: unknown
  error?: { message: string; code?: string } | null
}

type ClaveRespuesta = 'notificaciones.select' | 'notificaciones.update'

interface Registro {
  tabla: string
  accion: 'select' | 'update'
  columnas?: string
  payload?: unknown
  filtros: Array<[string, unknown]>
  orden?: unknown[]
  limite?: number
}

/** Cliente Supabase mínimo para notificaciones: registra la cadena PostgREST. */
function clienteFalso(respuestas: Partial<Record<ClaveRespuesta, RespuestaFalsa>> = {}) {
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

    const filtro = (registro: Registro) => {
      const builder = {
        eq: vi.fn((columna: string, valor: unknown) => {
          registro.filtros.push([columna, valor])
          return builder
        }),
        order: vi.fn((...args: unknown[]) => {
          ;(registro.orden ??= []).push(args)
          return builder
        }),
        limit: vi.fn(async (n: number) => {
          registro.limite = n
          return responder(tabla, registro.accion)
        }),
        then: (
          resolver: (valor: unknown) => unknown,
          rechazar?: (error: unknown) => unknown,
        ) => Promise.resolve(responder(tabla, registro.accion)).then(resolver, rechazar),
      }
      return builder
    }

    return {
      select: vi.fn((columnas: string) => {
        const registro = registrar('select')
        registro.columnas = columnas
        return filtro(registro)
      }),
      update: vi.fn((payload: unknown) => {
        const registro = registrar('update')
        registro.payload = payload
        return filtro(registro)
      }),
    }
  })

  return { cliente: { from } as unknown as SupabaseClient, registros, from }
}

describe('mapeo de notificación remota → dominio', () => {
  it('traduce las columnas en español a SocialNotification', () => {
    expect(mapearNotificacion(fila({ leida: true }))).toEqual({
      id: 'n-remota-1',
      kind: 'comment',
      text: 'Alguien comentó tu entrada.',
      createdAt: '2026-12-20T10:00:00.000Z',
      read: true,
      href: '/comunidad/p01',
    })
  })

  it('mapea los seis tipos del CHECK de 0002:152 a su kind', () => {
    const esperado: Array<[string, SocialNotification['kind']]> = [
      ['util', 'useful'],
      ['comentario', 'comment'],
      ['seguir', 'follow'],
      ['rango', 'rank'],
      ['reto', 'challenge'],
      ['entrada', 'post'],
    ]

    for (const [tipo, kind] of esperado) {
      expect(mapearNotificacion(fila({ tipo }))?.kind).toBe(kind)
    }
  })

  it('sin enlace (null, vacío o espacios) omite href', () => {
    for (const enlace of [null, '', '   ']) {
      const mapeada = mapearNotificacion(fila({ enlace }))
      expect(mapeada).not.toBeNull()
      expect('href' in (mapeada as SocialNotification)).toBe(false)
    }
  })

  it('leida solo cuenta como leída si es booleano true', () => {
    expect(mapearNotificacion(fila({ leida: true }))?.read).toBe(true)
    expect(mapearNotificacion(fila({ leida: false }))?.read).toBe(false)
    expect(mapearNotificacion(fila({ leida: null }))?.read).toBe(false)
    expect(
      mapearNotificacion(fila({ leida: 'sí' as unknown as boolean }))?.read,
    ).toBe(false)
  })

  it('recorta el texto a 300 y limpia espacios de id, texto y enlace', () => {
    const mapeada = mapearNotificacion(
      fila({
        id: '  n-remota-1  ',
        texto: `  ${'x'.repeat(400)}  `,
        enlace: '  /rangos  ',
      }),
    )

    expect(mapeada?.id).toBe('n-remota-1')
    expect(mapeada?.text).toHaveLength(300)
    expect(mapeada?.href).toBe('/rangos')
  })

  it('descarta filas con id, tipo, texto o fecha inválidos', () => {
    expect(mapearNotificacion(fila({ id: '  ' }))).toBeNull()
    expect(mapearNotificacion(fila({ tipo: 'spam' }))).toBeNull()
    expect(mapearNotificacion(fila({ tipo: '' }))).toBeNull()
    expect(mapearNotificacion(fila({ texto: '' }))).toBeNull()
    expect(mapearNotificacion(fila({ texto: '   ' }))).toBeNull()
    expect(mapearNotificacion(fila({ texto: null }))).toBeNull()
    expect(mapearNotificacion(fila({ creado_en: 'fecha rota' }))).toBeNull()
    expect(mapearNotificacion(fila({ creado_en: null }))).toBeNull()
    expect(mapearNotificacion(null as unknown as NotificacionRemota)).toBeNull()
  })
})

describe('fuente remota de notificaciones · listar', () => {
  it('lee solo las propias, más recientes primero, con tope 40 y descarta inválidas', async () => {
    const { cliente, registros } = clienteFalso({
      'notificaciones.select': {
        data: [
          fila(),
          fila({ id: 'mala', tipo: 'spam' }),
          fila({ id: 'n-remota-2', tipo: 'util', leida: true }),
        ],
      },
    })

    const resultado = await crearFuenteNotificacionesRemota({
      identidad: () => UUID_ANA,
      cliente,
    }).listarNotificaciones()

    expect(resultado.origen).toBe('remoto')
    expect(resultado.notificaciones.map((item) => item.id)).toEqual([
      'n-remota-1',
      'n-remota-2',
    ])
    expect(resultado.notificaciones[1]).toMatchObject({ kind: 'useful', read: true })

    const lectura = registros.find(
      (registro) => registro.tabla === 'notificaciones' && registro.accion === 'select',
    )
    expect(lectura?.columnas).toBe(NOTIFICACION_COLUMNAS)
    expect(lectura?.filtros).toEqual([['usuario_id', UUID_ANA]])
    expect(lectura?.orden).toEqual([
      ['creado_en', { ascending: false }],
      ['id', { ascending: false }],
    ])
    expect(lectura?.limite).toBe(MAX_NOTIFICACIONES)
    expect(MAX_NOTIFICACIONES).toBe(40)
  })

  it('sin sesión no consulta nada y devuelve vacío sin lanzar', async () => {
    const { cliente, from } = clienteFalso()
    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => null, cliente }).listarNotificaciones(),
    ).resolves.toEqual({ notificaciones: [], origen: 'remoto' })
    expect(from).not.toHaveBeenCalled()
  })

  it('sin cliente devuelve vacío sin tocar la red', async () => {
    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => UUID_ANA, cliente: null }).listarNotificaciones(),
    ).resolves.toEqual({ notificaciones: [], origen: 'remoto' })
  })

  it('un error de PostgREST o caída de red devuelve vacío sin lanzar', async () => {
    const conError = clienteFalso({
      'notificaciones.select': { error: { message: 'permission denied', code: '42501' } },
    })
    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => UUID_ANA, cliente: conError.cliente }).listarNotificaciones(),
    ).resolves.toEqual({ notificaciones: [], origen: 'remoto' })

    const caido = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => UUID_ANA, cliente: caido }).listarNotificaciones(),
    ).resolves.toEqual({ notificaciones: [], origen: 'remoto' })
  })
})

describe('fuente remota de notificaciones · marcar leída', () => {
  it('actualiza leida=true solo en la fila propia indicada', async () => {
    const { cliente, registros } = clienteFalso()

    const resultado = await crearFuenteNotificacionesRemota({
      identidad: () => UUID_ANA,
      cliente,
    }).marcarLeida('n-remota-1', { usuarioId: UUID_ANA })

    expect(resultado).toEqual({ ok: true, id: 'n-remota-1' })
    const escritura = registros.find(
      (registro) => registro.tabla === 'notificaciones' && registro.accion === 'update',
    )
    expect(escritura?.payload).toEqual({ leida: true })
    expect(escritura?.filtros).toEqual([
      ['id', 'n-remota-1'],
      ['usuario_id', UUID_ANA],
    ])
  })

  it('sin sesión, con contexto ajeno o con id vacío no toca el cliente', async () => {
    const { cliente, from } = clienteFalso()

    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => null, cliente }).marcarLeida('n-1', {
        usuarioId: UUID_ANA,
      }),
    ).resolves.toEqual({ ok: false })

    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => UUID_ANA, cliente }).marcarLeida('n-1', {
        usuarioId: UUID_OTRO,
      }),
    ).resolves.toEqual({ ok: false })

    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => UUID_ANA, cliente }).marcarLeida('  ', {
        usuarioId: UUID_ANA,
      }),
    ).resolves.toEqual({ ok: false })

    expect(from).not.toHaveBeenCalled()
  })

  it('RLS 42501 o red caída dejan ok:false sin lanzar', async () => {
    const rls = clienteFalso({
      'notificaciones.update': {
        error: {
          message: 'new row violates row-level security policy for table "notificaciones"',
          code: '42501',
        },
      },
    })
    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => UUID_ANA, cliente: rls.cliente }).marcarLeida(
        'n-1',
        { usuarioId: UUID_ANA },
      ),
    ).resolves.toEqual({ ok: false })

    const caido = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => UUID_ANA, cliente: caido }).marcarLeida('n-1', {
        usuarioId: UUID_ANA,
      }),
    ).resolves.toEqual({ ok: false })
  })

  it('marcar todas actualiza solo mis pendientes (leida=false)', async () => {
    const { cliente, registros } = clienteFalso()

    const resultado = await crearFuenteNotificacionesRemota({
      identidad: () => UUID_ANA,
      cliente,
    }).marcarTodasLeidas({ usuarioId: UUID_ANA })

    expect(resultado).toEqual({ ok: true })
    const escritura = registros.find(
      (registro) => registro.tabla === 'notificaciones' && registro.accion === 'update',
    )
    expect(escritura?.payload).toEqual({ leida: true })
    expect(escritura?.filtros).toEqual([
      ['usuario_id', UUID_ANA],
      ['leida', false],
    ])
  })

  it('marcar todas sin sesión o con contexto ajeno no toca el cliente ni lanza', async () => {
    const { cliente, from } = clienteFalso()

    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => null, cliente }).marcarTodasLeidas({
        usuarioId: UUID_ANA,
      }),
    ).resolves.toEqual({ ok: false })
    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => UUID_ANA, cliente }).marcarTodasLeidas({
        usuarioId: UUID_OTRO,
      }),
    ).resolves.toEqual({ ok: false })
    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => UUID_ANA, cliente: null }).marcarTodasLeidas({
        usuarioId: UUID_ANA,
      }),
    ).resolves.toEqual({ ok: false })

    expect(from).not.toHaveBeenCalled()
  })

  it('marcar todas con error o red caída devuelve ok:false sin lanzar', async () => {
    const conError = clienteFalso({
      'notificaciones.update': { error: { message: 'boom' } },
    })
    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => UUID_ANA, cliente: conError.cliente }).marcarTodasLeidas({
        usuarioId: UUID_ANA,
      }),
    ).resolves.toEqual({ ok: false })

    const caido = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    await expect(
      crearFuenteNotificacionesRemota({ identidad: () => UUID_ANA, cliente: caido }).marcarTodasLeidas({
        usuarioId: UUID_ANA,
      }),
    ).resolves.toEqual({ ok: false })
  })
})

describe('fuente local y selector de notificaciones', () => {
  it('la local devuelve el inventario del store y no escribe en remoto', async () => {
    const inventario = [notificacion(), notificacion({ id: 'n02', read: true })]
    const fuente = crearFuenteNotificacionesLocal(() => inventario)

    await expect(fuente.listarNotificaciones()).resolves.toEqual({
      notificaciones: inventario,
      origen: 'local',
    })
    await expect(fuente.marcarLeida('n01', { usuarioId: UUID_ANA })).resolves.toEqual({
      ok: false,
    })
    await expect(fuente.marcarTodasLeidas({ usuarioId: UUID_ANA })).resolves.toEqual({
      ok: false,
    })
  })

  it('si el cargador local lanza, devuelve vacío sin lanzar', async () => {
    const fuente = crearFuenteNotificacionesLocal(() => {
      throw new Error('estado roto')
    })
    await expect(fuente.listarNotificaciones()).resolves.toEqual({
      notificaciones: [],
      origen: 'local',
    })
  })

  it('sin backend usa la local y no toca la remota', async () => {
    const remota: FuenteNotificaciones = {
      listarNotificaciones: vi.fn(async () => ({
        notificaciones: [notificacion({ id: 'remota' })],
        origen: 'remoto' as const,
      })),
      marcarLeida: vi.fn(async () => ({ ok: true })),
      marcarTodasLeidas: vi.fn(async () => ({ ok: true })),
    }
    const fuente = crearFuenteNotificaciones({
      local: () => [notificacion()],
      identidad: () => UUID_ANA,
      remota,
      disponible: false,
    })

    await expect(fuente.listarNotificaciones()).resolves.toEqual({
      notificaciones: [notificacion()],
      origen: 'local',
    })
    await expect(fuente.marcarLeida('n01', { usuarioId: UUID_ANA })).resolves.toEqual({
      ok: false,
    })
    await expect(fuente.marcarTodasLeidas({ usuarioId: UUID_ANA })).resolves.toEqual({
      ok: false,
    })
    expect(remota.listarNotificaciones).not.toHaveBeenCalled()
    expect(remota.marcarLeida).not.toHaveBeenCalled()
    expect(remota.marcarTodasLeidas).not.toHaveBeenCalled()
  })

  it('con sesión usa la remota si trae notificaciones', async () => {
    const remota = notificacion({ id: 'remota', kind: 'rank', text: 'Subiste de rango.' })
    const fuente = crearFuenteNotificaciones({
      local: () => [notificacion()],
      identidad: () => UUID_ANA,
      remota: {
        listarNotificaciones: async () => ({ notificaciones: [remota], origen: 'remoto' as const }),
        marcarLeida: async () => ({ ok: true }),
        marcarTodasLeidas: async () => ({ ok: true }),
      },
      disponible: true,
    })

    await expect(fuente.listarNotificaciones()).resolves.toEqual({
      notificaciones: [remota],
      origen: 'remoto',
    })
  })

  it('sin sesión no consulta la remota aunque haya backend', async () => {
    const listar = vi.fn(async () => ({
      notificaciones: [notificacion({ id: 'remota' })],
      origen: 'remoto' as const,
    }))
    const fuente = crearFuenteNotificaciones({
      local: () => [notificacion()],
      identidad: () => null,
      remota: {
        listarNotificaciones: listar,
        marcarLeida: async () => ({ ok: true }),
        marcarTodasLeidas: async () => ({ ok: true }),
      },
      disponible: true,
    })

    await expect(fuente.listarNotificaciones()).resolves.toEqual({
      notificaciones: [notificacion()],
      origen: 'local',
    })
    expect(listar).not.toHaveBeenCalled()
  })

  it('si la remota lanza o vuelve vacía, cae al inventario local', async () => {
    const local = [notificacion()]
    const lanza = crearFuenteNotificaciones({
      local: () => local,
      identidad: () => UUID_ANA,
      remota: {
        listarNotificaciones: async () => {
          throw new Error('Failed to fetch')
        },
        marcarLeida: async () => ({ ok: false }),
        marcarTodasLeidas: async () => ({ ok: false }),
      },
      disponible: true,
    })
    await expect(lanza.listarNotificaciones()).resolves.toEqual({
      notificaciones: local,
      origen: 'local',
    })

    const vacia = crearFuenteNotificaciones({
      local: () => local,
      identidad: () => UUID_ANA,
      remota: {
        listarNotificaciones: async () => ({ notificaciones: [], origen: 'remoto' }),
        marcarLeida: async () => ({ ok: false }),
        marcarTodasLeidas: async () => ({ ok: false }),
      },
      disponible: true,
    })
    await expect(vacia.listarNotificaciones()).resolves.toEqual({
      notificaciones: local,
      origen: 'local',
    })
  })

  it('marcar delega en la remota y si lanza devuelve ok:false sin lanzar', async () => {
    const marcarLeida = vi.fn(async () => ({ ok: true, id: 'remota-1' }))
    const marcarTodas = vi.fn(async () => ({ ok: true }))
    const fuente = crearFuenteNotificaciones({
      local: () => [],
      identidad: () => UUID_ANA,
      remota: {
        listarNotificaciones: async () => ({ notificaciones: [], origen: 'remoto' }),
        marcarLeida,
        marcarTodasLeidas: marcarTodas,
      },
      disponible: true,
    })

    await expect(fuente.marcarLeida('remota-1', { usuarioId: UUID_ANA })).resolves.toEqual({
      ok: true,
      id: 'remota-1',
    })
    expect(marcarLeida).toHaveBeenCalledWith('remota-1', { usuarioId: UUID_ANA })
    await expect(fuente.marcarTodasLeidas({ usuarioId: UUID_ANA })).resolves.toEqual({
      ok: true,
    })
    expect(marcarTodas).toHaveBeenCalledWith({ usuarioId: UUID_ANA })

    const lanza = crearFuenteNotificaciones({
      local: () => [],
      identidad: () => UUID_ANA,
      remota: {
        listarNotificaciones: async () => ({ notificaciones: [], origen: 'remoto' }),
        marcarLeida: async () => {
          throw new Error('Failed to fetch')
        },
        marcarTodasLeidas: async () => {
          throw new Error('Failed to fetch')
        },
      },
      disponible: true,
    })
    await expect(lanza.marcarLeida('n1', { usuarioId: UUID_ANA })).resolves.toEqual({
      ok: false,
    })
    await expect(lanza.marcarTodasLeidas({ usuarioId: UUID_ANA })).resolves.toEqual({
      ok: false,
    })
  })
})
