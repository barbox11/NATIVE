/* ------------------------------------------------------------------
   Transiciones entre vistas: detección de soporte y nombres de
   elemento compartido. Funciones puras (sin Vue) para poder probarlas
   con matchMedia/documento simulados; el enganche con el router vive
   en App.vue.
------------------------------------------------------------------ */

export interface MediaQueryLike {
  matches: boolean
}

export type MatchMediaLike = (query: string) => MediaQueryLike

/** Movimiento reducido del sistema, con matchMedia inyectable en tests. */
export function prefersReducedMotion(
  matchMedia?: MatchMediaLike | null,
): boolean {
  const mq =
    matchMedia ??
    (typeof window !== 'undefined' ? window.matchMedia.bind(window) : null)
  if (!mq) return false
  try {
    return mq('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

interface DocumentoConTransicion {
  startViewTransition?: unknown
}

/** La API de View Transitions solo existe en Chromium y Safari recientes. */
export function supportsViewTransitions(doc?: DocumentoConTransicion | null): boolean {
  const documento =
    doc ??
    (typeof document !== 'undefined' ? (document as DocumentoConTransicion) : null)
  return typeof documento?.startViewTransition === 'function'
}

/**
 * Solo se usa la API de vistas si el navegador la soporta y el sistema
 * no pide movimiento reducido. En cualquier otro caso manda el
 * <Transition name="vista"> de Vue (con duración ~0 si hay reduce).
 */
export function puedeUsarViewTransition(opciones?: {
  doc?: DocumentoConTransicion | null
  matchMedia?: MatchMediaLike | null
}): boolean {
  return (
    supportsViewTransitions(opciones?.doc) &&
    !prefersReducedMotion(opciones?.matchMedia)
  )
}

/** Ident de CSS válido para view-transition-name (empieza en letra). */
function sanitizarIdent(valor: string): string {
  const limpio = valor.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')
  return limpio || 'sin-nombre'
}

/** Nombre compartido tarjeta de ruta → ficha de ruta (único por slug). */
export function nombreTransicionRuta(slug: string): string {
  return `ruta-${sanitizarIdent(slug)}`
}

/** Nombre compartido tarjeta de publicación → ficha de publicación. */
export function nombreTransicionPublicacion(id: string): string {
  return `publicacion-${sanitizarIdent(id)}`
}

/**
 * Nombre compartido esperado para un destino del router, o null si la
 * ruta no tiene elemento compartido (p. ej. un perfil enlazado desde
 * dentro de una tarjeta). Así un clic en el autor nunca hereda el
 * morph de la foto de su publicación.
 */
export function nombreCompartidoParaDestino(
  routeName: unknown,
  params?: Record<string, unknown> | null,
): string | null {
  if (routeName === 'ruta') {
    const slug = params?.slug
    return typeof slug === 'string' && slug ? nombreTransicionRuta(slug) : null
  }
  if (routeName === 'publicacion') {
    const id = params?.id
    const idTexto = typeof id === 'string' || typeof id === 'number' ? String(id) : ''
    return idTexto ? nombreTransicionPublicacion(idTexto) : null
  }
  return null
}

/**
 * Activación simple de ratón/teclado: botón principal, sin modificadores
 * (ctrl/meta/shift abrirían pestaña nueva y deben seguir su camino).
 */
export function esActivacionSimple(evento: {
  button: number
  metaKey?: boolean
  ctrlKey?: boolean
  shiftKey?: boolean
  altKey?: boolean
}): boolean {
  return (
    evento.button === 0 &&
    !evento.metaKey &&
    !evento.ctrlKey &&
    !evento.shiftKey &&
    !evento.altKey
  )
}

export interface TransicionVistaLike {
  finished: Promise<void>
  updateCallbackDone: Promise<void>
  ready: Promise<void>
}

type IniciarTransicion = (
  updateCallback: () => void | Promise<void>,
) => TransicionVistaLike

/**
 * Envuelve document.startViewTransition devolviendo null si no hay API.
 * El callback debe montar la vista nueva (router.push + nextTick): la
 * nueva instantánea se toma cuando resuelve.
 */
export function iniciarViewTransition(
  callback: () => void | Promise<void>,
  doc?: DocumentoConTransicion | null,
): TransicionVistaLike | null {
  const documento =
    doc ??
    (typeof document !== 'undefined' ? (document as DocumentoConTransicion) : null)
  const iniciar = documento?.startViewTransition
  if (typeof iniciar !== 'function') return null
  return (iniciar as IniciarTransicion).call(documento, callback)
}

/**
 * Asigna el view-transition-name al elemento origen y devuelve la
 * limpieza. setProperty evita depender de que el lib DOM conozca la
 * propiedad viewTransitionName. El nombre solo vive durante la
 * transición: duplicados entre instantáneas rompen el morph.
 */
export function asignarNombreTransicion(
  elemento: HTMLElement,
  nombre: string,
): () => void {
  elemento.style.setProperty('view-transition-name', nombre)
  return () => {
    elemento.style.removeProperty('view-transition-name')
  }
}

/**
 * Completa las animaciones CSS finitas ya en curso (entradas de la
 * vista nueva) para que la instantánea de llegada capture el estado
 * final y no el fotograma inicial. Las infinitas (pulsos de pines)
 * lanzan al hacer finish() y se ignoran; las de los propios
 * pseudoelementos ::view-transition-* nunca se tocan.
 */
export function completarAnimacionesCSS(
  doc?: { getAnimations?: () => Iterable<{ finish: () => void; effect?: unknown }> } | null,
): void {
  const documento =
    doc ??
    (typeof document !== 'undefined' ? document : null)
  if (!documento || typeof documento.getAnimations !== 'function') return
  for (const animacion of documento.getAnimations()) {
    const efecto = animacion.effect as { pseudoElement?: string } | null | undefined
    if (efecto && typeof efecto.pseudoElement === 'string' && efecto.pseudoElement) {
      continue
    }
    try {
      animacion.finish()
    } catch {
      /* Animación infinita o sin tiempo vigente: se deja como está. */
    }
  }
}
