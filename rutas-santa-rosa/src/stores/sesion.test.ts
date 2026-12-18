// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const estadoMock = vi.hoisted(() => ({ cliente: null as unknown }))

vi.mock('@/lib/supabase', () => ({
  supabaseDisponible: true,
  obtenerCliente: () => estadoMock.cliente,
}))

import { useSesionStore } from './sesion'

interface OpcionesCliente {
  adminError?: string | null
  objetos?: string[]
  falloTabla?: string | null
}

function clienteFalso(opciones: OpcionesCliente = {}) {
  const borradas: string[] = []
  const removidas: string[] = []
  const adminError = opciones.adminError ?? null
  const falloTabla = opciones.falloTabla ?? null

  const cliente = {
    from: vi.fn((tabla: string) => ({
      delete: vi.fn(() => ({
        eq: vi.fn(async (columna: string, valor: string) => {
          borradas.push(`${tabla}.${columna}=${valor}`)
          if (falloTabla === tabla) {
            return { error: { code: '42501', message: 'permission denied' } }
          }
          return { error: null }
        }),
      })),
    })),
    storage: {
      from: vi.fn(() => ({
        list: vi.fn(async () => ({
          data: (opciones.objetos ?? []).map((name) => ({ name })),
        })),
        remove: vi.fn(async (rutas: string[]) => {
          removidas.push(...rutas)
          return { error: null }
        }),
      })),
    },
    auth: {
      admin: {
        deleteUser: vi.fn(async () => ({
          error: adminError ? { message: adminError } : null,
        })),
      },
      signOut: vi.fn(async () => ({ error: null })),
    },
  }

  return { cliente, borradas, removidas }
}

function freshStore() {
  setActivePinia(createPinia())
  return useSesionStore()
}

function entrarComo(store: ReturnType<typeof freshStore>) {
  store.usuario = { id: 'u-1', email: 'ana@correo.com' } as never
  store.perfil = {
    id: 'u-1',
    apodo: 'ana',
    nombre: 'Ana',
    biografia: '',
    avatar_url: null,
    huellas: 0,
    huellas_mes: 0,
    en_bienvenida: false,
    demo: false,
  }
}

beforeEach(() => {
  estadoMock.cliente = null
})

describe('eliminarCuenta', () => {
  it('sin sesión devuelve error en español y no toca nada', async () => {
    const falso = clienteFalso()
    estadoMock.cliente = falso.cliente
    const store = freshStore()

    const resultado = await store.eliminarCuenta()

    expect(resultado.ok).toBe(false)
    expect(resultado.error).toContain('Inicia sesión')
    expect(falso.borradas).toEqual([])
    expect(falso.cliente.auth.admin.deleteUser).not.toHaveBeenCalled()
  })

  it('sin cliente de Supabase devuelve error en español', async () => {
    estadoMock.cliente = null
    const store = freshStore()
    entrarComo(store)

    const resultado = await store.eliminarCuenta()

    expect(resultado.ok).toBe(false)
    expect(resultado.error).toContain('no está disponible')
  })

  it('borra las tablas propias, la foto de Storage y la cuenta de Auth', async () => {
    const falso = clienteFalso({ objetos: ['avatar.jpg'] })
    estadoMock.cliente = falso.cliente
    const store = freshStore()
    entrarComo(store)

    const resultado = await store.eliminarCuenta()

    expect(resultado).toEqual({ ok: true })
    expect(falso.borradas).toContain('comentarios.autor_id=u-1')
    expect(falso.borradas).toContain('entradas.autor_id=u-1')
    expect(falso.borradas).toContain('perfiles.id=u-1')
    expect(falso.borradas).toContain('consentimientos.usuario_id=u-1')
    expect(falso.borradas).toContain('notas.usuario_id=u-1')
    /* Hijas antes que el perfil: la última fila borrada es `perfiles`. */
    expect(falso.borradas[falso.borradas.length - 1]).toBe('perfiles.id=u-1')
    expect(falso.removidas).toEqual(['u-1/avatar.jpg'])
    expect(falso.cliente.auth.admin.deleteUser).toHaveBeenCalledWith('u-1')
    expect(store.usuario).toBeNull()
    expect(store.perfil).toBeNull()
    expect(store.consentimientoPendiente).toBe(false)
  })

  it('si la API de administración no deja, cierra la sesión como último recurso', async () => {
    const falso = clienteFalso({ adminError: 'User not allowed', objetos: [] })
    estadoMock.cliente = falso.cliente
    const store = freshStore()
    entrarComo(store)

    const resultado = await store.eliminarCuenta()

    expect(resultado).toEqual({ ok: true })
    expect(falso.cliente.auth.admin.deleteUser).toHaveBeenCalledWith('u-1')
    expect(falso.cliente.auth.signOut).toHaveBeenCalled()
    expect(falso.removidas).toEqual([])
    expect(store.usuario).toBeNull()
    expect(store.perfil).toBeNull()
  })

  it('si fallan los borrados y Auth tampoco se elimina, devuelve error sin lanzar', async () => {
    const falso = clienteFalso({ adminError: 'User not allowed', falloTabla: 'entradas' })
    estadoMock.cliente = falso.cliente
    const store = freshStore()
    entrarComo(store)

    const resultado = await store.eliminarCuenta()

    expect(resultado.ok).toBe(false)
    expect(resultado.error).toContain('contacto@native.com')
    expect(store.usuario).toBeNull()
  })
})
