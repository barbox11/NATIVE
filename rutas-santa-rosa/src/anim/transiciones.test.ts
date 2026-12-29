import { describe, expect, it, vi } from 'vitest'
import {
  asignarNombreTransicion,
  completarAnimacionesCSS,
  esActivacionSimple,
  iniciarViewTransition,
  nombreCompartidoParaDestino,
  nombreTransicionPublicacion,
  nombreTransicionRuta,
  puedeUsarViewTransition,
  prefersReducedMotion,
  supportsViewTransitions,
} from './transiciones'

const matchMediaCon = (matches: boolean) => () => ({ matches })

describe('prefersReducedMotion', () => {
  it('lee el resultado del matchMedia inyectado', () => {
    expect(prefersReducedMotion(matchMediaCon(true))).toBe(true)
    expect(prefersReducedMotion(matchMediaCon(false))).toBe(false)
  })

  it('consulta la consulta correcta', () => {
    const mq = vi.fn(() => ({ matches: false }))
    prefersReducedMotion(mq)
    expect(mq).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
  })

  it('sin matchMedia (entorno node) no inventa reduce', () => {
    expect(prefersReducedMotion(null)).toBe(false)
  })

  it('si matchMedia lanza, degrada a sin reduce', () => {
    const mq = () => {
      throw new Error('sin ventana')
    }
    expect(prefersReducedMotion(mq)).toBe(false)
  })
})

describe('supportsViewTransitions / puedeUsarViewTransition', () => {
  it('detecta la API en un documento simulado', () => {
    expect(supportsViewTransitions({ startViewTransition: () => {} })).toBe(true)
    expect(supportsViewTransitions({})).toBe(false)
    expect(supportsViewTransitions(null)).toBe(false)
  })

  it('exige soporte y ausencia de reduce a la vez', () => {
    const doc = { startViewTransition: () => {} }
    expect(
      puedeUsarViewTransition({ doc, matchMedia: matchMediaCon(false) }),
    ).toBe(true)
    expect(
      puedeUsarViewTransition({ doc, matchMedia: matchMediaCon(true) }),
    ).toBe(false)
    expect(puedeUsarViewTransition({ doc: {}, matchMedia: matchMediaCon(false) })).toBe(
      false,
    )
  })
})

describe('nombres de elemento compartido', () => {
  it('construye nombres estables por ruta y publicación', () => {
    expect(nombreTransicionRuta('quebrada-de-otun')).toBe('ruta-quebrada-de-otun')
    expect(nombreTransicionPublicacion('post-123')).toBe('publicacion-post-123')
  })

  it('sanitiza caracteres que romperían el ident CSS', () => {
    expect(nombreTransicionRuta('a/b c.d')).toBe('ruta-a-b-c-d')
    expect(nombreTransicionPublicacion('  ')).toBe('publicacion-sin-nombre')
  })

  it('solo las rutas ruta/publicación tienen nombre compartido', () => {
    expect(nombreCompartidoParaDestino('ruta', { slug: 'x' })).toBe('ruta-x')
    expect(nombreCompartidoParaDestino('publicacion', { id: 'p1' })).toBe(
      'publicacion-p1',
    )
    expect(nombreCompartidoParaDestino('perfil', { handle: 'ana' })).toBeNull()
    expect(nombreCompartidoParaDestino('rutas', {})).toBeNull()
    expect(nombreCompartidoParaDestino(undefined, {})).toBeNull()
    expect(nombreCompartidoParaDestino('ruta', {})).toBeNull()
    expect(nombreCompartidoParaDestino('publicacion', { id: 42 })).toBe(
      'publicacion-42',
    )
  })
})

describe('esActivacionSimple', () => {
  const base = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }

  it('acepta el clic principal y Enter/Espacio (button 0)', () => {
    expect(esActivacionSimple(base)).toBe(true)
  })

  it('rechaza botón derecho/central y modificadores de pestaña nueva', () => {
    expect(esActivacionSimple({ ...base, button: 2 })).toBe(false)
    expect(esActivacionSimple({ ...base, button: 1 })).toBe(false)
    expect(esActivacionSimple({ ...base, ctrlKey: true })).toBe(false)
    expect(esActivacionSimple({ ...base, metaKey: true })).toBe(false)
    expect(esActivacionSimple({ ...base, shiftKey: true })).toBe(false)
    expect(esActivacionSimple({ ...base, altKey: true })).toBe(false)
  })
})

describe('iniciarViewTransition', () => {
  it('delega en document.startViewTransition y devuelve la transición', async () => {
    const transicion = {
      finished: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      ready: Promise.resolve(),
    }
    const inicio = vi.fn(() => transicion)
    const resultado = iniciarViewTransition(() => {}, { startViewTransition: inicio })
    expect(resultado).toBe(transicion)
    expect(inicio).toHaveBeenCalledOnce()
    await resultado?.finished
  })

  it('devuelve null cuando no hay API', () => {
    expect(iniciarViewTransition(() => {}, {})).toBeNull()
    expect(iniciarViewTransition(() => {}, null)).toBeNull()
  })
})

describe('asignarNombreTransicion', () => {
  it('pone el nombre al asignar y lo retira al limpiar', () => {
    const propiedades = new Map<string, string>()
    const elemento = {
      style: {
        setProperty: (k: string, v: string) => propiedades.set(k, v),
        removeProperty: (k: string) => propiedades.delete(k),
      },
    } as unknown as HTMLElement

    const limpiar = asignarNombreTransicion(elemento, 'ruta-x')
    expect(propiedades.get('view-transition-name')).toBe('ruta-x')
    limpiar()
    expect(propiedades.has('view-transition-name')).toBe(false)
  })
})

describe('completarAnimacionesCSS', () => {
  it('finaliza las finitas, ignora las de ::view-transition-* y tolera infinitas', () => {
    const finFinita = vi.fn()
    const finPseudo = vi.fn()
    const finInfinita = vi.fn(() => {
      throw new Error('no se puede finalizar una infinita')
    })
    const doc = {
      getAnimations: () => [
        { finish: finFinita, effect: {} },
        { finish: finPseudo, effect: { pseudoElement: '::view-transition-old(root)' } },
        { finish: finInfinita, effect: {} },
        { finish: finFinita, effect: null },
      ],
    }

    expect(() => completarAnimacionesCSS(doc)).not.toThrow()
    expect(finFinita).toHaveBeenCalledTimes(2)
    expect(finPseudo).not.toHaveBeenCalled()
  })

  it('sin getAnimations no hace nada', () => {
    expect(() => completarAnimacionesCSS({})).not.toThrow()
    expect(() => completarAnimacionesCSS(null)).not.toThrow()
  })
})
