import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  GUIA_COLUMNAS,
  GUIAS_CACHE_KEY,
  MAX_GUIAS,
  aconsejarGuiaEnRuta,
  crearFuenteGuias,
  crearFuenteGuiasLocal,
  crearFuenteGuiasRemota,
  mapearGuia,
  type GuiaRemota,
} from './guias'

const HOY = '2026-12-28'

function fila(overrides: Partial<GuiaRemota> = {}): GuiaRemota {
  return {
    id: 'uuid-guia-1',
    credencial: 'NAT-2026-0001',
    tipo: 'persona_natural',
    razon_social: 'Valentina Restrepo',
    area_id: 'pnn-los-nevados',
    valido_hasta: '2027-12-31',
    estado: 'avalado',
    verificado_en: '2026-06-15T10:00:00.000Z',
    creado_en: '2026-06-01T10:00:00.000Z',
    usuario: { id: 'uuid-guia-1', apodo: 'vale.niebla', nombre: 'Valentina Restrepo' },
    ...overrides,
  }
}

/**
 * Cliente Supabase mínimo: imita la cadena de PostgREST de la fuente de
 * guías (`from → select → eq → gte → order → order → limit`). No hay
 * sesión ni `auth`: la lectura no la necesita, basta el cliente.
 */
function clienteFalso(respuesta: {
  data?: unknown
  error?: { message: string } | null
}) {
  const limit = vi.fn(async () => ({
    data: respuesta.data ?? null,
    error: respuesta.error ?? null,
  }))
  const segundoOrder = vi.fn(() => ({ limit }))
  const primerOrder = vi.fn(() => ({ order: segundoOrder }))
  const gte = vi.fn(() => ({ order: primerOrder }))
  const eq = vi.fn(() => ({ gte }))
  const select = vi.fn(() => ({ eq }))
  const from = vi.fn(() => ({ select }))
  return {
    cliente: { from } as unknown as SupabaseClient,
    from,
    select,
    eq,
    gte,
    primerOrder,
    segundoOrder,
    limit,
  }
}

describe('regla de visibilidad por dificultad', () => {
  it('solo aconseja en nivel medio y medio alto', () => {
    expect(aconsejarGuiaEnRuta('moderada')).toBe(true)
    expect(aconsejarGuiaEnRuta('dificil')).toBe(true)
    expect(aconsejarGuiaEnRuta('facil')).toBe(false)
    expect(aconsejarGuiaEnRuta('extrema')).toBe(false)
  })
})

describe('mapeo de guía remota → dominio', () => {
  it('traduce las columnas en español y conserva credencial y perfil', () => {
    const guia = mapearGuia(fila(), HOY)

    expect(guia).toEqual({
      id: 'uuid-guia-1',
      credencial: 'NAT-2026-0001',
      tipo: 'persona_natural',
      razonSocial: 'Valentina Restrepo',
      areaId: 'pnn-los-nevados',
      validoHasta: '2027-12-31',
      verificadoEn: '2026-06-15T10:00:00.000Z',
      apodo: 'vale.niebla',
      nombrePerfil: 'Valentina Restrepo',
    })
  })

  it('acepta el aval que vence hoy mismo y a una empresa', () => {
    const guia = mapearGuia(
      fila({
        tipo: 'persona_juridica',
        razon_social: 'Aguas y Montaña SAS',
        valido_hasta: HOY,
        usuario: null,
      }),
      HOY,
    )

    expect(guia?.tipo).toBe('persona_juridica')
    expect(guia?.razonSocial).toBe('Aguas y Montaña SAS')
    expect(guia?.apodo).toBeNull()
  })

  it('descarta lo que no está avalado o ya venció', () => {
    expect(mapearGuia(fila({ estado: 'pendiente' }), HOY)).toBeNull()
    expect(mapearGuia(fila({ estado: 'rechazado' }), HOY)).toBeNull()
    expect(mapearGuia(fila({ estado: 'vencido' }), HOY)).toBeNull()
    expect(mapearGuia(fila({ valido_hasta: '2026-12-27' }), HOY)).toBeNull()
    expect(mapearGuia(fila({ valido_hasta: null }), HOY)).toBeNull()
  })

  it('descarta credenciales y tipos fuera de dominio', () => {
    expect(mapearGuia(fila({ credencial: 'NAT-26-1' }), HOY)).toBeNull()
    expect(mapearGuia(fila({ credencial: 'GUIA-2026-0001' }), HOY)).toBeNull()
    expect(mapearGuia(fila({ tipo: 'otro' }), HOY)).toBeNull()
    expect(mapearGuia(fila({ razon_social: '  ' }), HOY)).toBeNull()
    expect(mapearGuia(null as unknown as GuiaRemota, HOY)).toBeNull()
  })
})

describe('fuente remota de guías', () => {
  it('consulta guias solo avalados y vigentes, con tope 3 y el perfil embebido', async () => {
    const { cliente, from, select, eq, gte, primerOrder, segundoOrder, limit } = clienteFalso({
      data: [fila()],
    })

    const guias = await crearFuenteGuiasRemota(cliente, () => HOY).listar()

    expect(guias).toHaveLength(1)
    expect(guias[0]?.credencial).toBe('NAT-2026-0001')

    expect(from).toHaveBeenCalledWith('guias')
    expect(select).toHaveBeenCalledWith(GUIA_COLUMNAS)
    expect(select).toHaveBeenCalledWith(
      expect.stringContaining('usuario:perfiles!guias_usuario_id_fkey'),
    )
    expect(eq).toHaveBeenCalledWith('estado', 'avalado')
    expect(gte).toHaveBeenCalledWith('valido_hasta', HOY)
    expect(primerOrder).toHaveBeenCalledWith('verificado_en', {
      ascending: false,
      nullsFirst: false,
    })
    expect(segundoOrder).toHaveBeenCalledWith('creado_en', { ascending: false })
    expect(limit).toHaveBeenCalledWith(MAX_GUIAS)
    expect(MAX_GUIAS).toBe(3)
  })

  it('aunque PostgREST devuelva de más, solo pasan avalados vigentes (defensa en profundidad)', async () => {
    const { cliente } = clienteFalso({
      data: [
        fila({ id: 'ok', credencial: 'NAT-2026-0001' }),
        fila({ id: 'pendiente', estado: 'pendiente', credencial: 'NAT-2026-0002' }),
        fila({ id: 'vencido', valido_hasta: '2026-01-01', credencial: 'NAT-2026-0003' }),
      ],
    })

    const guias = await crearFuenteGuiasRemota(cliente, () => HOY).listar()

    expect(guias.map((guia) => guia.id)).toEqual(['ok'])
  })

  it('si PostgREST devuelve error, devuelve vacío sin lanzar', async () => {
    const { cliente } = clienteFalso({ error: { message: 'permission denied for table guias' } })

    await expect(crearFuenteGuiasRemota(cliente, () => HOY).listar()).resolves.toEqual([])
  })

  it('si la red cae, devuelve vacío sin lanzar', async () => {
    const cliente = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient

    await expect(crearFuenteGuiasRemota(cliente, () => HOY).listar()).resolves.toEqual([])
  })

  it('sin cliente configurado, devuelve vacío y no toca la red', async () => {
    await expect(crearFuenteGuiasRemota(null, () => HOY).listar()).resolves.toEqual([])
  })

  it('sin filas en guias, devuelve vacío (el bloque enseña su estado honesto)', async () => {
    const { cliente } = clienteFalso({ data: [] })

    await expect(crearFuenteGuiasRemota(cliente, () => HOY).listar()).resolves.toEqual([])
  })
})

describe('fuente local y selector de guías', () => {
  it('la local nunca inventa guías: siempre vacío', async () => {
    await expect(crearFuenteGuiasLocal().listar()).resolves.toEqual([])
  })

  it('sin backend configurado usa la local y no toca la remota', async () => {
    const listar = vi.fn(async () => [mapearGuia(fila(), HOY)!])

    const resultado = await crearFuenteGuias({ remota: { listar }, disponible: false }).listar()

    expect(resultado).toEqual([])
    expect(listar).not.toHaveBeenCalled()
  })

  it('con backend devuelve lo que trae la remota', async () => {
    const esperada = mapearGuia(fila(), HOY)!
    const fuente = crearFuenteGuias({
      remota: { listar: async () => [esperada] },
      disponible: true,
    })

    await expect(fuente.listar()).resolves.toEqual([esperada])
  })

  it('si la remota lanza, el selector devuelve vacío sin lanzar', async () => {
    const fuente = crearFuenteGuias({
      remota: {
        listar: async () => {
          throw new Error('Failed to fetch')
        },
      },
      disponible: true,
    })

    await expect(fuente.listar()).resolves.toEqual([])
  })
})

/* ---------------- Paso 3e: caché offline de guías ---------------- */
describe('caché offline de guías (3e)', () => {
  function almacenFalso() {
    const datos = new Map<string, string>()
    return {
      datos,
      getItem: (clave: string) => datos.get(clave) ?? null,
      setItem: (clave: string, valor: string) => void datos.set(clave, valor),
      removeItem: (clave: string) => void datos.delete(clave),
    }
  }

  const clienteQueLanza = {
    from: vi.fn(() => {
      throw new Error('Failed to fetch')
    }),
  } as unknown as SupabaseClient

  it('tras una lectura buena, sin red devuelve la copia cacheada', async () => {
    const almacen = almacenFalso()
    const { cliente } = clienteFalso({ data: [fila()] })
    const online = crearFuenteGuiasRemota(cliente, () => HOY, almacen)

    const primero = await online.listar()
    expect(primero).toHaveLength(1)
    expect(almacen.datos.has(GUIAS_CACHE_KEY)).toBe(true)

    /* Red caída: `from` lanza, como haría fetch sin conexión. */
    const offline = crearFuenteGuiasRemota(clienteQueLanza, () => HOY, almacen)
    await expect(offline.listar()).resolves.toEqual(primero)

    /* Error de PostgREST (RLS/back-end caído): también sirve la copia. */
    const { cliente: conError } = clienteFalso({ error: { message: 'Failed to fetch' } })
    const conFallo = crearFuenteGuiasRemota(conError, () => HOY, almacen)
    await expect(conFallo.listar()).resolves.toEqual(primero)
  })

  it('una lectura buena vacía limpia la caché (manda lo remoto)', async () => {
    const almacen = almacenFalso()
    const { cliente } = clienteFalso({ data: [fila()] })
    await crearFuenteGuiasRemota(cliente, () => HOY, almacen).listar()
    expect(almacen.datos.has(GUIAS_CACHE_KEY)).toBe(true)

    const { cliente: vacio } = clienteFalso({ data: [] })
    await expect(
      crearFuenteGuiasRemota(vacio, () => HOY, almacen).listar(),
    ).resolves.toEqual([])
    expect(almacen.datos.has(GUIAS_CACHE_KEY)).toBe(false)

    /* Ya sin caché, la red caída vuelve al vacío honesto. */
    await expect(
      crearFuenteGuiasRemota(clienteQueLanza, () => HOY, almacen).listar(),
    ).resolves.toEqual([])
  })

  it('la copia cacheada caduca: si su vigencia ya pasó, no se sirve', async () => {
    const almacen = almacenFalso()
    const { cliente } = clienteFalso({ data: [fila()] })
    await crearFuenteGuiasRemota(cliente, () => HOY, almacen).listar()

    /* `valido_hasta` de la fila es 2027-12-31: en 2028 ya no vale. */
    await expect(
      crearFuenteGuiasRemota(clienteQueLanza, () => '2028-01-01', almacen).listar(),
    ).resolves.toEqual([])
  })

  it('una caché corrupta o manipulada vale como «sin caché», sin lanzar', async () => {
    const almacen = almacenFalso()
    almacen.setItem(GUIAS_CACHE_KEY, '{esto no es json')
    await expect(
      crearFuenteGuiasRemota(clienteQueLanza, () => HOY, almacen).listar(),
    ).resolves.toEqual([])

    almacen.setItem(
      GUIAS_CACHE_KEY,
      JSON.stringify([
        { id: 'x', credencial: 'OTRA-1', tipo: 'persona_natural', razonSocial: 'Ana', validoHasta: '2027-01-01' },
        null,
        'basura',
      ]),
    )
    await expect(
      crearFuenteGuiasRemota(clienteQueLanza, () => HOY, almacen).listar(),
    ).resolves.toEqual([])
  })

  it('si el almacén lanza (modo privado/cuota), la lectura online no se rompe', async () => {
    const almacenRoto = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      removeItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    const { cliente } = clienteFalso({ data: [fila()] })

    const guias = await crearFuenteGuiasRemota(cliente, () => HOY, almacenRoto).listar()
    expect(guias).toHaveLength(1)
  })
})
