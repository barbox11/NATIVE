import { describe, expect, it } from 'vitest'
import {
  DIFFICULTY_LABEL,
  formatDecimal,
  formatDuration,
  formatKm,
  formatNumber,
} from './format'

describe('format', () => {
  it('escribe decimales con coma', () => {
    expect(formatDecimal(3.14)).toBe('3,1')
    expect(formatDecimal(3.149, 2)).toBe('3,15')
    expect(formatDecimal(500, 0)).toBe('500')
  })

  it('cambia a metros por debajo del kilómetro', () => {
    expect(formatKm(0.45)).toBe('450 m')
    expect(formatKm(0.999)).toBe('999 m')
    expect(formatKm(1)).toBe('1,0 km')
    expect(formatKm(12.34)).toBe('12,3 km')
  })

  it('resume duraciones en horas y minutos', () => {
    expect(formatDuration(45)).toBe('45 min')
    expect(formatDuration(60)).toBe('1 h')
    expect(formatDuration(90)).toBe('1 h 30 min')
    expect(formatDuration(305)).toBe('5 h 5 min')
  })

  it('usa separadores colombianos para miles', () => {
    expect(formatNumber(1710)).toBe('1.710')
    expect(formatNumber(12)).toBe('12')
  })

  it('traduce todas las dificultades', () => {
    expect(Object.keys(DIFFICULTY_LABEL)).toHaveLength(4)
    expect(DIFFICULTY_LABEL.extrema).toBe('Extrema')
  })
})
