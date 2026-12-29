<script setup lang="ts">
import { RouterLink } from 'vue-router'

withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })
</script>

<template>
  <RouterLink to="/" class="brand" :class="{ 'brand--compact': compact }" aria-label="NATIVE · inicio">
    <span class="brand__mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <circle cx="16" cy="16" r="12" stroke="currentColor" stroke-width="1.1" opacity="0.35" />
        <circle cx="16" cy="16" r="7.5" stroke="currentColor" stroke-width="1.1" opacity="0.22" />
        <path
          d="M6.5 22.5c3.2-1.4 4.2-4.6 6.4-4.6 2.3 0 3 3.2 5.2 3.2 2.1 0 3-2.2 5.4-3.4"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linecap="round"
        />
        <circle cx="22.6" cy="10.6" r="2.3" fill="currentColor" />
      </svg>
    </span>
    <span class="brand__text">
      <strong>NATIVE</strong>
      <small>Santa Rosa de Cabal</small>
    </span>
  </RouterLink>
</template>

<style scoped>
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  text-decoration: none;
  color: inherit;
}

.brand:hover .brand__mark {
  transform: translateY(-1px);
}

.brand__mark {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 12px;
  color: var(--color-on-dark);
  background: linear-gradient(150deg, #2a2a2a 0%, #232323 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    0 8px 18px -10px rgba(35, 35, 35, 0.9);
  transition: transform 0.18s ease;
}

.brand__mark svg {
  width: 30px;
  height: 30px;
}

.brand__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.brand__text strong {
  font-family: var(--font-display);
  font-size: var(--fs-18);
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.012em;
}

.brand__text small {
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
  white-space: nowrap;
}

/* Versión compacta para la barra flotante del móvil */
.brand--compact {
  gap: 8px;
}

.brand--compact .brand__mark {
  width: 30px;
  height: 30px;
  border-radius: 10px;
}

.brand--compact .brand__mark svg {
  width: 24px;
  height: 24px;
}

.brand--compact .brand__text strong {
  font-size: var(--fs-16);
  letter-spacing: 0.014em;
}

.brand--compact .brand__text small {
  font-size: var(--fs-11);
  letter-spacing: 0.14em;
}

/* En pantallas muy estrechas el subtítulo choca con las acciones de la
   cabecera: se prioriza el nombre de la marca. */
@media (max-width: 420px) {
  .brand__text small {
    display: none;
  }
}
</style>
