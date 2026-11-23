import { describe, expect, it } from 'vitest'
import { PLACES } from './places'
import { ROUTES, getRoute, routeElevation, routeIndex } from './routes'

const placeIds = new Set(PLACES.map((place) => place.id))

describe('catálogo de rutas', () => {
  it('tiene siete rutas con ids y slugs únicos', () => {
    expect(ROUTES).toHaveLength(7)
    expect(new Set(ROUTES.map((route) => route.id)).size).toBe(ROUTES.length)
    expect(new Set(ROUTES.map((route) => route.slug)).size).toBe(ROUTES.length)
  })

  it('resuelve una ruta por slug y conserva su posición', () => {
    const first = ROUTES[0]
    expect(getRoute(first.slug)).toBe(first)
    expect(getRoute('no-existe')).toBeUndefined()
    expect(routeIndex(first)).toBe(1)
    expect(routeIndex(ROUTES[6])).toBe(7)
  })

  it('cada ruta trae traza, perfil y paradas coherentes', () => {
    for (const route of ROUTES) {
      expect(route.path.length).toBeGreaterThan(2)
      expect(route.profile.length).toBeGreaterThan(2)
      expect(route.stops.length).toBeGreaterThan(0)

      const elevation = routeElevation(route)
      expect(elevation.max).toBeGreaterThan(elevation.min)

      for (const [lng, lat] of route.path) {
        expect(lat).toBeGreaterThan(4.5)
        expect(lat).toBeLessThan(5.2)
        expect(lng).toBeGreaterThan(-76)
        expect(lng).toBeLessThan(-75.3)
      }

      for (const stop of route.stops) {
        expect(placeIds.has(stop.placeId)).toBe(true)
      }
    }
  })

  it('todas las rutas tienen contenido editorial completo', () => {
    for (const route of ROUTES) {
      expect(route.name.length).toBeGreaterThan(3)
      expect(route.summary.length).toBeGreaterThan(20)
      expect(route.intro.length).toBeGreaterThanOrEqual(2)
      expect(route.tips.length).toBeGreaterThanOrEqual(2)
      expect(route.distanceKm).toBeGreaterThan(0)
      expect(route.durationMin).toBeGreaterThan(0)
    }
  })
})
