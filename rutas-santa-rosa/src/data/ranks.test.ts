import { describe, expect, it } from 'vitest'
import { RANKS, nextRankFor, rankById, rankFor, rankProgress } from './ranks'

describe('sistema de rangos', () => {
  it('tiene siete rangos ordenados por umbral', () => {
    expect(RANKS).toHaveLength(7)
    expect(RANKS.map((rank) => rank.min)).toEqual([0, 150, 400, 900, 1800, 3200, 6000])
  })

  it('resuelve el rango en los límites exactos', () => {
    expect(rankFor(0).id).toBe('musgo')
    expect(rankFor(149).id).toBe('musgo')
    expect(rankFor(150).id).toBe('helecho')
    expect(rankFor(399).id).toBe('helecho')
    expect(rankFor(400).id).toBe('guadual')
    expect(rankFor(899).id).toBe('guadual')
    expect(rankFor(900).id).toBe('roble')
    expect(rankFor(5_999).id).toBe('paramo')
    expect(rankFor(6_000).id).toBe('cumbre')
  })

  it('calcula el progreso dentro del rango actual', () => {
    const progress = rankProgress(860)

    expect(progress.rank.id).toBe('guadual')
    expect(progress.next?.id).toBe('roble')
    expect(progress.floor).toBe(400)
    expect(progress.ceiling).toBe(900)
    expect(progress.percent).toBeCloseTo(92)
    expect(progress.remaining).toBe(40)
  })

  it('marca el rango máximo como completo', () => {
    const progress = rankProgress(8_000)

    expect(progress.rank.id).toBe('cumbre')
    expect(progress.next).toBeNull()
    expect(progress.percent).toBe(100)
    expect(progress.remaining).toBe(0)
    expect(nextRankFor(8_000)).toBeNull()
  })

  it('encuentra el siguiente rango y tolera ids desconocidos', () => {
    expect(nextRankFor(0)?.id).toBe('helecho')
    expect(rankById('roble').id).toBe('roble')
    expect(rankById('no-existe').id).toBe('musgo')
  })
})
