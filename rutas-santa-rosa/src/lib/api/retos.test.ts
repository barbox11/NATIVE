import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Challenge } from '@/types/social'
import type { FuenteRetos } from './types'
import {
  MAX_RETOS,
  RETO_COLUMNAS,
  crearFuenteRetos,
  crearFuenteRetosLocal,
  crearFuenteRetosRemota,
  mapearReclamacion,
  mapearReto,
  type RetoReclamadoRemoto,
  type RetoRemoto,
} from './retos'

const UUID_ANA = '11111111-1111-4111-8111-111111111111'
const UUID_OTRO = '22222222-2222-4222-8222-222222222222'
const PERFIL = { apodo: 'ana', nombre: 'Ana Exploradora' }

function fila(overrides: Partial<RetoRemoto> = {}): RetoRemoto {
  return {
    id: 'ch1',
    titulo: 'Tres salidas, tres veredas',
    descripcion: 'Registra tres salidas en veredas distintas este mes.',
    meta: 3,
    unidad: 'salidas',
    puntos_recompensa: 50,
    etiqueta_recompensa: '+50 huellas y sello de temporada',
    termina_en: '2026-12-31T23:59:59.000Z',
    creado_en: '2026-12-01T00:00:00.000Z',
    ...overrides,
  }
}

function reclamacionFila(
  overrides: Partial<RetoReclamadoRemoto> = {},
): RetoReclamadoRemoto {
  return {
    reto_id: 'ch1',
    usuario_id: UUID_ANA,
    reclamado_en: '2026-12-20T10:00:00.000Z',
    ...overrides,
  }
}

function reto(overrides: Partial<Challenge> = {}): Challenge {
  return {
    id: 'ch1',
    title: 'Tres salidas, tres veredas',
    description: 'Registra tres salidas.',
    target: 3,
    current: 1,
    unit: 'salidas',
    rewardPoints: 50,
    rewardLabel: '+50 huellas',
    endsAt: '2026-12-31T23:59:59.000Z',
    claimed: false,
    ...overrides,
  }
}

interface RespuestaFalsa {
  data?: unknown
  error?: { message: string; code?: string } | null
}

type ClaveRespuesta =
  | 'retos.select'
  | 'retos_reclamados.select'
  | 'retos_reclamados.insert'
  | 'perfiles.upsert'
  | 'perfiles.select'

interface Registro {
  tabla: string
  accion: 'insert' | 'upsert' | 'select'
  columnas?: string
  payload?: unknown
  opciones?: unknown
  filtros: Array<[string, unknown]>
  orden?: unknown[]
  limite?: number
}

/** Cliente Supabase mínimo para retos: registra la cadena PostgREST. */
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
          registro.orden = args
          return builder
        }),
        limit: vi.fn(async (n: number) => {
          registro.limite = n
          return responder(tabla, registro.accion)
        }),
        maybeSingle: vi.fn(async () => responder(tabla, registro.accion)),
        then: (
          resolver: (valor: unknown) => unknown,
          rechazar?: (error: unknown) => unknown,
        ) => Promise.resolve(responder(tabla, registro.accion)).then(resolver, rechazar),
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
      select: vi.fn((columnas: string) => {
        const registro = registrar('select')
        registro.columnas = columnas
        return filtro(registro)
      }),
    }
  })

  return { cliente: { from } as unknown as SupabaseClient, registros, from }
}

describe('mapeo de reto remoto → dominio', () => {
  it('traduce las columnas en español y deja progreso y reclamo en cero', () => {
    const mapeado = mapearReto(fila())

    expect(mapeado).toEqual({
      id: 'ch1',
      title: 'Tres salidas, tres veredas',
      description: 'Registra tres salidas en veredas distintas este mes.',
      target: 3,
      current: 0,
      unit: 'salidas',
      rewardPoints: 50,
      rewardLabel: '+50 huellas y sello de temporada',
      endsAt: '2026-12-31T23:59:59.000Z',
      claimed: false,
    })
  })

  it('acepta numeric como string, descripción nula y reto sin fecha de cierre', () => {
    const mapeado = mapearReto(
      fila({
        meta: '100',
        unidad: 'km',
        puntos_recompensa: '25',
        descripcion: null,
        etiqueta_recompensa: null,
        termina_en: null,
      }),
    )

    expect(mapeado).toMatchObject({
      target: 100,
      unit: 'km',
      rewardPoints: 25,
      description: '',
      rewardLabel: '',
      endsAt: '',
    })
  })

  it('descarta filas con id, título, unidad, meta o fecha inválidos', () => {
    expect(mapearReto(fila({ id: '  ' }))).toBeNull()
    expect(mapearReto(fila({ titulo: 'ab' }))).toBeNull()
    expect(mapearReto(fila({ unidad: 'pasos' }))).toBeNull()
    expect(mapearReto(fila({ meta: 0 }))).toBeNull()
    expect(mapearReto(fila({ meta: 'no-numero' }))).toBeNull()
    expect(mapearReto(fila({ termina_en: 'fecha rota' }))).toBeNull()
    expect(mapearReto(null as unknown as RetoRemoto)).toBeNull()
  })

  it('mapea reclamaciones y descarta las inválidas', () => {
    expect(mapearReclamacion(reclamacionFila())).toEqual({
      retoId: 'ch1',
      reclamadoEn: '2026-12-20T10:00:00.000Z',
    })
    expect(mapearReclamacion(reclamacionFila({ reclamado_en: 'roto' }))).toEqual({
      retoId: 'ch1',
      reclamadoEn: null,
    })
    expect(mapearReclamacion(reclamacionFila({ reto_id: '' }))).toBeNull()
    expect(mapearReclamacion(null as unknown as RetoReclamadoRemoto)).toBeNull()
  })
})

describe('fuente remota de retos', () => {
  it('lee el catálogo público con las columnas exactas y filtro defensivo', async () => {
    const { cliente, registros } = clienteFalso({
      'retos.select': {
        data: [
          fila(),
          fila({ id: 'malo', unidad: 'pasos' }),
          fila({ id: 'ch2', titulo: 'Cien kilómetros', unidad: 'km', meta: 100 }),
        ],
      },
    })

    const resultado = await crearFuenteRetosRemota({ identidad: () => UUID_ANA, cliente }).listarRetos()

    expect(resultado.origen).toBe('remoto')
    expect(resultado.retos.map((item) => item.id)).toEqual(['ch1', 'ch2'])

    const lectura = registros.find(
      (registro) => registro.tabla === 'retos' && registro.accion === 'select',
    )
    expect(lectura?.columnas).toBe(RETO_COLUMNAS)
    expect(lectura?.orden).toEqual(['creado_en', { ascending: true }])
    expect(lectura?.limite).toBe(MAX_RETOS)
  })

  it('un error de PostgREST o caída de red devuelve catálogo vacío sin lanzar', async () => {
    const conError = clienteFalso({
      'retos.select': { error: { message: 'permission denied', code: '42501' } },
    })
    await expect(
      crearFuenteRetosRemota({ identidad: () => null, cliente: conError.cliente }).listarRetos(),
    ).resolves.toEqual({ retos: [], origen: 'remoto' })

    const caido = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    await expect(
      crearFuenteRetosRemota({ identidad: () => null, cliente: caido }).listarRetos(),
    ).resolves.toEqual({ retos: [], origen: 'remoto' })
  })

  it('sin cliente configurado devuelve vacío sin tocar la red', async () => {
    await expect(
      crearFuenteRetosRemota({ identidad: () => UUID_ANA, cliente: null }).listarRetos(),
    ).resolves.toEqual({ retos: [], origen: 'remoto' })
  })

  it('lista solo mis reclamaciones, filtrando por usuario_id', async () => {
    const { cliente, registros } = clienteFalso({
      'retos_reclamados.select': { data: [reclamacionFila(), reclamacionFila({ reto_id: '' })] },
    })

    const resultado = await crearFuenteRetosRemota({
      identidad: () => UUID_ANA,
      cliente,
    }).listarReclamados()

    expect(resultado).toEqual([
      { retoId: 'ch1', reclamadoEn: '2026-12-20T10:00:00.000Z' },
    ])
    const lectura = registros.find(
      (registro) => registro.tabla === 'retos_reclamados' && registro.accion === 'select',
    )
    expect(lectura?.columnas).toBe('reto_id, reclamado_en')
    expect(lectura?.filtros).toEqual([['usuario_id', UUID_ANA]])
  })

  it('sin sesión no consulta reclamaciones ni lanza', async () => {
    const { cliente, from } = clienteFalso()
    await expect(
      crearFuenteRetosRemota({ identidad: () => null, cliente }).listarReclamados(),
    ).resolves.toEqual([])
    expect(from).not.toHaveBeenCalled()
  })

  it('error o red caída en reclamaciones devuelve vacío sin lanzar', async () => {
    const conError = clienteFalso({
      'retos_reclamados.select': { error: { message: 'boom' } },
    })
    await expect(
      crearFuenteRetosRemota({ identidad: () => UUID_ANA, cliente: conError.cliente }).listarReclamados(),
    ).resolves.toEqual([])

    const caido = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    await expect(
      crearFuenteRetosRemota({ identidad: () => UUID_ANA, cliente: caido }).listarReclamados(),
    ).resolves.toEqual([])
  })
})

describe('reclamar reto (escritura remota)', () => {
  it('sin sesión o con contexto de otra persona no toca el cliente', async () => {
    const { cliente, from } = clienteFalso()
    const fuente = crearFuenteRetosRemota({
      identidad: () => null,
      perfil: () => PERFIL,
      cliente,
    })
    await expect(
      fuente.reclamarReto('ch1', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
    expect(from).not.toHaveBeenCalled()

    const conSesion = crearFuenteRetosRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    })
    await expect(
      conSesion.reclamarReto('ch1', { usuarioId: UUID_OTRO }),
    ).resolves.toEqual({ ok: false })
    expect(from).not.toHaveBeenCalled()
  })

  it('asegura el perfil e inserta reto_id + usuario_id (auth.uid)', async () => {
    const { cliente, registros } = clienteFalso()
    const fuente = crearFuenteRetosRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    })

    const resultado = await fuente.reclamarReto('ch1', { usuarioId: UUID_ANA })

    expect(resultado).toEqual({ ok: true })
    const perfil = registros.find(
      (registro) => registro.tabla === 'perfiles' && registro.accion === 'upsert',
    )
    expect(perfil?.payload).toEqual({ id: UUID_ANA, ...PERFIL })
    const insert = registros.find(
      (registro) => registro.tabla === 'retos_reclamados' && registro.accion === 'insert',
    )
    expect(insert?.payload).toEqual({ reto_id: 'ch1', usuario_id: UUID_ANA })
  })

  it('RLS 42501, red caída o error deja ok:false sin lanzar', async () => {
    const rls = clienteFalso({
      'retos_reclamados.insert': {
        error: {
          message: 'new row violates row-level security policy for table "retos_reclamados"',
          code: '42501',
        },
      },
    })
    await expect(
      crearFuenteRetosRemota({
        identidad: () => UUID_ANA,
        perfil: () => PERFIL,
        cliente: rls.cliente,
      }).reclamarReto('ch1', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })

    const caido = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    await expect(
      crearFuenteRetosRemota({
        identidad: () => UUID_ANA,
        perfil: () => PERFIL,
        cliente: caido,
      }).reclamarReto('ch1', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
  })

  it('reclamar dos veces (PK duplicada 23505) es idempotente: ok:true', async () => {
    const duplicado = clienteFalso({
      'retos_reclamados.insert': {
        error: { message: 'duplicate key value violates unique constraint', code: '23505' },
      },
    })
    await expect(
      crearFuenteRetosRemota({
        identidad: () => UUID_ANA,
        perfil: () => PERFIL,
        cliente: duplicado.cliente,
      }).reclamarReto('ch1', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: true })
  })

  it('si el upsert del perfil falla pero el perfil existe, el reclamo sigue', async () => {
    const { cliente, registros } = clienteFalso({
      'perfiles.upsert': {
        error: { message: 'duplicate key value violates unique constraint "perfiles_apodo_key"' },
      },
      'perfiles.select': { data: { id: UUID_ANA } },
    })
    const resultado = await crearFuenteRetosRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    }).reclamarReto('ch1', { usuarioId: UUID_ANA })

    expect(resultado).toEqual({ ok: true })
    expect(
      registros.some(
        (registro) => registro.tabla === 'retos_reclamados' && registro.accion === 'insert',
      ),
    ).toBe(true)
  })
})

describe('fuente local y selector de retos', () => {
  it('la local devuelve el inventario del store y sus reclamaciones', async () => {
    const inventario = [reto(), reto({ id: 'ch2', claimed: true })]
    const fuente = crearFuenteRetosLocal(() => inventario)

    await expect(fuente.listarRetos()).resolves.toEqual({
      retos: inventario,
      origen: 'local',
    })
    await expect(fuente.listarReclamados()).resolves.toEqual([
      { retoId: 'ch2', reclamadoEn: null },
    ])
    await expect(fuente.reclamarReto('ch1', { usuarioId: UUID_ANA })).resolves.toEqual({
      ok: false,
    })
  })

  it('si el cargador local lanza, devuelve vacío sin lanzar', async () => {
    const fuente = crearFuenteRetosLocal(() => {
      throw new Error('estado roto')
    })
    await expect(fuente.listarRetos()).resolves.toEqual({ retos: [], origen: 'local' })
    await expect(fuente.listarReclamados()).resolves.toEqual([])
  })

  it('sin backend usa la local y no toca la remota', async () => {
    const remota: FuenteRetos = {
      listarRetos: vi.fn(async () => ({ retos: [reto({ id: 'remoto' })], origen: 'remoto' })),
      listarReclamados: vi.fn(async () => []),
      reclamarReto: vi.fn(async () => ({ ok: true })),
    }
    const fuente = crearFuenteRetos({
      local: () => [reto()],
      identidad: () => UUID_ANA,
      remota,
      disponible: false,
    })

    const catalogo = await fuente.listarRetos()
    expect(catalogo).toEqual({ retos: [reto()], origen: 'local' })
    expect(remota.listarRetos).not.toHaveBeenCalled()
    await expect(fuente.reclamarReto('ch1', { usuarioId: UUID_ANA })).resolves.toEqual({
      ok: false,
    })
    expect(remota.reclamarReto).not.toHaveBeenCalled()
  })

  it('con backend usa el catálogo remoto si trae retos', async () => {
    const remoto = reto({ id: 'remoto', title: 'Reto remoto' })
    const fuente = crearFuenteRetos({
      local: () => [reto()],
      identidad: () => UUID_ANA,
      remota: {
        listarRetos: async () => ({ retos: [remoto], origen: 'remoto' }),
        listarReclamados: async () => [],
        reclamarReto: async () => ({ ok: true }),
      },
      disponible: true,
    })

    await expect(fuente.listarRetos()).resolves.toEqual({
      retos: [remoto],
      origen: 'remoto',
    })
  })

  it('si la remota lanza o vuelve vacía, cae al inventario local', async () => {
    const local = [reto()]
    const lanza = crearFuenteRetos({
      local: () => local,
      remota: {
        listarRetos: async () => {
          throw new Error('Failed to fetch')
        },
        listarReclamados: async () => [],
        reclamarReto: async () => ({ ok: false }),
      },
      disponible: true,
    })
    await expect(lanza.listarRetos()).resolves.toEqual({ retos: local, origen: 'local' })

    const vacia = crearFuenteRetos({
      local: () => local,
      remota: {
        listarRetos: async () => ({ retos: [], origen: 'remoto' }),
        listarReclamados: async () => [],
        reclamarReto: async () => ({ ok: false }),
      },
      disponible: true,
    })
    await expect(vacia.listarRetos()).resolves.toEqual({ retos: local, origen: 'local' })
  })

  it('reclamados: sin sesión no consulta la remota; si lanza cae a local', async () => {
    const local = [reto({ claimed: true })]
    const listarReclamados = vi.fn(async () => {
      throw new Error('Failed to fetch')
    })
    const fuente = crearFuenteRetos({
      local: () => local,
      identidad: () => null,
      remota: {
        listarRetos: async () => ({ retos: [], origen: 'remoto' }),
        listarReclamados,
        reclamarReto: async () => ({ ok: false }),
      },
      disponible: true,
    })

    await expect(fuente.listarReclamados()).resolves.toEqual([
      { retoId: 'ch1', reclamadoEn: null },
    ])
    expect(listarReclamados).not.toHaveBeenCalled()

    const conSesion = crearFuenteRetos({
      local: () => local,
      identidad: () => UUID_ANA,
      remota: {
        listarRetos: async () => ({ retos: [], origen: 'remoto' }),
        listarReclamados,
        reclamarReto: async () => ({ ok: false }),
      },
      disponible: true,
    })
    await expect(conSesion.listarReclamados()).resolves.toEqual([
      { retoId: 'ch1', reclamadoEn: null },
    ])
    expect(listarReclamados).toHaveBeenCalledTimes(1)
  })

  it('reclamados: si la remota vuelve vacía sin lanzar (red caída), cae a local', async () => {
    /* La remota real nunca lanza: sin red devuelve []. El selector debe
       tratar ese vacío como fallo y servir las reclamaciones locales
       (paso 3e), igual que el catálogo, el feed y las notificaciones. */
    const local = [reto({ claimed: true })]
    const fuente = crearFuenteRetos({
      local: () => local,
      identidad: () => UUID_ANA,
      remota: {
        listarRetos: async () => ({ retos: [], origen: 'remoto' }),
        listarReclamados: async () => [],
        reclamarReto: async () => ({ ok: false }),
      },
      disponible: true,
    })

    await expect(fuente.listarReclamados()).resolves.toEqual([
      { retoId: 'ch1', reclamadoEn: null },
    ])
  })

  it('reclamar delega en la remota y si lanza devuelve ok:false', async () => {
    const reclamarRemoto = vi.fn(async () => ({ ok: true }))
    const fuente = crearFuenteRetos({
      local: () => [reto()],
      identidad: () => UUID_ANA,
      remota: {
        listarRetos: async () => ({ retos: [], origen: 'remoto' }),
        listarReclamados: async () => [],
        reclamarReto: reclamarRemoto,
      },
      disponible: true,
    })
    await expect(fuente.reclamarReto('ch1', { usuarioId: UUID_ANA })).resolves.toEqual({
      ok: true,
    })
    expect(reclamarRemoto).toHaveBeenCalledWith('ch1', { usuarioId: UUID_ANA })

    const lanza = crearFuenteRetos({
      local: () => [reto()],
      identidad: () => UUID_ANA,
      remota: {
        listarRetos: async () => ({ retos: [], origen: 'remoto' }),
        listarReclamados: async () => [],
        reclamarReto: async () => {
          throw new Error('Failed to fetch')
        },
      },
      disponible: true,
    })
    await expect(lanza.reclamarReto('ch1', { usuarioId: UUID_ANA })).resolves.toEqual({
      ok: false,
    })
  })
})

describe('bug B retos: vacio real vs fallo red', () => {
  it('remoto [] con sesión real y vacioEsReal NO reinyecta catalogo demo', async () => {
    const local = [reto({ id: 'ch-local', title: 'Reto local' })]
    const fuente = crearFuenteRetos({
      local: () => local,
      identidad: () => UUID_ANA,
      remota: {
        listarRetos: async () => ({ retos: [], origen: 'remoto', vacioEsReal: true }),
        listarReclamados: async () => [],
        reclamarReto: async () => ({ ok: false }),
      },
      disponible: true,
    })

    await expect(fuente.listarRetos()).resolves.toEqual({ retos: [], origen: 'remoto', vacioEsReal: true })
  })

  it('fallo de red en catálogo (sin vacioEsReal) cae al local', async () => {
    const local = [reto({ id: 'ch-local', title: 'Reto local' })]
    const fuente = crearFuenteRetos({
      local: () => local,
      identidad: () => UUID_ANA,
      remota: {
        listarRetos: async () => ({ retos: [], origen: 'remoto' }),
        listarReclamados: async () => [],
        reclamarReto: async () => ({ ok: false }),
      },
      disponible: true,
    })

    await expect(fuente.listarRetos()).resolves.toEqual({ retos: local, origen: 'local' })
  })

  it('reclamaciones remotas vacías reales no reinyectan reclamaciones locales', async () => {
    const local = [reto({ id: 'ch1', title: 'Reto local', claimed: true })]
    const fuente = crearFuenteRetos({
      local: () => local,
      identidad: () => UUID_ANA,
      remota: {
        listarRetos: async () => ({ retos: local, origen: 'remoto' }),
        listarReclamados: async () => [],
        listarReclamadosDetalle: async () => ({ reclamados: [], origen: 'remoto', vacioEsReal: true }),
        reclamarReto: async () => ({ ok: false }),
      },
      disponible: true,
    })

    await expect(fuente.listarReclamados()).resolves.toEqual([])
  })
})
