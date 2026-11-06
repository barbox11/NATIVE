// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { PLACES } from '@/data/places'
import { useCuadernoStore } from './cuaderno'
import { useExploreStore } from './explore'

beforeEach(() => {
  window.localStorage.clear()
  setActivePinia(createPinia())
})

describe('exploración', () => {
  it('delega los guardados en el cuaderno', () => {
    const cuaderno = useCuadernoStore()
    const explore = useExploreStore()
    const place = PLACES[0]

    explore.toggleSaved(place.id)
    expect(cuaderno.isPlaceSaved(place.id)).toBe(true)
    expect(explore.savedIds.has(place.id)).toBe(true)

    explore.toggleSaved(place.id)
    expect(cuaderno.isPlaceSaved(place.id)).toBe(false)
    expect(explore.savedIds.has(place.id)).toBe(false)
  })

  it('filtra por categoría y limpia los filtros', () => {
    const explore = useExploreStore()

    explore.toggleCategory('rio')
    expect(explore.filtered.length).toBeGreaterThan(0)
    expect(explore.filtered.every((place) => place.category === 'rio')).toBe(true)

    explore.clearFilters()
    expect(explore.category).toBe('todos')
    expect(explore.filtered).toHaveLength(PLACES.length)
  })

  it('ordena por cercanía cuando hay ubicación', () => {
    const explore = useExploreStore()
    const reference = PLACES[0]

    explore.setUserLocation({ lat: reference.lat, lng: reference.lng })
    explore.sort = 'cercania'

    expect(explore.filtered[0].id).toBe(reference.id)
    expect(explore.distanceOf(reference)).toBe(0)
  })

  it('selecciona un lugar existente y lo limpia', () => {
    const explore = useExploreStore()
    const place = PLACES[0]

    explore.select(place.id)
    expect(explore.selected?.id).toBe(place.id)

    explore.select('no-existe')
    expect(explore.selected).toBeNull()
  })
})
