import { describe, expect, it } from 'vitest'
import { REPORT_STATUSES, reportStatusById } from './reports'

describe('estados de reporte', () => {
  it('cada estado tiene etiqueta, severidad y colores', () => {
    for (const status of REPORT_STATUSES) {
      expect(status.label.length).toBeGreaterThan(0)
      expect(status.advice.length).toBeGreaterThan(0)
      expect(status.color).toMatch(/^#[0-9a-f]{6}$/i)
      expect(status.ink).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('reserva el rojo de alerta para los estados de peligro', () => {
    const peligros = REPORT_STATUSES.filter((status) => status.severity === 'peligro')
    expect(peligros.length).toBeGreaterThan(0)
    expect(peligros.every((status) => status.color === '#c8432b')).toBe(true)
    expect(reportStatusById('despejado').severity).toBe('info')
  })
})
