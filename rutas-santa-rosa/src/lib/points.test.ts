import { describe, expect, it } from 'vitest'
import { scorePost } from './points'

const fullSalida = {
  type: 'salida' as const,
  distanceKm: 10,
  elevationGainM: 1200,
  body: 'a'.repeat(130),
  photos: 4,
  isNewRoute: true,
  dailyCount: 0,
}

describe('scorePost', () => {
  it('suma base, ruta nueva, kilómetros, desnivel, relato y fotos', () => {
    const result = scorePost(fullSalida)

    expect(result.capped).toBe(false)
    expect(result.total).toBe(117)
    expect(result.potential).toBe(117)
    expect(result.items.map((item) => item.id)).toEqual([
      'base',
      'nueva',
      'km',
      'desnivel',
      'relato',
      'foto',
    ])
  })

  it('aplica los topes de kilómetros, desnivel y fotos', () => {
    const result = scorePost({
      ...fullSalida,
      distanceKm: 120,
      elevationGainM: 9_000,
      photos: 9,
    })

    const points = Object.fromEntries(result.items.map((item) => [item.id, item.points]))
    expect(points.km).toBe(40)
    expect(points.desnivel).toBe(30)
    expect(points.foto).toBe(15)
  })

  it('solo da el bono de ruta nueva a las salidas', () => {
    const hallazgo = scorePost({
      ...fullSalida,
      type: 'hallazgo',
      isNewRoute: true,
    })

    expect(hallazgo.items.some((item) => item.id === 'nueva')).toBe(false)
    expect(hallazgo.items[0].points).toBe(25)
  })

  it('no suma relato por debajo de 120 caracteres', () => {
    const result = scorePost({ ...fullSalida, body: 'a'.repeat(119) })

    expect(result.items.some((item) => item.id === 'relato')).toBe(false)
  })

  it('publica sin huellas cuando ya hay dos entradas en el día', () => {
    const result = scorePost({ ...fullSalida, dailyCount: 2 })

    expect(result.capped).toBe(true)
    expect(result.total).toBe(0)
    expect(result.potential).toBe(117)
    expect(result.items).toHaveLength(6)
  })

  it('la base de una nota es menor que la de una salida', () => {
    const nota = scorePost({
      type: 'nota',
      body: '',
      photos: 0,
      isNewRoute: false,
      dailyCount: 0,
    })

    expect(nota.total).toBe(15)
  })

  it('un reporte de estado y una pregunta usan sus bases propias', () => {
    const reporte = scorePost({
      type: 'reporte',
      body: '',
      photos: 0,
      isNewRoute: false,
      dailyCount: 0,
    })
    const pregunta = scorePost({
      type: 'pregunta',
      body: '',
      photos: 0,
      isNewRoute: false,
      dailyCount: 0,
    })

    expect(reporte.total).toBe(25)
    expect(pregunta.total).toBe(20)
  })
})
