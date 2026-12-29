import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  TIPOS_EVENTO_METRICA,
  crearFuenteMetricas,
  limpiarDatosMetrica,
  registrarEvento,
} from './metricas'
import type { TipoEventoMetrica } from './types'

const UUID_ANA = '11111111-1111-4111-8111-111111111111'

interface RespuestaFalsa {
  data?: unknown
  error?: { message: string; code?: string } | null
}

function clienteFalso(respuesta: RespuestaFalsa = {}) {
  const inserts: Array<{ tabla: string; payload: unknown }> = []
  const insert = vi.fn(async (payload: unknown) => ({
    data: respuesta.data ?? null,
    error: respuesta.error ?? null,
  }))
  const from = vi.fn((tabla: string) => ({
    insert: vi.fn((payload: unknown) => {
      inserts.push({ tabla, payload })
      return insert(payload)
    }),
  }))
  return { cliente: { from } as unknown as SupabaseClient, from, inserts }
}

describe('saneado de datos de métricas (sin PII)', () => {
  it('conserva solo enums conocidos e ids cortos', () => {
    const limpio = limpiarDatosMetrica({
      type: 'salida',
      postType: 'reporte',
      kind: 'post',
      action: 'ocultar',
      routeId: 'r01',
      retoId: 'ch1',
    })

    expect(limpio).toEqual({
      type: 'salida',
      postType: 'reporte',
      kind: 'post',
      action: 'ocultar',
      routeId: 'r01',
      retoId: 'ch1',
    })
  })

  it('descarta handles, correos, nombres, texto libre, claves desconocidas y no-strings', () => {
    const limpio = limpiarDatosMetrica({
      type: 'salida',
      handle: 'ana.rios',
      email: 'ana@correo.com',
      nombre: 'Ana Ríos',
      texto: 'contenido libre de un comentario',
      routeId: 'no es un id',
      retoId: 'CH1 CON ESPACIOS',
      intentos: 3,
      ok: true,
      typeInvalido: 'otro',
    })

    expect(limpio).toEqual({ type: 'salida' })
  })

  it('rechaza valores fuera de enum aunque la clave sea válida', () => {
    expect(limpiarDatosMetrica({ kind: 'usuario', action: 'borrar' })).toBeNull()
    expect(limpiarDatosMetrica(null)).toBeNull()
    expect(limpiarDatosMetrica(['salida'])).toBeNull()
    expect(limpiarDatosMetrica({})).toBeNull()
  })
})

describe('fuente de métricas remotas', () => {
  it('expone un conjunto corto y cerrado de tipos de evento', () => {
    expect(TIPOS_EVENTO_METRICA).toContain('published')
    expect(TIPOS_EVENTO_METRICA).toContain('commented')
    expect(TIPOS_EVENTO_METRICA).toContain('challenge_claimed')
    expect(TIPOS_EVENTO_METRICA).toContain('route_viewed')
    expect(new Set(TIPOS_EVENTO_METRICA).size).toBe(TIPOS_EVENTO_METRICA.length)
  })

  it('inserta evento + usuario_id + datos ya limpios en eventos_metricas', async () => {
    const { cliente, inserts, from } = clienteFalso()
    const fuente = crearFuenteMetricas({ identidad: () => UUID_ANA, cliente })

    const resultado = await fuente.registrarEvento('published', {
      type: 'salida',
      email: 'ana@correo.com',
      handle: 'ana.rios',
    })

    expect(resultado).toEqual({ ok: true })
    expect(from).toHaveBeenCalledWith('eventos_metricas')
    expect(inserts).toEqual([
      {
        tabla: 'eventos_metricas',
        payload: {
          usuario_id: UUID_ANA,
          evento: 'published',
          datos: { type: 'salida' },
        },
      },
    ])
    expect(JSON.stringify(inserts)).not.toContain('ana@correo.com')
    expect(JSON.stringify(inserts)).not.toContain('ana.rios')
  })

  it('sin datos útiles omite la columna datos y admite usuario anónimo (null)', async () => {
    const { cliente, inserts } = clienteFalso()
    const fuente = crearFuenteMetricas({ identidad: () => null, cliente })

    await fuente.registrarEvento('commented', { handle: 'no-debe-viajar' })

    expect(inserts[0]?.payload).toEqual({
      usuario_id: null,
      evento: 'commented',
    })
  })

  it('un tipo fuera del enum no toca la red y devuelve ok:false sin lanzar', async () => {
    const { cliente, from } = clienteFalso()
    const fuente = crearFuenteMetricas({ identidad: () => UUID_ANA, cliente })

    await expect(
      fuente.registrarEvento('evento_inventado' as TipoEventoMetrica, { type: 'salida' }),
    ).resolves.toEqual({ ok: false })
    expect(from).not.toHaveBeenCalled()
  })

  it('error de PostgREST, RLS, red caída o cliente nulo devuelven ok:false sin lanzar', async () => {
    const conError = clienteFalso({
      error: { message: 'new row violates row-level security policy', code: '42501' },
    })
    await expect(
      crearFuenteMetricas({ identidad: () => UUID_ANA, cliente: conError.cliente }).registrarEvento(
        'published',
        { type: 'nota' },
      ),
    ).resolves.toEqual({ ok: false })

    const caido = {
      from: vi.fn(() => {
        throw new Error('Failed to fetch')
      }),
    } as unknown as SupabaseClient
    await expect(
      crearFuenteMetricas({ identidad: () => UUID_ANA, cliente: caido }).registrarEvento(
        'published',
        { type: 'nota' },
      ),
    ).resolves.toEqual({ ok: false })

    await expect(
      crearFuenteMetricas({ identidad: () => UUID_ANA, cliente: null }).registrarEvento(
        'published',
        { type: 'nota' },
      ),
    ).resolves.toEqual({ ok: false })
  })

  it('el atajo registrarEvento nunca rechaza y pasa opciones al cliente', async () => {
    const { cliente, inserts } = clienteFalso()
    await expect(
      registrarEvento('route_viewed', { routeId: 'r01', nombre: 'Ruta' }, {
        identidad: () => UUID_ANA,
        cliente,
      }),
    ).resolves.toEqual({ ok: true })
    expect(inserts[0]?.payload).toEqual({
      usuario_id: UUID_ANA,
      evento: 'route_viewed',
      datos: { routeId: 'r01' },
    })

    await expect(
      registrarEvento('route_viewed', { routeId: 'r01' }, { cliente: null }),
    ).resolves.toEqual({ ok: false })
  })
})
