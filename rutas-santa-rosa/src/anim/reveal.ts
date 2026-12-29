import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { Directive } from 'vue'

gsap.registerPlugin(ScrollTrigger)

/** Movimiento reducido: si el sistema lo pide, no animamos nada. */
export function prefersReduced(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export type RevealValue =
  | number
  | {
      /** Segundos de retardo (para escalonar grupos). */
      delay?: number
      /** Desplazamiento inicial en px. */
      y?: number
      /** Duración en segundos. */
      duration?: number
    }
  | undefined

/**
 * v-reveal: aparece el elemento al entrar en pantalla (una sola vez).
 *   v-reveal            → fade + subida de 18 px
 *   v-reveal="0.12"     → lo mismo con retardo (escalonado en grupos)
 *   v-reveal="{ y: 24, duration: 0.7, delay: 0.2 }
 *
 * Al desmontar se mata el trigger: la SPA navega entre vistas y no
 * deben quedar disparadores huérfanos apuntando a nodos viejos.
 */
const tweens = new WeakMap<HTMLElement, gsap.core.Tween>()

export const vReveal: Directive<HTMLElement, RevealValue> = {
  mounted(el, binding) {
    if (prefersReduced()) return
    const raw = binding.value
    const opts = typeof raw === 'number' ? { delay: raw } : (raw ?? {})

    const tween = gsap.from(el, {
      opacity: 0,
      y: opts.y ?? 18,
      duration: opts.duration ?? 0.6,
      delay: opts.delay ?? 0,
      ease: 'power2.out',
      // Al terminar se borran los estilos inline: si luego el nodo entra
      // en una transición de Vue, mandan las clases, no GSAP.
      clearProps: 'opacity,transform',
      scrollTrigger: {
        trigger: el,
        start: 'top 88%',
        once: true,
      },
    })
    tweens.set(el, tween)
  },
  unmounted(el) {
    const tween = tweens.get(el)
    if (!tween) return
    tween.scrollTrigger?.kill()
    tween.kill()
    tweens.delete(el)
  },
}

/** Recalcula los disparadores tras cambiar de vista o cargar recursos. */
export function refreshReveals(): void {
  ScrollTrigger.refresh()
}

/**
 * Completa al instante los reveals ya disparados de la vista visible.
 * Durante una View Transition la llegada se captura como instantánea:
 * si el tween va a mitad, al acabar la transición el elemento vivo
 * retrocede unos píxeles y de opacidad (salto visible). Completarlos
 * dentro del callback deja el crossfade como única entrada; los que
 * aún no han entrado en pantalla conservan su animación al hacer scroll.
 */
export function completarRevealsActivos(): void {
  for (const trigger of ScrollTrigger.getAll()) {
    if (!trigger.isActive) continue
    /* El progreso se mueve en la animación asociada: en ScrollTrigger
       `progress` es una propiedad de lectura, llamarla lanzaba un
       TypeError dentro del callback de la View Transition y abortaba
       la transición entera. */
    const animacion = trigger.animation
    if (!animacion) continue
    animacion.progress(1, false)
    /* Si clearProps sigue a mano (la animación ya ha renderizado el
       final), se borran los estilos inline para que la transición de
       Vue de salida mande con sus clases. */
    const limpiar = (animacion as { clearProps?: (props: string) => void }).clearProps
    if (typeof limpiar === 'function') limpiar.call(animacion, 'opacity,transform')
  }
}

if (typeof window !== 'undefined') {
  // Las fuentes e imágenes pueden mover el layout tras el primer pintado.
  window.addEventListener('load', () => ScrollTrigger.refresh())
}
