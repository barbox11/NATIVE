import type { Difficulty } from '@/types'

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  facil: 'Fácil',
  moderada: 'Moderada',
  dificil: 'Difícil',
  extrema: 'Extrema',
}

export function formatKm(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${km.toFixed(1)} km`
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const mins = Math.round(minutes % 60)
  if (hours === 0) return `${mins} min`
  return mins === 0 ? `${hours} h` : `${hours} h ${mins} min`
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('es-CO').format(value)
}
