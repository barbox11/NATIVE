// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { CURRENT_USER_ID } from '@/data/social'
import { ROUTES } from '@/data/routes'
import { useCuadernoStore } from '@/stores/cuaderno'
import { useSocialStore } from '@/stores/social'
import {
  MAX_EVENTS,
  METRICS_KEY,
  getMetricEvents,
  getMetrics,
  record,
  type MetricEvent,
} from './metrics'

function readRawEvents(): MetricEvent[] {
  const raw = window.localStorage.getItem(METRICS_KEY)
  return raw ? (JSON.parse(raw) as MetricEvent[]) : []
}

function freshSocial() {
  setActivePinia(createPinia())
  return useSocialStore()
}

function freshCuaderno() {
  setActivePinia(createPinia())
  return useCuadernoStore()
}

function strangerId(store: ReturnType<typeof useSocialStore>): string {
  const user = store.state.users.find((item) => item.id !== CURRENT_USER_ID)
  if (!user) throw new Error('No hay usuarios sembrados')
  return user.id
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('metrics · almacén ligero', () => {
  it('registra eventos y devuelve contadores agregados', () => {
    record('published', { type: 'salida' })
    record('published', { type: 'nota' })
    record('commented')
    record('route_saved', { routeId: 'r01' })

    expect(getMetrics()).toMatchObject({
      published: 2,
      commented: 1,
      route_saved: 1,
    })

    const events = getMetricEvents()
    expect(events).toHaveLength(4)
    expect(events[0].event).toBe('published')
    expect(events[0].payload).toEqual({ type: 'salida' })
    expect(typeof events[0].at).toBe('string')
    /* Sin PII: los payloads no inventan campos no soportados. */
    expect(JSON.stringify(events)).not.toContain('email')
  })

  it('deduplicación: profile_registered solo se registra una vez', () => {
    record('profile_registered', { handle: 'explorador' })
    record('profile_registered', { handle: 'explorador' })
    record('profile_registered', { handle: 'otro.handle' })

    expect(readRawEvents().filter((item) => item.event === 'profile_registered')).toHaveLength(1)
    expect(getMetrics().profile_registered).toBe(1)
  })

  it('límite del buffer: conserva los 500 eventos más recientes', () => {
    for (let i = 0; i < MAX_EVENTS + 5; i += 1) {
      record('tick', { i })
    }

    const events = readRawEvents()
    expect(events).toHaveLength(MAX_EVENTS)
    expect(events[0].payload?.i).toBe(5)
    expect(events.at(-1)?.payload?.i).toBe(MAX_EVENTS + 4)
    expect(getMetrics().tick).toBe(MAX_EVENTS)
  })

  it('un JSON corrupto no rompe ni propaga', () => {
    window.localStorage.setItem(METRICS_KEY, '{no es json')
    expect(getMetrics()).toEqual({})
    expect(() => record('x')).not.toThrow()
    expect(getMetrics().x).toBe(1)
  })
})

describe('metrics · instrumentación de los bucles', () => {
  it('profile_registered al guardar perfil por primera vez', () => {
    const social = freshSocial()

    expect(social.updateProfile({ name: 'Ana Ríos', handle: 'ana.rios', bio: '' }).ok).toBe(true)
    expect(social.updateProfile({ name: 'Ana Ríos', handle: 'ana.rios', bio: 'Hola' }).ok).toBe(
      true,
    )

    const profileEvents = readRawEvents().filter((item) => item.event === 'profile_registered')
    expect(profileEvents).toHaveLength(1)
    expect(profileEvents[0].payload).toEqual({ handle: 'ana.rios' })
  })

  it('followed_3 al alcanzar 3 seguimientos en toggleFollow', () => {
    const social = freshSocial()
    const targets = social.state.users
      .filter((item) => item.id !== CURRENT_USER_ID)
      .slice(0, 3)
    social.state.following.splice(0, social.state.following.length)

    social.toggleFollow(targets[0].id)
    social.toggleFollow(targets[1].id)
    expect(getMetrics().followed_3 ?? 0).toBe(0)
    social.toggleFollow(targets[2].id)

    expect(getMetrics().followed_3).toBe(1)
  })

  it('published en addPost, con tipo', () => {
    const social = freshSocial()

    social.addPost({
      type: 'hallazgo',
      title: 'Hallazgo de prueba',
      body: 'Cuerpo con suficiente longitud para publicar.',
      photos: [],
      visibility: 'publico',
    })

    const published = readRawEvents().find((item) => item.event === 'published')
    expect(published).toBeDefined()
    expect(published?.payload).toMatchObject({ type: 'hallazgo' })
    expect(getMetrics().published).toBe(1)
  })

  it('commented y replied en addComment', () => {
    const social = freshSocial()
    const target = social.state.posts.find((post) => post.authorId !== CURRENT_USER_ID)
    if (!target) throw new Error('No hay entradas ajenas')

    social.addComment(target.id, 'Comentario raíz')
    const root = target.comments.at(-1)
    social.addComment(target.id, 'Respuesta de un nivel', root?.id)

    expect(getMetrics().commented).toBe(1)
    expect(getMetrics().replied).toBe(1)
  })

  it('route_saved en toggleRoute al guardar (no al quitar)', () => {
    const cuaderno = freshCuaderno()
    const route = ROUTES[0]

    cuaderno.toggleRoute(route.id)
    expect(getMetrics().route_saved).toBe(1)

    cuaderno.toggleRoute(route.id)
    expect(getMetrics().route_saved).toBe(1)
  })

  it('report_sent en reportContent', () => {
    const social = freshSocial()
    const target = social.state.posts.find((post) => post.authorId !== CURRENT_USER_ID)
    if (!target) throw new Error('No hay entradas ajenas')

    const result = social.reportContent('post', target.id, 'Contenido ofensivo')
    expect(result.ok).toBe(true)
    expect(getMetrics().report_sent).toBe(1)
    const event = readRawEvents().find((item) => item.event === 'report_sent')
    expect(event?.payload).toMatchObject({ kind: 'post' })
    /* El motivo del reporte no se copia a la métrica. */
    expect(JSON.stringify(event)).not.toContain('Contenido ofensivo')
  })

  it('moderation_action en moderateReport', () => {
    const social = freshSocial()
    social.me.huellas = 4000
    const targetId = strangerId(social)
    const target = social.state.posts.find((post) => post.authorId === targetId)
    if (!target) throw new Error('No hay entradas ajenas')

    social.reportContent('post', target.id, 'Spam evidente')
    const report = social.moderationQueue[0]
    social.moderateReport(report.id, 'ocultar')

    const metrics = getMetrics()
    expect(metrics.moderation_action).toBe(1)
    expect(metrics.report_sent).toBe(1)
    const event = readRawEvents().find((item) => item.event === 'moderation_action')
    expect(event?.payload).toMatchObject({ action: 'ocultar', kind: 'post' })
  })
})
