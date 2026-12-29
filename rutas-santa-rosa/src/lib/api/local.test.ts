import { describe, expect, it, vi } from 'vitest'
import type { Post } from '@/types/social'
import { crearFuenteEntradasLocal } from './local'

describe('fuente local de entradas', () => {
  it('devuelve el feed que presta el store, marcado como local', async () => {
    const posts = [{ id: 'p01' }, { id: 'p02' }] as Post[]
    const leer = vi.fn(() => posts)

    const feed = await crearFuenteEntradasLocal(leer).listar()

    expect(feed).toEqual({ entradas: posts, autores: [], origen: 'local' })
    expect(leer).toHaveBeenCalledTimes(1)
  })

  it('si el cargador falla, devuelve un feed vacío sin lanzar', async () => {
    const feed = await crearFuenteEntradasLocal(() => {
      throw new Error('estado roto')
    }).listar()

    expect(feed).toEqual({ entradas: [], autores: [], origen: 'local' })
  })
})
