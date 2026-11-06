import { describe, expect, it } from 'vitest'
import { haversineKm } from './geo'

describe('haversineKm', () => {
  it('devuelve cero para el mismo punto', () => {
    expect(haversineKm({ lat: 4.868, lng: -75.621 }, { lat: 4.868, lng: -75.621 })).toBe(0)
  })

  it('mide un grado de latitud en unos 111 km', () => {
    expect(haversineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111.19, 1)
  })

  it('mide distancias locales con precisión razonable', () => {
    // Santa Rosa de Cabal → Manizales, en línea recta.
    const km = haversineKm({ lat: 4.868, lng: -75.621 }, { lat: 5.07, lng: -75.52 })
    expect(km).toBeGreaterThan(23)
    expect(km).toBeLessThan(27)
  })
})
