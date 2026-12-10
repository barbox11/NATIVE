import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { PLACES } from '@/data/places'
import { ROUTES, type TrailRoute } from '@/data/routes'
import { record } from '@/lib/metrics'
import type { Place } from '@/types'

const STORAGE_KEY = 'native.cuaderno.v1'
const SAVE_DELAY = 220

interface CuadernoState {
  version: 1
  routes: string[]
  places: string[]
  notes: Record<string, string>
}

function emptyState(): CuadernoState {
  return { version: 1, routes: [], places: [], notes: {} }
}

function isString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function isNoteMap(value: unknown): value is Record<string, string> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value as Record<string, unknown>).every((item) => typeof item === 'string')
  )
}

function readStorage(): CuadernoState {
  if (typeof window === 'undefined') return emptyState()

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyState()

    const parsed = JSON.parse(raw) as Partial<CuadernoState>
    const routeIds = new Set(ROUTES.map((route) => route.id))
    const placeIds = new Set(PLACES.map((place) => place.id))

    return {
      version: 1,
      routes: Array.isArray(parsed.routes)
        ? [...new Set(parsed.routes.filter(isString))].filter((id) => routeIds.has(id))
        : [],
      places: Array.isArray(parsed.places)
        ? [...new Set(parsed.places.filter(isString))].filter((id) => placeIds.has(id))
        : [],
      notes: isNoteMap(parsed.notes)
        ? Object.fromEntries(
            Object.entries(parsed.notes).filter(
              ([key, value]) => value.trim().length > 0 && /^(route|place):/.test(key),
            ),
          )
        : {},
    }
  } catch {
    return emptyState()
  }
}

/** Clave estable para notas de rutas y lugares. */
export function noteKey(type: 'route' | 'place', id: string): string {
  return `${type}:${id}`
}

export const useCuadernoStore = defineStore('cuaderno', () => {
  const state = ref<CuadernoState>(readStorage())

  let saveTimer = 0

  function persist() {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.value))
    } catch {
      // El cuaderno funciona en memoria si el navegador bloquea el almacenamiento.
    }
  }

  watch(
    state,
    () => {
      if (typeof window === 'undefined') return
      window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(persist, SAVE_DELAY)
    },
    { deep: true },
  )

  const savedRouteIds = computed(() => state.value.routes)
  const savedPlaceIds = computed(() => state.value.places)
  const noteCount = computed(
    () => Object.values(state.value.notes).filter((note) => note.trim().length > 0).length,
  )

  const savedRoutes = computed<TrailRoute[]>(() =>
    state.value.routes
      .map((id) => ROUTES.find((route) => route.id === id))
      .filter((route): route is TrailRoute => Boolean(route)),
  )

  const savedPlaces = computed<Place[]>(() =>
    state.value.places
      .map((id) => PLACES.find((place) => place.id === id))
      .filter((place): place is Place => Boolean(place)),
  )

  const total = computed(
    () => savedRoutes.value.length + savedPlaces.value.length + noteCount.value,
  )

  function isRouteSaved(id: string): boolean {
    return state.value.routes.includes(id)
  }

  function isPlaceSaved(id: string): boolean {
    return state.value.places.includes(id)
  }

  function toggleRoute(id: string): boolean {
    const position = state.value.routes.indexOf(id)
    if (position >= 0) {
      state.value.routes.splice(position, 1)
      return false
    }
    state.value.routes.unshift(id)
    /* Métrica de activación: guardar una ruta en el Cuaderno. */
    record('route_saved', { routeId: id })
    return true
  }

  function togglePlace(id: string): boolean {
    const position = state.value.places.indexOf(id)
    if (position >= 0) {
      state.value.places.splice(position, 1)
      return false
    }
    state.value.places.unshift(id)
    return true
  }

  function noteFor(type: 'route' | 'place', id: string): string {
    return state.value.notes[noteKey(type, id)] ?? ''
  }

  function setNote(type: 'route' | 'place', id: string, value: string) {
    const key = noteKey(type, id)
    const clean = value.slice(0, 600)
    if (clean.trim().length === 0) delete state.value.notes[key]
    else state.value.notes[key] = clean
  }

  function removeNote(key: string) {
    delete state.value.notes[key]
  }

  /** Notas con su contexto legible (ruta o lugar al que pertenecen). */
  const notes = computed(() =>
    Object.entries(state.value.notes).map(([key, text]) => {
      const [type, id] = key.split(':')
      const route = type === 'route' ? ROUTES.find((item) => item.id === id) : null
      const place = type === 'place' ? PLACES.find((item) => item.id === id) : null
      return {
        key,
        text,
        type,
        id,
        name: route?.name ?? place?.name ?? 'Nota',
        href: route ? `/rutas/${route.slug}` : `/mapa?lugar=${id}`,
      }
    }),
  )

  function clear() {
    state.value = emptyState()
    persist()
  }

  function exportPayload() {
    return {
      app: 'NATIVE',
      version: 1,
      exportedAt: new Date().toISOString(),
      routes: savedRoutes.value.map((route) => ({
        id: route.id,
        slug: route.slug,
        name: route.name,
        note: noteFor('route', route.id),
      })),
      places: savedPlaces.value.map((place) => ({
        id: place.id,
        name: place.name,
        note: noteFor('place', place.id),
      })),
    }
  }

  return {
    state,
    savedRouteIds,
    savedPlaceIds,
    savedRoutes,
    savedPlaces,
    notes,
    noteCount,
    total,
    isRouteSaved,
    isPlaceSaved,
    toggleRoute,
    togglePlace,
    noteFor,
    setNote,
    removeNote,
    clear,
    exportPayload,
  }
})
