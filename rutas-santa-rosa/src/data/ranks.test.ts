import { describe, expect, it } from 'vitest'
import { RANKS, nextRankFor, rankById, rankFor, rankProgress } from './ranks'

describe('sistema de rangos', () => {
  it('tiene ocho rangos ordenados por umbral', () => {
    expect(RANKS).toHaveLength(8)
    expect(RANKS.map((rank) => rank.name)).toEqual([
      'Semilla',
      'Caminante',
      'Explorador',
      'Rastreador',
      'Guía de Montaña',
      'Guardián del Bosque',
      'Baquiano',
      'Leyenda de Santa Rosa',
    ])
    expect(RANKS.map((rank) => rank.min)).toEqual([
      0, 100, 500, 1_500, 4_000, 8_000, 15_000, 30_000,
    ])
  })

  it('resuelve el rango en los límites exactos', () => {
    expect(rankFor(0).id).toBe('semilla')
    expect(rankFor(99).id).toBe('semilla')
    expect(rankFor(100).id).toBe('caminante')
    expect(rankFor(499).id).toBe('caminante')
    expect(rankFor(500).id).toBe('explorador')
    expect(rankFor(1_499).id).toBe('explorador')
    expect(rankFor(1_500).id).toBe('rastreador')
    expect(rankFor(4_000).id).toBe('guia')
    expect(rankFor(8_000).id).toBe('guardian')
    expect(rankFor(15_000).id).toBe('baquiano')
    expect(rankFor(29_999).id).toBe('baquiano')
    expect(rankFor(30_000).id).toBe('leyenda')
  })

  it('calcula el progreso dentro del rango actual', () => {
    const progress = rankProgress(860)

    expect(progress.rank.id).toBe('explorador')
    expect(progress.next?.id).toBe('rastreador')
    expect(progress.floor).toBe(500)
    expect(progress.ceiling).toBe(1_500)
    expect(progress.percent).toBeCloseTo(36)
    expect(progress.remaining).toBe(640)
  })

  it('marca el rango máximo como completo', () => {
    const progress = rankProgress(30_000)

    expect(progress.rank.id).toBe('leyenda')
    expect(progress.next).toBeNull()
    expect(progress.percent).toBe(100)
    expect(progress.remaining).toBe(0)
    expect(nextRankFor(30_000)).toBeNull()
  })

  it('encuentra el siguiente rango y tolera ids desconocidos', () => {
    expect(nextRankFor(0)?.id).toBe('caminante')
    expect(rankById('baquiano').id).toBe('baquiano')
    expect(rankById('no-existe').id).toBe('semilla')
  })
})
