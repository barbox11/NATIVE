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

/* ---------------- Paso 3b: escucha de sesión y limpieza ---------------- */
describe('iniciar/detener · escucha de sesión (3b)', () => {
  type SesionFalsa = { user: { id: string; email: string; user_metadata?: Record<string, unknown> } }
  type CallbackAuth = (evento: string, session: SesionFalsa | null) => void

  function clienteSesionFalso() {
    let callback: CallbackAuth | null = null
    const unsubscribe = vi.fn()
    const perfilFila = {
      id: 'u-9',
      apodo: 'luis',
      nombre: 'Luis',
      biografia: '',
      avatar_url: null,
      huellas: 0,
      huellas_mes: 0,
      en_bienvenida: false,
      demo: false,
    }
    const cliente = {
      auth: {
        getSession: vi.fn(async () => ({ data: { session: null } })),
        onAuthStateChange: vi.fn((cb: CallbackAuth) => {
          callback = cb
          return { data: { subscription: { unsubscribe } } }
        }),
        signOut: vi.fn(async () => ({ error: null })),
      },
      from: vi.fn((tabla: string) => {
        if (tabla === 'perfiles') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({ data: perfilFila, error: null })),
              })),
            })),
          }
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                limit: vi.fn(async () => ({ data: [{ id: 1 }], error: null })),
              })),
            })),
          })),
        }
      }),
    }
    return {
      cliente,
      unsubscribe,
      emitir: (session: SesionFalsa | null) => callback?.('SIGNED_IN', session),
    }
  }

  it('iniciar registra una sola escucha; el cambio de sesión vuelca usuario y perfil', async () => {
    const falso = clienteSesionFalso()
    estadoMock.cliente = falso.cliente
    const store = freshStore()

    store.iniciar()
    store.iniciar()
    expect(falso.cliente.auth.onAuthStateChange).toHaveBeenCalledTimes(1)
    expect(falso.cliente.auth.getSession).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => expect(store.cargando).toBe(false))

    falso.emitir({ user: { id: 'u-9', email: 'luis@correo.com' } })
    await vi.waitFor(() => expect(store.perfil?.apodo).toBe('luis'))

    expect(store.usuario?.id).toBe('u-9')
    /* `perfiles.id` ES `auth.uid()`: ambos ids coinciden (paso 3b). */
    expect(store.idReal).toBe('u-9')
  })

  it('detener desuscribe la escucha y permite volver a iniciar', async () => {
    const falso = clienteSesionFalso()
    estadoMock.cliente = falso.cliente
    const store = freshStore()

    store.iniciar()
    await vi.waitFor(() => expect(store.cargando).toBe(false))

    store.detener()
    store.detener()
    expect(falso.unsubscribe).toHaveBeenCalledTimes(1)

    store.iniciar()
    expect(falso.cliente.auth.onAuthStateChange).toHaveBeenCalledTimes(2)
    store.detener()
  })

  it('detener sin iniciar no lanza; idReal prefiere el perfil y cae al usuario de Auth', () => {
    const store = freshStore()

    expect(() => store.detener()).not.toThrow()
    expect(store.idReal).toBeNull()

    store.usuario = { id: 'auth-1', email: 'ana@correo.com' } as never
    expect(store.idReal).toBe('auth-1')

    store.perfil = {
      id: 'perfil-1',
      apodo: 'ana',
      nombre: 'Ana',
      biografia: '',
      avatar_url: null,
      huellas: 0,
      huellas_mes: 0,
      en_bienvenida: false,
      demo: false,
    }
    expect(store.idReal).toBe('perfil-1')
  })
})
