// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { PLACES } from '@/data/places'
import { ROUTES } from '@/data/routes'
import { useCuadernoStore } from './cuaderno'

const STORAGE_KEY = 'native.cuaderno.v1'

function freshStore() {
  setActivePinia(createPinia())
  return useCuadernoStore()
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('cuaderno', () => {
  it('guarda y quita rutas sin duplicados', () => {
    const cuaderno = freshStore()
    const route = ROUTES[0]

    expect(cuaderno.toggleRoute(route.id)).toBe(true)
    expect(cuaderno.savedRouteIds).toEqual([route.id])
    expect(cuaderno.isRouteSaved(route.id)).toBe(true)
    expect(cuaderno.savedRoutes[0]).toBe(route)

    expect(cuaderno.toggleRoute(route.id)).toBe(false)
    expect(cuaderno.isRouteSaved(route.id)).toBe(false)
    expect(cuaderno.savedRoutes).toEqual([])

    expect(cuaderno.toggleRoute(route.id)).toBe(true)
    expect(cuaderno.savedRouteIds).toEqual([route.id])
  })

  it('guarda lugares y los comparte con el mapa', () => {
    const cuaderno = freshStore()
    const place = PLACES[0]

    cuaderno.togglePlace(place.id)
    expect(cuaderno.isPlaceSaved(place.id)).toBe(true)
    expect(cuaderno.savedPlaces[0]).toBe(place)

    cuaderno.togglePlace(place.id)
    expect(cuaderno.savedPlaces).toEqual([])
  })

  it('guarda notas y descarta las vacías', () => {
    const cuaderno = freshStore()
    const route = ROUTES[0]

    cuaderno.setNote('route', route.id, 'Salir antes de las 7:00.')
    expect(cuaderno.noteFor('route', route.id)).toBe('Salir antes de las 7:00.')
    expect(cuaderno.notes[0]).toMatchObject({
      name: route.name,
      href: `/rutas/${route.slug}`,
      type: 'route',
    })

    cuaderno.setNote('route', route.id, '   ')
    expect(cuaderno.noteFor('route', route.id)).toBe('')
    expect(cuaderno.notes).toEqual([])
  })

  it('limita las notas a 600 caracteres', () => {
    const cuaderno = freshStore()
    cuaderno.setNote('place', PLACES[0].id, 'x'.repeat(700))
    expect(cuaderno.noteFor('place', PLACES[0].id)).toHaveLength(600)
  })

  it('cuenta rutas, lugares y notas en el total', () => {
    const cuaderno = freshStore()
    cuaderno.toggleRoute(ROUTES[0].id)
    cuaderno.togglePlace(PLACES[0].id)
    cuaderno.setNote('route', ROUTES[0].id, 'Con linterna.')

    expect(cuaderno.noteCount).toBe(1)
    expect(cuaderno.total).toBe(3)
  })

  it('exporta un cuaderno legible', () => {
    const cuaderno = freshStore()
    cuaderno.toggleRoute(ROUTES[0].id)
    cuaderno.togglePlace(PLACES[0].id)
    cuaderno.setNote('route', ROUTES[0].id, 'Volver por el filo.')

    const payload = cuaderno.exportPayload()
    expect(payload.app).toBe('NATIVE')
    expect(payload.routes[0]).toMatchObject({
      id: ROUTES[0].id,
      slug: ROUTES[0].slug,
      note: 'Volver por el filo.',
    })
    expect(payload.places[0].id).toBe(PLACES[0].id)
    expect(() => JSON.stringify(payload)).not.toThrow()
  })

  it('vacía el cuaderno y deja el almacenamiento limpio', () => {
    const cuaderno = freshStore()
    cuaderno.toggleRoute(ROUTES[0].id)
    cuaderno.setNote('route', ROUTES[0].id, 'Nota')
    cuaderno.clear()

    expect(cuaderno.total).toBe(0)
    expect(cuaderno.savedRouteIds).toEqual([])
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}')).toMatchObject({
      routes: [],
      places: [],
      notes: {},
    })
  })

  it('persiste los cambios en localStorage', async () => {
    vi.useFakeTimers()
    const cuaderno = freshStore()
    const route = ROUTES[0]

    cuaderno.toggleRoute(route.id)
    await nextTick()
    vi.advanceTimersByTime(300)

    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}')
    expect(saved.routes).toEqual([route.id])
  })

  it('ignora datos corruptos al hidratar', () => {
    window.localStorage.setItem(STORAGE_KEY, '{esto no es json')
    const cuaderno = freshStore()
    expect(cuaderno.total).toBe(0)
  })
})
