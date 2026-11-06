<script setup lang="ts">
import { watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import OfflineBanner from '@/components/ui/OfflineBanner.vue'
import UpdatePrompt from '@/components/ui/UpdatePrompt.vue'

const route = useRoute()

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
</script>

<template>
  <a class="skip-link" href="#contenido">Saltar al contenido</a>
  <RouterView />
  <OfflineBanner />
  <UpdatePrompt />
</template>
