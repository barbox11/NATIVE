import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { PLACES } from '@/data/places'
import type { CategoryId } from '@/data/categories'
import type { Difficulty, Place } from '@/types'
import { haversineKm, type LatLng } from '@/utils/geo'
import { useCuadernoStore } from '@/stores/cuaderno'

export type SortMode = 'relevancia' | 'cercania' | 'rating'

export const useExploreStore = defineStore('explore', () => {
  const cuaderno = useCuadernoStore()
  const places = ref<Place[]>(PLACES)
  const query = ref('')
  const category = ref<CategoryId | 'todos'>('todos')
  const difficulty = ref<Difficulty | 'todas'>('todas')
  const onlyKid = ref(false)
  const onlyPet = ref(false)
  const onlyNoSignal = ref(false)
  const maxDistance = ref(30)
  const sort = ref<SortMode>('relevancia')
  const selectedId = ref<string | null>(null)
  const hoveredId = ref<string | null>(null)
  const userLocation = ref<LatLng | null>(null)

  /** Los guardados viven en el cuaderno persistente y se comparten entre mapa y rutas. */
  const savedIds = computed(() => new Set(cuaderno.savedPlaceIds))

  const activeFilterCount = computed(() => {
    let count = 0
    if (difficulty.value !== 'todas') count += 1
    if (onlyKid.value) count += 1
    if (onlyPet.value) count += 1
    if (onlyNoSignal.value) count += 1
    if (maxDistance.value < 30) count += 1
    return count
  })

  function distanceFor(place: Place): number {
    if (userLocation.value) {
      return haversineKm(userLocation.value, { lat: place.lat, lng: place.lng })
    }
    return place.distanceKm
  }

  const filtered = computed<Place[]>(() => {
    const term = query.value.trim().toLowerCase()

    const list = places.value.filter((place) => {
      if (category.value !== 'todos' && place.category !== category.value) return false
      if (difficulty.value !== 'todas' && place.difficulty !== difficulty.value) return false
      if (onlyKid.value && !place.kidFriendly) return false
      if (onlyPet.value && !place.petFriendly) return false
      if (onlyNoSignal.value && !place.noSignal) return false
      if (distanceFor(place) > maxDistance.value) return false

      if (term) {
        const haystack = `${place.name} ${place.description} ${place.tags.join(' ')}`.toLowerCase()
        if (!haystack.includes(term)) return false
      }

      return true
    })

    const sorted = [...list]

    if (sort.value === 'rating') {
      sorted.sort((a, b) => b.rating - a.rating)
    } else if (sort.value === 'cercania') {
      sorted.sort((a, b) => distanceFor(a) - distanceFor(b))
    } else {
      sorted.sort((a, b) => b.rating * 10 + b.reviews / 100 - (a.rating * 10 + a.reviews / 100))
    }

    return sorted
  })

  const selected = computed<Place | null>(
    () => places.value.find((place) => place.id === selectedId.value) ?? null,
  )

  const categoryCounts = computed<Record<CategoryId | 'todos', number>>(() => {
    const counts: Record<CategoryId | 'todos', number> = {
      todos: places.value.length,
      sendero: 0,
      rio: 0,
      ciclismo: 0,
      acampada: 0,
    }

    for (const place of places.value) {
      counts[place.category] += 1
    }

    return counts
  })

  function select(id: string | null) {
    selectedId.value = id
  }

  function hover(id: string | null) {
    hoveredId.value = id
  }

  /** Número fijo de cada lugar en la guía: la lista y el mapa comparten cifra. */
  const indexById = computed<Record<string, number>>(() => {
    const map: Record<string, number> = {}
    places.value.forEach((place, position) => {
      map[place.id] = position + 1
    })
    return map
  })

  function indexOf(place: Place): number {
    return indexById.value[place.id] ?? 0
  }

  function toggleCategory(id: CategoryId | 'todos') {
    category.value = category.value === id ? 'todos' : id
  }

  function setUserLocation(location: LatLng) {
    userLocation.value = location
    sort.value = 'cercania'
  }

  function toggleSaved(id: string) {
    cuaderno.togglePlace(id)
  }

  function clearFilters() {
    query.value = ''
    category.value = 'todos'
    difficulty.value = 'todas'
    onlyKid.value = false
    onlyPet.value = false
    onlyNoSignal.value = false
    maxDistance.value = 30
    sort.value = 'relevancia'
  }

  function distanceOf(place: Place): number {
    return distanceFor(place)
  }

  return {
    places,
    query,
    category,
    difficulty,
    onlyKid,
    onlyPet,
    onlyNoSignal,
    maxDistance,
    sort,
    selectedId,
    hoveredId,
    userLocation,
    savedIds,
    activeFilterCount,
    filtered,
    selected,
    categoryCounts,
    indexById,
    select,
    hover,
    indexOf,
    toggleCategory,
    setUserLocation,
    toggleSaved,
    clearFilters,
    distanceOf,
  }
})
