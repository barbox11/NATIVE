import type { PostType } from '@/types/social'

export interface PointRule {
  id: string
  label: string
  detail: string
  points: number
  cap: string
}

/** Reglas visibles en la interfaz. La función `scorePost` aplica los topes. */
export const POINT_RULES: PointRule[] = [
  {
    id: 'salida',
    label: 'Registrar una salida',
    detail: 'Con ruta y datos de la ficha.',
    points: 40,
    cap: '2 al día',
  },
  {
    id: 'nueva',
    label: 'Ruta nueva para ti',
    detail: 'Primera vez que la recorres.',
    points: 30,
    cap: '1 por ruta',
  },
  {
    id: 'km',
    label: 'Kilómetro recorrido',
    detail: 'Según la distancia de la ruta.',
    points: 1,
    cap: '40 por salida',
  },
  {
    id: 'desnivel',
    label: 'Desnivel acumulado',
    detail: 'Cada 100 metros de subida.',
    points: 1,
    cap: '30 por salida',
  },
  {
    id: 'relato',
    label: 'Relato completo',
    detail: 'Más de 120 caracteres.',
    points: 10,
    cap: '1 por salida',
  },
  {
    id: 'foto',
    label: 'Foto adjunta',
    detail: 'Cada imagen cuenta.',
    points: 5,
    cap: '3 por salida',
  },
  {
    id: 'comentario',
    label: 'Comentario útil',
    detail: 'Aporta información a otra persona.',
    points: 5,
    cap: '20 por semana',
  },
  {
    id: 'reporte',
    label: 'Reporte de estado',
    detail: 'Creciente, árbol caído o paso cerrado.',
    points: 25,
    cap: '2 al día',
  },
  {
    id: 'util',
    label: 'Recibir un “Útil”',
    detail: 'Alguien marca tu entrada como aporte.',
    points: 2,
    cap: '20 por entrada',
  },
  {
    id: 'reto',
    label: 'Reto del mes',
    detail: 'Al completar la meta mensual.',
    points: 50,
    cap: 'según el reto',
  },
]

export interface ScorePostInput {
  type: PostType
  distanceKm?: number
  elevationGainM?: number
  body: string
  photos: number
  isNewRoute: boolean
  /** Publicaciones ya hechas hoy por la misma persona. */
  dailyCount: number
}

export interface ScoreItem {
  id: string
  label: string
  points: number
}

export interface ScorePostResult {
  total: number
  potential: number
  capped: boolean
  items: ScoreItem[]
}

const BASE: Record<PostType, number> = {
  salida: 40,
  hallazgo: 25,
  reporte: 25,
  pregunta: 20,
  nota: 15,
}

/**
 * Calcula las huellas de una publicación. Solo las dos primeras del día
 * cuentan: el resto se registra, pero no mueve el rango.
 */
export function scorePost(input: ScorePostInput): ScorePostResult {
  const items: ScoreItem[] = [{ id: 'base', label: 'Registro', points: BASE[input.type] }]

  if (input.isNewRoute && input.type === 'salida') {
    items.push({ id: 'nueva', label: 'Ruta nueva para ti', points: 30 })
  }

  if (input.distanceKm && input.distanceKm > 0) {
    items.push({
      id: 'km',
      label: 'Kilómetros recorridos',
      points: Math.min(40, Math.round(input.distanceKm)),
    })
  }

  if (input.elevationGainM && input.elevationGainM > 0) {
    items.push({
      id: 'desnivel',
      label: 'Desnivel acumulado',
      points: Math.min(30, Math.floor(input.elevationGainM / 100)),
    })
  }

  if (input.body.trim().length >= 120) {
    items.push({ id: 'relato', label: 'Relato completo', points: 10 })
  }

  if (input.photos > 0) {
    items.push({
      id: 'foto',
      label: 'Fotos adjuntas',
      points: Math.min(3, input.photos) * 5,
    })
  }

  const potential = items.reduce((sum, item) => sum + item.points, 0)
  const capped = input.dailyCount >= 2

  return {
    total: capped ? 0 : potential,
    potential,
    capped,
    items,
  }
}
