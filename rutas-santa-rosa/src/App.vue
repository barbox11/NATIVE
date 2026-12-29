<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import OfflineBanner from '@/components/ui/OfflineBanner.vue'
import SocialNav from '@/components/social/SocialNav.vue'
import UpdatePrompt from '@/components/ui/UpdatePrompt.vue'
import { useSesionStore } from '@/stores/sesion'
import { completarRevealsActivos, refreshReveals } from '@/anim/reveal'
import {
  asignarNombreTransicion,
  completarAnimacionesCSS,
  esActivacionSimple,
  iniciarViewTransition,
  nombreCompartidoParaDestino,
  puedeUsarViewTransition,
} from '@/anim/transiciones'

const route = useRoute()
const router = useRouter()

/* Mientras la API de vistas anima el cambio, el <Transition> de Vue se
   apaga (sin nombre = sin clases) para no duplicar el crossfade. En
   navegadores sin API, con movimiento reducido y en los push
   programáticos manda ese <Transition> (180 ms, opacidad). */
const enViewTransition = ref(false)

/* Arranca la sesión real (Supabase Auth). Si no hay configuración, la app
   sigue en modo local sin cambiar nada de lo que había. */
onMounted(() => {
  useSesionStore().iniciar()
  document.addEventListener('click', manejarClic, true)
})

/* Al desmontar la raíz se suelta el listener de Auth (sin fugas). */
onBeforeUnmount(() => {
  useSesionStore().detener()
  document.removeEventListener('click', manejarClic, true)
})

/**
 * Explorar el mapa vive en un alto fijo de aplicación; la portada, las fichas
 * de ruta y el cuaderno son documentos que hacen scroll. El alto del body se
 * decide con los metadatos de cada ruta para que el cambio no dependa del
 * orden de montaje de las vistas.
 */
watch(
  () => route.meta.scrollPage,
  (scrollPage) => {
    document.body.classList.toggle('page-scroll', Boolean(scrollPage))
  },
  { immediate: true },
)

/**
 * Intercepción segura de clics para envolver la navegación en una View
 * Transition (con morph si la tarjeta trae elemento compartido).
 * Solo gobernamos el clic principal sin modificadores sobre enlaces del
 * mismo origen: ctrl/meta/shift, target=_blank, descargas, anclas a la
 * misma página y enlaces externos siguen su camino nativo. Los push
 * programáticos y atrás/adelante no pasan por aquí: reciben el
 * crossfade de respaldo del <Transition name="vista">.
 */
function manejarClic(evento: MouseEvent) {
  if (enViewTransition.value) return
  if (!esActivacionSimple(evento)) return
  if (!puedeUsarViewTransition()) return

  const ancla = (evento.target as Element | null)?.closest?.('a')
  if (!ancla) return
  if (ancla.target && ancla.target !== '_self') return
  if (ancla.hasAttribute('download')) return

  const href = ancla.getAttribute('href')
  if (!href || href.startsWith('#')) return

  let url: URL
  try {
    url = new URL(href, window.location.href)
  } catch {
    return
  }
  if (url.origin !== window.location.origin) return
  /* Misma página (solo cambia el hash o nada): el scroll suave y el
     foco del router hacen su trabajo sin transición. */
  if (url.pathname === window.location.pathname && url.search === window.location.search) {
    return
  }

  const destino = router.resolve(`${url.pathname}${url.search}${url.hash}`)
  if (destino.fullPath === route.fullPath) return

  const nombreCompartido = nombreCompartidoParaDestino(destino.name, destino.params)
  const elementoCompartido = nombreCompartido
    ? (ancla.querySelector<HTMLElement>(`[data-vt="${nombreCompartido}"]`) ??
      ancla.closest('article')?.querySelector<HTMLElement>(`[data-vt="${nombreCompartido}"]`) ??
      null)
    : null

  /* Captura en document: cortamos aquí para que el manejador del
     RouterLink no dispare una segunda navegación. */
  evento.preventDefault()
  evento.stopPropagation()

  enViewTransition.value = true
  const limpiarNombre = elementoCompartido
    ? asignarNombreTransicion(elementoCompartido, nombreCompartido as string)
    : null

  const transicion = iniciarViewTransition(async () => {
    await router.push(`${url.pathname}${url.search}${url.hash}`)
    await nextTick()
    /* La instantánea de llegada debe capturar el estado final: reveals
       ya disparados y animaciones CSS de entrada se completan dentro
       del callback (ver completarRevealsActivos). */
    refreshReveals()
    completarRevealsActivos()
    completarAnimacionesCSS()
    await nextTick()
  })

  if (!transicion) {
    limpiarNombre?.()
    enViewTransition.value = false
    return
  }

  /* finished se resuelve también si el callback falla y la transición
     se salta entera: ahí siempre devolvemos el <Transition> a Vue. */
  transicion.updateCallbackDone.catch(() => {})
  void transicion.finished
    .catch(() => {})
    .finally(() => {
      limpiarNombre?.()
      enViewTransition.value = false
      refreshReveals()
    })
}
</script>

<template>
  <a class="skip-link" href="#contenido">Saltar al contenido</a>
  <RouterView v-slot="{ Component, route: rutaVista }">
    <Transition :name="enViewTransition ? undefined : 'vista'" mode="out-in">
      <component :is="Component" :key="rutaVista.path" />
    </Transition>
  </RouterView>
  <SocialNav />
  <OfflineBanner />
  <UpdatePrompt />
</template>
