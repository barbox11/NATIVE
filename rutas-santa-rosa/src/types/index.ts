import type { CategoryId } from '@/data/categories'

export type Difficulty = 'facil' | 'moderada' | 'dificil' | 'extrema'

/** Lectura de la brújula del mapa: centro y nivel de acercamiento. */
export interface MapReadout {
  lat: number
  lng: number
  zoom: number
}

export interface Place {
  id: string
  name: string
  category: CategoryId
  difficulty: Difficulty
  description: string
  lat: number
  lng: number
  distanceKm: number
  elevationGainM: number
  durationMin: number
  rating: number
  reviews: number
  kidFriendly: boolean
  petFriendly: boolean
  noSignal: boolean
  tags: string[]
}
