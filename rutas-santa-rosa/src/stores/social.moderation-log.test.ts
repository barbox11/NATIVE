// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { CURRENT_USER_ID } from '@/data/social'
import type { ModerationLogEntry } from '@/types/social'
import { useSocialStore } from './social'

function freshStore() {
  setActivePinia(createPinia())
  return useSocialStore()
}

function otherPost(store: ReturnType<typeof useSocialStore>) {
  const post = store.state.posts.find((item) => item.authorId !== CURRENT_USER_ID)
  if (!post) throw new Error('No hay entradas ajenas')
  return post
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('moderación · registro inmutable de decisiones', () => {
  it('al ocultar/restaurar se crean entradas con el orden correcto', () => {
    const social = freshStore()
    social.me.huellas = 4000
    const target = otherPost(social)

    social.reportContent('post', target.id, 'Contenido ofensivo')
    let log: ModerationLogEntry[] = [...social.state.moderationLog]
    expect(log.map((entry) => entry.action)).toEqual(['reportar'])

    const report = social.moderationQueue[0]
    const firstSnapshot = JSON.stringify(log[0])

    expect(social.moderateReport(report.id, 'ocultar')).toBe(true)
    log = [...social.state.moderationLog]
    expect(log.map((entry) => entry.action)).toEqual(['reportar', 'ocultar'])

    expect(social.moderateReport(report.id, 'restaurar')).toBe(true)
    log = [...social.state.moderationLog]
    expect(log.map((entry) => entry.action)).toEqual(['reportar', 'ocultar', 'restaurar'])

    /* La acción «ocultar» previa no se reescribe al restaurar. */
    expect(JSON.stringify(log[0])).toBe(firstSnapshot)
    expect(log[1].action).toBe('ocultar')

    for (const entry of log) {
      expect(typeof entry.at).toBe('string')
      expect(Number.isNaN(+new Date(entry.at))).toBe(false)
      expect(entry.actorId).toBe(CURRENT_USER_ID)
      expect(entry.targetLabel).toBe(target.title)
    }
    expect(log[0].reason).toBe('Contenido ofensivo')
    expect(log[0].action).toBe('reportar')
  })

  it('descartar también deja rastro; las acciones fallidas no añaden entradas', () => {
    const social = freshStore()
    social.me.huellas = 4000
    const target = otherPost(social)

    social.reportContent('post', target.id, 'Spam evidente')
    const report = social.moderationQueue[0]

    expect(social.moderateReport(report.id, 'descartar')).toBe(true)
    expect(social.state.moderationLog.map((entry) => entry.action)).toEqual([
      'reportar',
      'descartar',
    ])

    /* Una acción rechazada por el guard no añade registro. */
    const countBefore = social.state.moderationLog.length
    expect(social.moderateReport('no-existe', 'ocultar')).toBe(false)
    expect(social.state.moderationLog).toHaveLength(countBefore)
  })

  it('se persiste con el resto del estado', async () => {
    const social = freshStore()
    social.me.huellas = 4000
    const target = otherPost(social)

    social.reportContent('post', target.id, 'Daño verificado')
    const report = social.moderationQueue[0]
    social.moderateReport(report.id, 'ocultar')
    social.moderateReport(report.id, 'restaurar')

    await new Promise((resolve) => setTimeout(resolve, 450))

    const reloaded = freshStore()
    const actions = reloaded.state.moderationLog.map((entry) => entry.action)
    expect(actions.slice(0, 3)).toEqual(['reportar', 'ocultar', 'restaurar'])
  })

  it('denuncias repetidas no duplican entradas en el registro', () => {
    const social = freshStore()
    const target = otherPost(social)

    social.reportContent('post', target.id, 'Motivo uno')
    social.reportContent('post', target.id, 'Motivo dos')

    expect(social.moderationQueue).toHaveLength(1)
    expect(social.state.moderationLog.filter((entry) => entry.action === 'reportar')).toHaveLength(1)
  })
})
