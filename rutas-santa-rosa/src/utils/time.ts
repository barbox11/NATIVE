const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Texto relativo en español para fechas del feed. */
export function timeAgo(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const diff = Math.max(0, now - then)

  if (diff < MINUTE) return 'ahora'
  if (diff < HOUR) {
    const minutes = Math.floor(diff / MINUTE)
    return `hace ${minutes} min`
  }
  if (diff < DAY) {
    const hours = Math.floor(diff / HOUR)
    return `hace ${hours} h`
  }
  if (diff < 2 * DAY) return 'ayer'
  if (diff < 7 * DAY) {
    const days = Math.floor(diff / DAY)
    return `hace ${days} d`
  }

  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' }).format(new Date(iso))
}

export function shortDate(iso: string): string {
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
    .format(new Date(iso))
    .replace(' de ', ' ')
}

export function isWithinDays(iso: string, days: number, now = Date.now()): boolean {
  const then = new Date(iso).getTime()
  return Number.isFinite(then) && now - then <= days * DAY
}

export function isToday(iso: string, now = Date.now()): boolean {
  const date = new Date(iso)
  const today = new Date(now)
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  )
}

/** Próximo lunes a las 00:00, hora local. */
export function nextMonday(now = new Date()): Date {
  const date = new Date(now)
  const day = date.getDay()
  const daysUntil = (8 - day) % 7 || 7
  date.setDate(date.getDate() + daysUntil)
  date.setHours(0, 0, 0, 0)
  return date
}

export function timeUntil(iso: string, now = Date.now()): string {
  const diff = new Date(iso).getTime() - now
  if (!Number.isFinite(diff) || diff <= 0) return 'cerrada'
  const days = Math.floor(diff / DAY)
  const hours = Math.floor((diff % DAY) / HOUR)
  if (days > 0) return `${days} d ${hours} h`
  const minutes = Math.floor((diff % HOUR) / MINUTE)
  return `${hours} h ${minutes} min`
}
