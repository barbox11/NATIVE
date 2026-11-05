<script setup lang="ts">
import { watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'

const route = useRoute()

/**
 * Explorar el mapa vive en un alto fijo de aplicación; la portada y las fichas
 * de ruta son documentos que hacen scroll. El alto del body se decide aquí para
 * que el cambio de clase no dependa del orden de montaje de las vistas.
 */
watch(
  () => route.name,
  (name) => {
    document.body.classList.toggle('page-scroll', name === 'rutas' || name === 'ruta')
  },
  { immediate: true },
)
</script>

<template>
  <RouterView />
</template>
