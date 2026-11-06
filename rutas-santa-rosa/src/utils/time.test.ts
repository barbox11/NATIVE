import { describe, expect, it } from 'vitest'
import { isToday, isWithinDays, nextMonday, timeAgo, timeUntil } from './time'

const NOW = new Date('2026-11-06T12:00:00').getTime()
const minutesAgo = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString()

describe('tiempo relativo', () => {
  it('describe minutos, horas y días', () => {
    expect(timeAgo(minutesAgo(0), NOW)).toBe('ahora')
    expect(timeAgo(minutesAgo(25), NOW)).toBe('hace 25 min')
    expect(timeAgo(minutesAgo(3 * 60), NOW)).toBe('hace 3 h')
    expect(timeAgo(minutesAgo(26 * 60), NOW)).toBe('ayer')
    expect(timeAgo(minutesAgo(3 * 24 * 60), NOW)).toBe('hace 3 d')
  })

  it('devuelve cadena vacía con fechas inválidas', () => {
    expect(timeAgo('no-es-fecha', NOW)).toBe('')
  })

  it('calcula la cuenta atrás de la liga', () => {
    const inTwoDays = new Date(NOW + 2 * 24 * 3_600_000).toISOString()
    expect(timeUntil(inTwoDays, NOW)).toBe('2 d 0 h')
    expect(timeUntil(new Date(NOW - 1_000).toISOString(), NOW)).toBe('cerrada')
  })

  it('reconoce el día actual y la ventana semanal', () => {
    expect(isToday(minutesAgo(60), NOW)).toBe(true)
    expect(isWithinDays(minutesAgo(6 * 24 * 60), 7, NOW)).toBe(true)
    expect(isWithinDays(minutesAgo(8 * 24 * 60), 7, NOW)).toBe(false)
  })

  it('el próximo lunes cae a las 00:00 y nunca es hoy', () => {
    const monday = nextMonday(new Date('2026-11-06T12:00:00'))

    expect(monday.getDay()).toBe(1)
    expect(monday.getHours()).toBe(0)
    expect(monday.getMinutes()).toBe(0)
    expect(monday.getTime()).toBeGreaterThan(new Date('2026-11-06T12:00:00').getTime())
  })
})
