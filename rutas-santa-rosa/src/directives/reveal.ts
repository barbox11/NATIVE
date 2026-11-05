import type { Directive } from 'vue'

type RevealValue = number | { delay?: number } | undefined

let observer: IntersectionObserver | null = null

function getObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return null

  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // `bottom < 0` cubre los saltos bruscos de scroll: el bloque ya pasó
          // por encima del viewport sin que el observador llegara a verlo.
          if (!entry.isIntersecting && entry.boundingClientRect.bottom >= 0) continue
          entry.target.classList.add('is-revealed')
          observer?.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.12 },
    )
  }

  return observer
}

/**
 * Revela un bloque cuando entra en pantalla. El valor opcional retrasa la
 * animación para construir entradas escalonadas:
 * `v-reveal` o `v-reveal="120"`.
 */
export const reveal: Directive<HTMLElement, RevealValue> = {
  mounted(el, binding) {
    el.classList.add('reveal')

    const delay = typeof binding.value === 'number' ? binding.value : binding.value?.delay
    if (delay) el.style.setProperty('--reveal-delay', `${delay}ms`)

    const instance = getObserver()
    if (!instance) {
      el.classList.add('is-revealed')
      return
    }

    instance.observe(el)
  },
  unmounted(el) {
    observer?.unobserve(el)
  },
}
