import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ModerationLogEntry, ModerationReport } from '@/types/social'
import type { FuenteModeracion } from './types'
import {
  DENUNCIA_COLUMNAS,
  MAX_DENUNCIAS,
  MAX_REGISTRO_MODERACION,
  REGISTRO_MODERACION_COLUMNAS,
  aDenunciaRemota,
  crearFuenteModeracion,
  crearFuenteModeracionLocal,
  crearFuenteModeracionRemota,
  mapearDenuncia,
  mapearRegistroModeracion,
  type DenunciaRemota,
  type RegistroModeracionRemoto,
} from './moderacion'

const UUID_ANA = '11111111-1111-4111-8111-111111111111'
const UUID_OTRO = '22222222-2222-4222-8222-222222222222'
const PERFIL = { apodo: 'ana', nombre: 'Ana Exploradora' }

function fila(overrides: Partial<DenunciaRemota> = {}): DenunciaRemota {
  return {
    id: 'd-remota-1',
    tipo_destino: 'entrada',
    destino_id: 'p02',
    destino_etiqueta: 'Cruce peligroso',
    denunciante_id: UUID_ANA,
    motivo: 'Contenido ofensivo',
    estado: 'pendiente',
    creado_en: '2026-12-20T10:00:00.000Z',
    resuelto_en: null,
    resuelto_por: null,
    ...overrides,
  }
}

function denuncia(overrides: Partial<ModerationReport> = {}): ModerationReport {
  return {
    id: 'd-remota-1',
    kind: 'post',
    targetId: 'p02',
    targetLabel: 'Cruce peligroso',
    reason: 'Contenido ofensivo',
    reporterId: UUID_ANA,
    createdAt: '2026-12-20T10:00:00.000Z',
    status: 'pendiente',
    ...overrides,
  }
}

function registroFila(
  overrides: Partial<RegistroModeracionRemoto> = {},
): RegistroModeracionRemoto {
  return {
    id: 7,
    actor_id: UUID_ANA,
    accion: 'ocultar',
    destino_etiqueta: 'Cruce peligroso',
    motivo: 'Contenido ofensivo',
    fecha: '2026-12-20T11:00:00.000Z',
    ...overrides,
  }
}

function entradaLog(overrides: Partial<ModerationLogEntry> = {}): ModerationLogEntry {
  return {
    at: '2026-12-20T11:00:00.000Z',
    actorId: UUID_ANA,
    action: 'ocultar',
    targetLabel: 'Cruce peligroso',
    reason: 'Contenido ofensivo',
    ...overrides,
  }
}

interface RespuestaFalsa {
  data?: unknown
  error?: { message: string; code?: string } | null
}

type ClaveRespuesta =
  | 'denuncias.select'
  | 'denuncias.insert'
  | 'denuncias.update'
  | 'entradas.update'
  | 'registro_moderacion.select'
  | 'perfiles.upsert'
  | 'perfiles.select'

type Accion = 'select' | 'insert' | 'update' | 'upsert'

interface Registro {
  tabla: string
  accion: Accion
  columnas?: string
  selects?: string[]
  payload?: unknown
  opciones?: unknown
  filtros: Array<[string, unknown]>
  orden: unknown[]
  limite?: number
}

/** Cliente Supabase mínimo para moderación: registra la cadena PostgREST. */
function clienteFalso(respuestas: Partial<Record<ClaveRespuesta, RespuestaFalsa>> = {}) {
  const registros: Registro[] = []

  const responder = (tabla: string, accion: Accion) => {
    const respuesta = respuestas[`${tabla}.${accion}` as ClaveRespuesta] ?? {}
    return { data: respuesta.data ?? null, error: respuesta.error ?? null }
  }

  const from = vi.fn((tabla: string) => {
    const registrar = (accion: Accion): Registro => {
      const registro: Registro = { tabla, accion, filtros: [], orden: [] }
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
          registro.orden.push(args)
          return builder
        }),
        limit: vi.fn(async (n: number) => {
          registro.limite = n
          return responder(tabla, registro.accion)
        }),
        select: vi.fn((columnas: string) => {
          ;(registro.selects ??= []).push(columnas)
          return builder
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
      select: vi.fn((columnas: string) => {
        const registro = registrar('select')
        registro.columnas = columnas
        return filtro(registro)
      }),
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
      update: vi.fn((payload: unknown) => {
        const registro = registrar('update')
        registro.payload = payload
        return filtro(registro)
      }),
    }
  })

  return { cliente: { from } as unknown as SupabaseClient, registros, from }
}

describe('mapeo de denuncia remota → dominio', () => {
  it('traduce las columnas en español a ModerationReport', () => {
    expect(mapearDenuncia(fila())).toEqual(denuncia())
  })

  it('mapea los dos tipos de destino del CHECK de 0002:118', () => {
    expect(mapearDenuncia(fila({ tipo_destino: 'entrada' }))?.kind).toBe('post')
    expect(
      mapearDenuncia(fila({ tipo_destino: 'usuario', destino_id: 'u-9' }))?.kind,
    ).toBe('user')
  })

  it('mapea los tres estados del CHECK de 0002:122', () => {
    for (const estado of ['pendiente', 'oculto', 'descartado'] as const) {
      expect(mapearDenuncia(fila({ estado }))?.status).toBe(estado)
    }
  })

  it('usa destino_id si falta la etiqueta y cadena vacía si falta denunciante', () => {
    const sinEtiqueta = mapearDenuncia(
      fila({ destino_etiqueta: null, denunciante_id: null }),
    )
    expect(sinEtiqueta).toMatchObject({
      targetLabel: 'p02',
      reporterId: '',
    })

    expect(mapearDenuncia(fila({ destino_etiqueta: '   ' }))?.targetLabel).toBe('p02')
  })

  it('limpia espacios y recorta el motivo a 120', () => {
    const mapeada = mapearDenuncia(
      fila({
        id: '  d-remota-1  ',
        motivo: `  ${'x'.repeat(200)}  `,
        destino_etiqueta: '  Cruce peligroso  ',
      }),
    )
    expect(mapeada?.id).toBe('d-remota-1')
    expect(mapeada?.reason).toHaveLength(120)
    expect(mapeada?.targetLabel).toBe('Cruce peligroso')
  })

  it('descarta filas con id, destino, estado, motivo o fecha inválidos', () => {
    expect(mapearDenuncia(fila({ id: '  ' }))).toBeNull()
    expect(mapearDenuncia(fila({ tipo_destino: 'comentario' }))).toBeNull()
    expect(mapearDenuncia(fila({ destino_id: '  ' }))).toBeNull()
    expect(mapearDenuncia(fila({ estado: 'resuelta' }))).toBeNull()
    expect(mapearDenuncia(fila({ motivo: '' }))).toBeNull()
    expect(mapearDenuncia(fila({ motivo: '  ' }))).toBeNull()
    expect(mapearDenuncia(fila({ motivo: 'ab' }))).toBeNull()
    expect(mapearDenuncia(fila({ creado_en: 'fecha rota' }))).toBeNull()
    expect(mapearDenuncia(fila({ creado_en: null }))).toBeNull()
    expect(mapearDenuncia(null as unknown as DenunciaRemota)).toBeNull()
  })
})

describe('mapeo de registro de moderación remoto → dominio', () => {
  it('traduce las columnas en español a ModerationLogEntry', () => {
    expect(mapearRegistroModeracion(registroFila())).toEqual(entradaLog())
  })

  it('mapea las cuatro acciones del CHECK de 0002:138', () => {
    for (const accion of ['reportar', 'ocultar', 'descartar', 'restaurar'] as const) {
      expect(mapearRegistroModeracion(registroFila({ accion }))?.action).toBe(accion)
    }
  })

  it('omite reason vacío o nulo y normaliza columnas nullables', () => {
    for (const motivo of [null, '', '   ']) {
      const mapeada = mapearRegistroModeracion(
        registroFila({ motivo, actor_id: null, destino_etiqueta: null }),
      )
      expect(mapeada).toEqual({
        at: '2026-12-20T11:00:00.000Z',
        actorId: '',
        action: 'ocultar',
        targetLabel: '',
      })
      expect('reason' in (mapeada as ModerationLogEntry)).toBe(false)
    }
  })

  it('limpia espacios de etiqueta y motivo', () => {
    expect(
      mapearRegistroModeracion(
        registroFila({ destino_etiqueta: '  Cruce  ', motivo: '  Spam  ' }),
      ),
    ).toMatchObject({ targetLabel: 'Cruce', reason: 'Spam' })
  })

  it('descarta filas con acción o fecha inválidas', () => {
    expect(mapearRegistroModeracion(registroFila({ accion: 'bloquear' }))).toBeNull()
    expect(mapearRegistroModeracion(registroFila({ accion: '' }))).toBeNull()
    expect(mapearRegistroModeracion(registroFila({ fecha: 'roto' }))).toBeNull()
    expect(mapearRegistroModeracion(registroFila({ fecha: null }))).toBeNull()
    expect(mapearRegistroModeracion(null as unknown as RegistroModeracionRemoto)).toBeNull()
  })
})

describe('mapeo de denuncia de dominio → fila remota', () => {
  it('construye la fila con denunciante_id recibido y estado pendiente', () => {
    expect(aDenunciaRemota(denuncia({ id: 'm-local-1' }), UUID_ANA)).toEqual({
      id: 'm-local-1',
      tipo_destino: 'entrada',
      destino_id: 'p02',
      destino_etiqueta: 'Cruce peligroso',
      denunciante_id: UUID_ANA,
      motivo: 'Contenido ofensivo',
      estado: 'pendiente',
    })
    expect(
      aDenunciaRemota(denuncia({ kind: 'user', targetId: 'u-9', targetLabel: '' }), UUID_ANA),
    ).toMatchObject({
      tipo_destino: 'usuario',
      destino_etiqueta: null,
    })
  })

  it('devuelve null si faltan datos válidos o la identidad', () => {
    expect(aDenunciaRemota(denuncia({ id: '  ' }), UUID_ANA)).toBeNull()
    expect(aDenunciaRemota(denuncia({ targetId: '' }), UUID_ANA)).toBeNull()
    expect(aDenunciaRemota(denuncia({ reason: 'ab' }), UUID_ANA)).toBeNull()
    expect(aDenunciaRemota(denuncia(), '')).toBeNull()
    expect(
      aDenunciaRemota(
        denuncia({ kind: 'otro' as unknown as ModerationReport['kind'] }),
        UUID_ANA,
      ),
    ).toBeNull()
    expect(aDenunciaRemota(null as unknown as ModerationReport, UUID_ANA)).toBeNull()
  })
})

describe('fuente remota de moderación → listar denuncias', () => {
  it('lee con las columnas exactas, orden y tope, sin filtro de denunciante', async () => {
    const { cliente, registros } = clienteFalso({
      'denuncias.select': {
        data: [
          fila(),
          fila({ id: 'mala', estado: 'resuelta' }),
          fila({ id: 'd-remota-2', estado: 'oculto', tipo_destino: 'usuario' }),
        ],
      },
    })

    const resultado = await crearFuenteModeracionRemota({
      identidad: () => UUID_ANA,
      cliente,
    }).listarDenuncias()

    expect(resultado.origen).toBe('remoto')
    expect(resultado.denuncias.map((item) => item.id)).toEqual([
      'd-remota-1',
      'd-remota-2',
    ])
    expect(resultado.denuncias[1]).toMatchObject({ kind: 'user', status: 'oculto' })

    const lectura = registros.find(
      (registro) => registro.tabla === 'denuncias' && registro.accion === 'select',
    )
    expect(lectura?.columnas).toBe(DENUNCIA_COLUMNAS)
    expect(lectura?.filtros).toEqual([])
    expect(lectura?.orden).toEqual([['creado_en', { ascending: false }]])
    expect(lectura?.limite).toBe(MAX_DENUNCIAS)
  })

  it('sin sesión no consulta nada y devuelve vacío sin lanzar', async () => {
    const { cliente, from } = clienteFalso()
    await expect(
      crearFuenteModeracionRemota({ identidad: () => null, cliente }).listarDenuncias(),
    ).resolves.toEqual({ denuncias: [], origen: 'remoto' })
    expect(from).not.toHaveBeenCalled()
  })

  it('sin cliente devuelve vacío sin tocar la red', async () => {
    await expect(
      crearFuenteModeracionRemota({ identidad: () => UUID_ANA, cliente: null }).listarDenuncias(),
    ).resolves.toEqual({ denuncias: [], origen: 'remoto' })
  })

  it('RLS 42501 o red caída devuelven vacío sin lanzar', async () => {
    const conError = clienteFalso({
      'denuncias.select': { error: { message: 'permission denied', code: '42501' } },
    })
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        cliente: conError.cliente,
      }).listarDenuncias(),
    ).resolves.toEqual({ denuncias: [], origen: 'remoto' })

    const caido = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    await expect(
      crearFuenteModeracionRemota({ identidad: () => UUID_ANA, cliente: caido }).listarDenuncias(),
    ).resolves.toEqual({ denuncias: [], origen: 'remoto' })
  })
})

describe('fuente remota de moderación → listar registro', () => {
  it('lee con las columnas exactas, más reciente primero y tope', async () => {
    const { cliente, registros } = clienteFalso({
      'registro_moderacion.select': {
        data: [
          registroFila(),
          registroFila({ id: 8, accion: 'inventada' }),
          registroFila({ id: 9, accion: 'reportar', fecha: '2026-12-21T09:00:00.000Z' }),
        ],
      },
    })

    const resultado = await crearFuenteModeracionRemota({
      identidad: () => UUID_ANA,
      cliente,
    }).listarRegistroModeracion()

    expect(resultado.origen).toBe('remoto')
    expect(resultado.registro).toHaveLength(2)
    expect(resultado.registro[1]).toMatchObject({ action: 'reportar' })

    const lectura = registros.find(
      (registro) => registro.tabla === 'registro_moderacion' && registro.accion === 'select',
    )
    expect(lectura?.columnas).toBe(REGISTRO_MODERACION_COLUMNAS)
    expect(lectura?.orden).toEqual([
      ['fecha', { ascending: false }],
      ['id', { ascending: false }],
    ])
    expect(lectura?.limite).toBe(MAX_REGISTRO_MODERACION)
  })

  it('sin sesión no consulta; error o red caída devuelven vacío sin lanzar', async () => {
    const { cliente, from } = clienteFalso()
    await expect(
      crearFuenteModeracionRemota({ identidad: () => null, cliente }).listarRegistroModeracion(),
    ).resolves.toEqual({ registro: [], origen: 'remoto' })
    expect(from).not.toHaveBeenCalled()

    const conError = clienteFalso({
      'registro_moderacion.select': {
        error: { message: 'permission denied', code: '42501' },
      },
    })
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        cliente: conError.cliente,
      }).listarRegistroModeracion(),
    ).resolves.toEqual({ registro: [], origen: 'remoto' })

    const caido = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        cliente: caido,
      }).listarRegistroModeracion(),
    ).resolves.toEqual({ registro: [], origen: 'remoto' })
  })
})

describe('crear denuncia (escritura remota)', () => {
  it('sin sesión, con contexto ajeno o con datos inválidos no toca el cliente', async () => {
    const { cliente, from } = clienteFalso()

    await expect(
      crearFuenteModeracionRemota({
        identidad: () => null,
        perfil: () => PERFIL,
        cliente,
      }).crearDenuncia(denuncia(), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })

    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        perfil: () => PERFIL,
        cliente,
      }).crearDenuncia(denuncia(), { usuarioId: UUID_OTRO }),
    ).resolves.toEqual({ ok: false })

    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        perfil: () => PERFIL,
        cliente,
      }).crearDenuncia(denuncia({ id: '' }), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
    expect(from).not.toHaveBeenCalled()
  })

  it('asegura el perfil e inserta con denunciante_id = auth.uid()', async () => {
    const { cliente, registros } = clienteFalso()
    const fuente = crearFuenteModeracionRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    })

    const resultado = await fuente.crearDenuncia(denuncia({ id: 'm-local-1' }), {
      usuarioId: UUID_ANA,
    })

    expect(resultado).toEqual({ ok: true, id: 'm-local-1' })
    const perfil = registros.find(
      (registro) => registro.tabla === 'perfiles' && registro.accion === 'upsert',
    )
    expect(perfil?.payload).toEqual({ id: UUID_ANA, ...PERFIL })
    expect(perfil?.opciones).toEqual({ onConflict: 'id', ignoreDuplicates: true })

    const insert = registros.find(
      (registro) => registro.tabla === 'denuncias' && registro.accion === 'insert',
    )
    expect(insert?.payload).toEqual({
      id: 'm-local-1',
      tipo_destino: 'entrada',
      destino_id: 'p02',
      destino_etiqueta: 'Cruce peligroso',
      denunciante_id: UUID_ANA,
      motivo: 'Contenido ofensivo',
      estado: 'pendiente',
    })
  })

  it('denuncia repetida (índice único pendiente, 23505) es idempotente: ok:true', async () => {
    const duplicada = clienteFalso({
      'denuncias.insert': {
        error: {
          message:
            'duplicate key value violates unique constraint "denuncias_pendientes_idx"',
          code: '23505',
        },
      },
    })
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        perfil: () => PERFIL,
        cliente: duplicada.cliente,
      }).crearDenuncia(denuncia(), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: true })
  })

  it('RLS 42501, otro error o red caída dejan ok:false sin lanzar', async () => {
    const rls = clienteFalso({
      'denuncias.insert': {
        error: {
          message: 'new row violates row-level security policy for table "denuncias"',
          code: '42501',
        },
      },
    })
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        perfil: () => PERFIL,
        cliente: rls.cliente,
      }).crearDenuncia(denuncia(), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })

    const caido = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        perfil: () => PERFIL,
        cliente: caido,
      }).crearDenuncia(denuncia(), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
  })

  it('si el upsert del perfil falla pero el perfil existe, la denuncia sigue', async () => {
    const { cliente, registros } = clienteFalso({
      'perfiles.upsert': {
        error: { message: 'duplicate key value violates unique constraint "perfiles_apodo_key"' },
      },
      'perfiles.select': { data: { id: UUID_ANA } },
    })
    const resultado = await crearFuenteModeracionRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    }).crearDenuncia(denuncia(), { usuarioId: UUID_ANA })

    expect(resultado).toEqual({ ok: true, id: 'd-remota-1' })
    expect(
      registros.some(
        (registro) => registro.tabla === 'denuncias' && registro.accion === 'insert',
      ),
    ).toBe(true)
  })
})

describe('resolver denuncia (UPDATE solo moderador)', () => {
  it('ocultar actualiza estado, resuelto_en y resuelto_por con filtro por id', async () => {
    const { cliente, registros } = clienteFalso({
      'denuncias.update': { data: [{ id: 'd-remota-1' }] },
    })

    const resultado = await crearFuenteModeracionRemota({
      identidad: () => UUID_ANA,
      perfil: () => PERFIL,
      cliente,
    }).resolverDenuncia('d-remota-1', 'ocultar', { usuarioId: UUID_ANA })

    expect(resultado).toEqual({ ok: true, id: 'd-remota-1' })
    const escritura = registros.find(
      (registro) => registro.tabla === 'denuncias' && registro.accion === 'update',
    )
    expect(escritura?.payload).toMatchObject({
      estado: 'oculto',
      resuelto_por: UUID_ANA,
    })
    const resueltoEn = (escritura?.payload as { resuelto_en?: string })?.resuelto_en
    expect(typeof resueltoEn).toBe('string')
    expect(Number.isNaN(Date.parse(resueltoEn as string))).toBe(false)
    expect(escritura?.filtros).toEqual([['id', 'd-remota-1']])
    expect(escritura?.selects).toEqual(['id, tipo_destino, destino_id'])
  })

  it('descartar y restaurar escriben estado descartado', async () => {
    for (const accion of ['descartar', 'restaurar'] as const) {
      const { cliente, registros } = clienteFalso({
        'denuncias.update': { data: [{ id: 'd-remota-1' }] },
      })
      await expect(
        crearFuenteModeracionRemota({
          identidad: () => UUID_ANA,
          cliente,
        }).resolverDenuncia('d-remota-1', accion, { usuarioId: UUID_ANA }),
      ).resolves.toEqual({ ok: true, id: 'd-remota-1' })
      const escritura = registros.find(
        (registro) => registro.tabla === 'denuncias' && registro.accion === 'update',
      )
      expect(escritura?.payload).toMatchObject({ estado: 'descartado' })
    }
  })

  it('ocultar escribe entradas.oculta = true en la entrada denunciada', async () => {
    const { cliente, registros } = clienteFalso({
      'denuncias.update': {
        data: [{ id: 'd-remota-1', tipo_destino: 'entrada', destino_id: 'p02' }],
      },
      'entradas.update': { data: [{ id: 'p02' }] },
    })

    const resultado = await crearFuenteModeracionRemota({
      identidad: () => UUID_ANA,
      cliente,
    }).resolverDenuncia('d-remota-1', 'ocultar', { usuarioId: UUID_ANA })

    expect(resultado).toEqual({ ok: true, id: 'd-remota-1' })
    const denuncia = registros.find(
      (registro) => registro.tabla === 'denuncias' && registro.accion === 'update',
    )
    expect(denuncia?.selects).toEqual(['id, tipo_destino, destino_id'])

    const entrada = registros.find(
      (registro) => registro.tabla === 'entradas' && registro.accion === 'update',
    )
    expect(entrada?.payload).toEqual({ oculta: true })
    expect(entrada?.filtros).toEqual([['id', 'p02']])
    expect(entrada?.selects).toEqual(['id'])
  })

  it('restaurar escribe entradas.oculta = false en la entrada denunciada', async () => {
    const { cliente, registros } = clienteFalso({
      'denuncias.update': {
        data: [{ id: 'd-remota-1', tipo_destino: 'entrada', destino_id: 'p02' }],
      },
      'entradas.update': { data: [{ id: 'p02' }] },
    })

    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        cliente,
      }).resolverDenuncia('d-remota-1', 'restaurar', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: true, id: 'd-remota-1' })

    const entrada = registros.find(
      (registro) => registro.tabla === 'entradas' && registro.accion === 'update',
    )
    expect(entrada?.payload).toEqual({ oculta: false })
    expect(entrada?.filtros).toEqual([['id', 'p02']])
  })

  it('descartar y denuncias de usuario no tocan entradas', async () => {
    const descartar = clienteFalso({
      'denuncias.update': {
        data: [{ id: 'd-remota-1', tipo_destino: 'entrada', destino_id: 'p02' }],
      },
      'entradas.update': { data: [{ id: 'p02' }] },
    })
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        cliente: descartar.cliente,
      }).resolverDenuncia('d-remota-1', 'descartar', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: true, id: 'd-remota-1' })
    expect(
      descartar.registros.some((registro) => registro.tabla === 'entradas'),
    ).toBe(false)

    const usuario = clienteFalso({
      'denuncias.update': {
        data: [{ id: 'd-usuario', tipo_destino: 'usuario', destino_id: 'u-9' }],
      },
      'entradas.update': { data: [{ id: 'u-9' }] },
    })
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        cliente: usuario.cliente,
      }).resolverDenuncia('d-usuario', 'descartar', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: true, id: 'd-usuario' })
    expect(usuario.registros.some((registro) => registro.tabla === 'entradas')).toBe(false)
  })

  it('RLS 42501 o 0 filas al ocultar la entrada devuelve ok:false sin lanzar', async () => {
    for (const respuesta of [
      { data: [] },
      {
        error: {
          message: 'new row violates row-level security policy for table "entradas"',
          code: '42501',
        },
      },
    ]) {
      const { cliente } = clienteFalso({
        'denuncias.update': {
          data: [{ id: 'd-remota-1', tipo_destino: 'entrada', destino_id: 'p02' }],
        },
        'entradas.update': respuesta,
      })
      await expect(
        crearFuenteModeracionRemota({
          identidad: () => UUID_ANA,
          cliente,
        }).resolverDenuncia('d-remota-1', 'ocultar', { usuarioId: UUID_ANA }),
      ).resolves.toEqual({ ok: false })
    }
  })

  it('si falla el UPDATE de denuncias no llega a tocar entradas', async () => {
    const { cliente, registros } = clienteFalso({
      'denuncias.update': { data: [] },
      'entradas.update': { data: [{ id: 'p02' }] },
    })
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        cliente,
      }).resolverDenuncia('d-remota-1', 'ocultar', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
    expect(registros.some((registro) => registro.tabla === 'entradas')).toBe(false)
  })

  it('sin sesión, contexto ajeno, id vacío o acción inválida no toca el cliente', async () => {
    const { cliente, from } = clienteFalso()

    await expect(
      crearFuenteModeracionRemota({ identidad: () => null, cliente }).resolverDenuncia(
        'd1',
        'ocultar',
        { usuarioId: UUID_ANA },
      ),
    ).resolves.toEqual({ ok: false })

    await expect(
      crearFuenteModeracionRemota({ identidad: () => UUID_ANA, cliente }).resolverDenuncia(
        'd1',
        'ocultar',
        { usuarioId: UUID_OTRO },
      ),
    ).resolves.toEqual({ ok: false })

    await expect(
      crearFuenteModeracionRemota({ identidad: () => UUID_ANA, cliente }).resolverDenuncia(
        '  ',
        'ocultar',
        { usuarioId: UUID_ANA },
      ),
    ).resolves.toEqual({ ok: false })

    await expect(
      crearFuenteModeracionRemota({ identidad: () => UUID_ANA, cliente }).resolverDenuncia(
        'd1',
        'reportar' as unknown as Parameters<FuenteModeracion['resolverDenuncia']>[1],
        { usuarioId: UUID_ANA },
      ),
    ).resolves.toEqual({ ok: false })
    expect(from).not.toHaveBeenCalled()
  })

  it('no-moderador (0 filas o RLS 42501) devuelve ok:false sin lanzar', async () => {
    const ceroFilas = clienteFalso({
      'denuncias.update': { data: [] },
    })
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        cliente: ceroFilas.cliente,
      }).resolverDenuncia('d1', 'ocultar', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })

    const rls = clienteFalso({
      'denuncias.update': {
        error: {
          message: 'new row violates row-level security policy for table "denuncias"',
          code: '42501',
        },
      },
    })
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        cliente: rls.cliente,
      }).resolverDenuncia('d1', 'descartar', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
  })

  it('red caída devuelve ok:false sin lanzar', async () => {
    const caido = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    await expect(
      crearFuenteModeracionRemota({
        identidad: () => UUID_ANA,
        cliente: caido,
      }).resolverDenuncia('d1', 'ocultar', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
  })
})

describe('fuente local y selector de moderación', () => {
  it('la local devuelve denuncias y registro del store y no escribe en remoto', async () => {
    const denuncias = [denuncia()]
    const registro = [entradaLog()]
    const fuente = crearFuenteModeracionLocal(() => ({ denuncias, registro }))

    await expect(fuente.listarDenuncias()).resolves.toEqual({
      denuncias,
      origen: 'local',
    })
    await expect(fuente.listarRegistroModeracion()).resolves.toEqual({
      registro,
      origen: 'local',
    })
    await expect(fuente.crearDenuncia(denuncia(), { usuarioId: UUID_ANA })).resolves.toEqual({
      ok: false,
    })
    await expect(
      fuente.resolverDenuncia('d1', 'ocultar', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
  })

  it('si el cargador local lanza o devuelve basura, responde vacío sin lanzar', async () => {
    const lanza = crearFuenteModeracionLocal(() => {
      throw new Error('estado roto')
    })
    await expect(lanza.listarDenuncias()).resolves.toEqual({
      denuncias: [],
      origen: 'local',
    })
    await expect(lanza.listarRegistroModeracion()).resolves.toEqual({
      registro: [],
      origen: 'local',
    })

    const basura = crearFuenteModeracionLocal(
      () => ({ denuncias: null, registro: undefined }) as unknown as {
        denuncias: ModerationReport[]
        registro: ModerationLogEntry[]
      },
    )
    await expect(basura.listarDenuncias()).resolves.toEqual({
      denuncias: [],
      origen: 'local',
    })
  })

  it('sin backend usa la local y no toca la remota', async () => {
    const remota: FuenteModeracion = {
      listarDenuncias: vi.fn(async () => ({
        denuncias: [denuncia({ id: 'remota' })],
        origen: 'remoto' as const,
      })),
      crearDenuncia: vi.fn(async () => ({ ok: true })),
      resolverDenuncia: vi.fn(async () => ({ ok: true })),
      listarRegistroModeracion: vi.fn(async () => ({
        registro: [entradaLog()],
        origen: 'remoto' as const,
      })),
    }
    const fuente = crearFuenteModeracion({
      local: () => ({ denuncias: [denuncia()], registro: [entradaLog()] }),
      identidad: () => UUID_ANA,
      remota,
      disponible: false,
    })

    await expect(fuente.listarDenuncias()).resolves.toEqual({
      denuncias: [denuncia()],
      origen: 'local',
    })
    await expect(fuente.listarRegistroModeracion()).resolves.toEqual({
      registro: [entradaLog()],
      origen: 'local',
    })
    await expect(fuente.crearDenuncia(denuncia(), { usuarioId: UUID_ANA })).resolves.toEqual({
      ok: false,
    })
    await expect(
      fuente.resolverDenuncia('d1', 'ocultar', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })

    expect(remota.listarDenuncias).not.toHaveBeenCalled()
    expect(remota.crearDenuncia).not.toHaveBeenCalled()
    expect(remota.resolverDenuncia).not.toHaveBeenCalled()
    expect(remota.listarRegistroModeracion).not.toHaveBeenCalled()
  })

  it('con sesión usa la remota si trae filas', async () => {
    const remotaDenuncia = denuncia({ id: 'remota' })
    const remotaLog = entradaLog({ action: 'reportar' })
    const fuente = crearFuenteModeracion({
      local: () => ({ denuncias: [denuncia()], registro: [entradaLog()] }),
      identidad: () => UUID_ANA,
      remota: {
        listarDenuncias: async () => ({
          denuncias: [remotaDenuncia],
          origen: 'remoto' as const,
        }),
        crearDenuncia: async () => ({ ok: true }),
        resolverDenuncia: async () => ({ ok: true }),
        listarRegistroModeracion: async () => ({
          registro: [remotaLog],
          origen: 'remoto' as const,
        }),
      },
      disponible: true,
    })

    await expect(fuente.listarDenuncias()).resolves.toEqual({
      denuncias: [remotaDenuncia],
      origen: 'remoto',
    })
    await expect(fuente.listarRegistroModeracion()).resolves.toEqual({
      registro: [remotaLog],
      origen: 'remoto',
    })
  })

  it('sin sesión no consulta la remota aunque haya backend', async () => {
    const listarDenuncias = vi.fn(async () => ({
      denuncias: [denuncia({ id: 'remota' })],
      origen: 'remoto' as const,
    }))
    const listarRegistroModeracion = vi.fn(async () => ({
      registro: [entradaLog()],
      origen: 'remoto' as const,
    }))
    const fuente = crearFuenteModeracion({
      local: () => ({ denuncias: [denuncia()], registro: [entradaLog()] }),
      identidad: () => null,
      remota: {
        listarDenuncias,
        crearDenuncia: async () => ({ ok: true }),
        resolverDenuncia: async () => ({ ok: true }),
        listarRegistroModeracion,
      },
      disponible: true,
    })

    await expect(fuente.listarDenuncias()).resolves.toEqual({
      denuncias: [denuncia()],
      origen: 'local',
    })
    await expect(fuente.listarRegistroModeracion()).resolves.toEqual({
      registro: [entradaLog()],
      origen: 'local',
    })
    expect(listarDenuncias).not.toHaveBeenCalled()
    expect(listarRegistroModeracion).not.toHaveBeenCalled()
  })

  it('no-moderador: RLS vacío o error cae a local sin lanzar', async () => {
    const local = { denuncias: [denuncia()], registro: [entradaLog()] }
    const vacia = crearFuenteModeracion({
      local: () => local,
      identidad: () => UUID_ANA,
      remota: {
        listarDenuncias: async () => ({ denuncias: [], origen: 'remoto' as const }),
        crearDenuncia: async () => ({ ok: false }),
        resolverDenuncia: async () => ({ ok: false }),
        listarRegistroModeracion: async () => ({ registro: [], origen: 'remoto' as const }),
      },
      disponible: true,
    })
    await expect(vacia.listarDenuncias()).resolves.toEqual({
      denuncias: local.denuncias,
      origen: 'local',
    })
    await expect(vacia.listarRegistroModeracion()).resolves.toEqual({
      registro: local.registro,
      origen: 'local',
    })

    const error = crearFuenteModeracion({
      local: () => local,
      identidad: () => UUID_ANA,
      remota: {
        listarDenuncias: async () => {
          throw new Error('permission denied')
        },
        crearDenuncia: async () => ({ ok: false }),
        resolverDenuncia: async () => ({ ok: false }),
        listarRegistroModeracion: async () => {
          throw new Error('Failed to fetch')
        },
      },
      disponible: true,
    })
    await expect(error.listarDenuncias()).resolves.toEqual({
      denuncias: local.denuncias,
      origen: 'local',
    })
    await expect(error.listarRegistroModeracion()).resolves.toEqual({
      registro: local.registro,
      origen: 'local',
    })
  })

  it('escribir delega en la remota y si lanza devuelve ok:false sin lanzar', async () => {
    const crearDenuncia = vi.fn(async () => ({ ok: true, id: 'd1' }))
    const resolverDenuncia = vi.fn(async () => ({ ok: true, id: 'd1' }))
    const fuente = crearFuenteModeracion({
      local: () => ({ denuncias: [], registro: [] }),
      identidad: () => UUID_ANA,
      remota: {
        listarDenuncias: async () => ({ denuncias: [], origen: 'remoto' }),
        crearDenuncia,
        resolverDenuncia,
        listarRegistroModeracion: async () => ({ registro: [], origen: 'remoto' }),
      },
      disponible: true,
    })

    await expect(
      fuente.crearDenuncia(denuncia(), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: true, id: 'd1' })
    expect(crearDenuncia).toHaveBeenCalledWith(denuncia(), { usuarioId: UUID_ANA })

    await expect(
      fuente.resolverDenuncia('d1', 'ocultar', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: true, id: 'd1' })
    expect(resolverDenuncia).toHaveBeenCalledWith('d1', 'ocultar', { usuarioId: UUID_ANA })

    const lanza = crearFuenteModeracion({
      local: () => ({ denuncias: [], registro: [] }),
      identidad: () => UUID_ANA,
      remota: {
        listarDenuncias: async () => ({ denuncias: [], origen: 'remoto' }),
        crearDenuncia: async () => {
          throw new Error('Failed to fetch')
        },
        resolverDenuncia: async () => {
          throw new Error('Failed to fetch')
        },
        listarRegistroModeracion: async () => ({ registro: [], origen: 'remoto' }),
      },
      disponible: true,
    })
    await expect(
      lanza.crearDenuncia(denuncia(), { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
    await expect(
      lanza.resolverDenuncia('d1', 'ocultar', { usuarioId: UUID_ANA }),
    ).resolves.toEqual({ ok: false })
  })
})

describe('bug B moderacion: vacio real vs fallo red', () => {
  it('remoto [] con sesión real y vacioEsReal NO reinyecta cola local demo', async () => {
    const local = {
      denuncias: [denuncia({ id: 'd-local' })],
      registro: [entradaLog({ at: '2026-12-20T10:00:00.000Z' })],
    }
    const fuente = crearFuenteModeracion({
      local: () => local,
      identidad: () => UUID_ANA,
      remota: {
        listarDenuncias: async () => ({ denuncias: [], origen: 'remoto', vacioEsReal: true }),
        crearDenuncia: async () => ({ ok: false }),
        resolverDenuncia: async () => ({ ok: false }),
        listarRegistroModeracion: async () => ({ registro: [], origen: 'remoto', vacioEsReal: true }),
      },
      disponible: true,
    })

    await expect(fuente.listarDenuncias()).resolves.toEqual({ denuncias: [], origen: 'remoto', vacioEsReal: true })
    await expect(fuente.listarRegistroModeracion()).resolves.toEqual({ registro: [], origen: 'remoto', vacioEsReal: true })
  })

  it('fallo de red (sin vacioEsReal) cae al inventario local', async () => {
    const local = { denuncias: [denuncia({ id: 'd-local' })], registro: [entradaLog()] }
    const fuente = crearFuenteModeracion({
      local: () => local,
      identidad: () => UUID_ANA,
      remota: {
        listarDenuncias: async () => ({ denuncias: [], origen: 'remoto' }),
        crearDenuncia: async () => ({ ok: false }),
        resolverDenuncia: async () => ({ ok: false }),
        listarRegistroModeracion: async () => ({ registro: [], origen: 'remoto' }),
      },
      disponible: true,
    })

    await expect(fuente.listarDenuncias()).resolves.toEqual({ denuncias: local.denuncias, origen: 'local' })
    await expect(fuente.listarRegistroModeracion()).resolves.toEqual({ registro: local.registro, origen: 'local' })
  })
})
