import { beforeEach, describe, expect, it, vi } from 'vitest'

/* ScrollTrigger y gsap se sustituyen: aquí solo nos interesa la lógica
   de completar los reveals ya disparados (completarRevealsActivos). */
const getAll = vi.hoisted(() => vi.fn(() => [] as unknown[]))
const refresh = vi.hoisted(() => vi.fn())

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    registerPlugin: vi.fn(),
    refresh,
    getAll,
  },
}))

vi.mock('gsap', () => ({
  gsap: {
    registerPlugin: vi.fn(),
    from: vi.fn(() => ({ kill: vi.fn(), scrollTrigger: { kill: vi.fn() } })),
  },
}))

import { completarRevealsActivos, refreshReveals } from './reveal'

describe('completarRevealsActivos', () => {
  beforeEach(() => {
    getAll.mockClear()
    refresh.mockClear()
  })

  it('mueve la animación asociada de cada trigger activo', () => {
    const progress = vi.fn()
    const clearProps = vi.fn()
    getAll.mockReturnValue([
      { isActive: true, animation: { progress, clearProps } },
    ])

    completarRevealsActivos()

    expect(progress).toHaveBeenCalledTimes(1)
    expect(progress).toHaveBeenCalledWith(1, false)
    expect(clearProps).toHaveBeenCalledWith('opacity,transform')
  })

  it('no toca los triggers inactivos ni los que no tienen animación', () => {
    const progressInactivo = vi.fn()
    getAll.mockReturnValue([
      { isActive: false, animation: { progress: progressInactivo } },
      { isActive: true, animation: undefined },
      { isActive: false, animation: undefined },
    ])

    expect(() => completarRevealsActivos()).not.toThrow()
    expect(progressInactivo).not.toHaveBeenCalled()
  })

  it('no lanza aunque la animación no exponga clearProps', () => {
    const progress = vi.fn()
    getAll.mockReturnValue([{ isActive: true, animation: { progress } }])

    expect(() => completarRevealsActivos()).not.toThrow()
    expect(progress).toHaveBeenCalledWith(1, false)
  })

  it('funciona sin triggers (pantalla sin reveals)', () => {
    getAll.mockReturnValue([])
    expect(() => completarRevealsActivos()).not.toThrow()
  })
})

describe('refreshReveals', () => {
  it('delega en ScrollTrigger.refresh', () => {
    refreshReveals()
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})
