<script setup lang="ts">
/**
 * Foto real de una ruta. Se usa en la cabecera de la ficha de ruta en lugar
 * de la ilustración SVG cuando hay una foto disponible; de lo contrario se
 * sigue mostrando RouteArt (fallback).
 */
const props = withDefaults(
  defineProps<{
    foto: {
      src: string
      alt: string
      autor: string
      licencia: string
      licenciaUrl: string
      fuente: string
      pagina: string
    }
  }>(),
  {},
)
</script>

<template>
  <img :src="foto.src" :alt="foto.alt" loading="lazy" decoding="async" class="route-foto__img" />
</template>

<style scoped>
.route-foto__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
</style>
