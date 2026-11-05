import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/**
 * Progreso de scroll de un bloque: 0 cuando su borde superior toca el viewport
 * y 1 cuando ya ha salido por arriba. Se usa para el parallax del hero.
 */
export function useScrollProgress(target: Ref<HTMLElement | null>) {
  const progress = ref(0)
  let frame = 0

  function measure() {
    frame = 0
    const node = target.value
    if (!node) return
    const rect = node.getBoundingClientRect()
    progress.value = rect.height
      ? Math.min(1, Math.max(0, -rect.top / rect.height))
      : 0
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(measure)
  }

  onMounted(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    measure()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    if (frame) cancelAnimationFrame(frame)
  })

  return progress
}
