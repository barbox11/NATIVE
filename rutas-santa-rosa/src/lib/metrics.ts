/**
 * Métricas de activación locales (sin servidor).
 *
 * Almacén ligero en localStorage bajo `native.metrics.v1`: una lista acotada
 * de eventos append-only con marca de tiempo y `payload` opcional. Sin PII:
 * los únicos datos personales admitidos son el `handle` público del perfil;
 * nunca correo, nombre real, fotos, cuerpos ni motivos de reporte.
 *
 * Eventos de los 6 bucles del estudio (docs/ESTUDIO-RED-SOCIAL-ENGAGEMENT.md
 * §6 / ESTUDIO-FRONTEND §14):
 *   profile_registered · followed_3 · published · commented · replied
 *   route_saved · report_sent · moderation_action
 *
 * `getMetrics()` devuelve contadores agregados por evento, para consola o test.
 */

export const METRICS_KEY = 'native.metrics.v1'
/** Tope razonable: se descartan los eventos más antiguos. */
export const MAX_EVENTS = 500

export type MetricPayloadValue = string | number | boolean
export type MetricPayload = Record<string, MetricPayloadValue>

export interface MetricEvent {
  event: string
  /** ISO 8601. */
  at: string
  payload?: MetricPayload
}

export type MetricName =
  | 'profile_registered'
  | 'followed_3'
  | 'published'
  | 'commented'
  | 'replied'
  | 'route_saved'
  | 'report_sent'
  | 'moderation_action'

function sanitizePayload(payload: unknown): MetricPayload | undefined {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return undefined
  const clean: MetricPayload = {}
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    if (typeof value === 'string') clean[key] = value.slice(0, 120)
    else if (typeof value === 'number' && Number.isFinite(value)) clean[key] = value
    else if (typeof value === 'boolean') clean[key] = value
  }
  return Object.keys(clean).length ? clean : undefined
}

function readEvents(): MetricEvent[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(METRICS_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is MetricEvent =>
          Boolean(item) &&
          typeof (item as MetricEvent).event === 'string' &&
          typeof (item as MetricEvent).at === 'string',
      )
      .map((item) => {
        const payload = sanitizePayload((item as MetricEvent).payload)
        return payload
          ? { event: item.event, at: item.at, payload }
          : { event: item.event, at: item.at }
      })
  } catch {
    return []
  }
}

function writeEvents(events: MetricEvent[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(METRICS_KEY, JSON.stringify(events))
  } catch {
    // Sin almacenamiento disponible no se pierde la acción del usuario.
  }
}

/**
 * Registra un evento. `payload` admite solo valores simples; nada se envía a
 * ningún servidor. `profile_registered` solo se registra una vez por navegador.
 */
export function record(event: string, payload?: MetricPayload): void {
  if (!event || typeof window === 'undefined') return

  let events = readEvents()

  if (event === 'profile_registered' && events.some((item) => item.event === event)) {
    return
  }

  const entry: MetricEvent = { event, at: new Date().toISOString() }
  const clean = sanitizePayload(payload)
  if (clean) entry.payload = clean

  events.push(entry)
  if (events.length > MAX_EVENTS) events = events.slice(events.length - MAX_EVENTS)

  writeEvents(events)
}

/** Contadores agregados por nombre de evento. */
export function getMetrics(): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const item of readEvents()) {
    counts[item.event] = (counts[item.event] ?? 0) + 1
  }
  return counts
}

/** Eventos crudos (más antiguo primero); para inspección por consola o test. */
export function getMetricEvents(): MetricEvent[] {
  return readEvents()
}
