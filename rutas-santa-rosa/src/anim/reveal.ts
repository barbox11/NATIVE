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

if (typeof window !== 'undefined') {
  // Las fuentes e imágenes pueden mover el layout tras el primer pintado.
  window.addEventListener('load', () => ScrollTrigger.refresh())
}
