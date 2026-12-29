<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { WifiOff } from '@lucide/vue'

const online = ref(true)

function sync() {
  online.value = navigator.onLine
}

onMounted(() => {
  sync()
  window.addEventListener('online', sync)
  window.addEventListener('offline', sync)
})

onBeforeUnmount(() => {
  window.removeEventListener('online', sync)
  window.removeEventListener('offline', sync)
})
</script>

<template>
  <Transition name="offline">
    <p v-if="!online" class="offline" role="status" aria-live="polite">
      <WifiOff aria-hidden="true" />
      Sin conexión. Las rutas y tus notas siguen disponibles; el mapa puede aparecer incompleto.
    </p>
  </Transition>
</template>

<style scoped>
.offline {
  position: fixed;
  left: 50%;
  bottom: max(16px, env(safe-area-inset-bottom));
  z-index: 90;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 24px);
  padding: 9px 14px;
  border: 1px solid rgba(255, 254, 254, 0.18);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-night) 94%, transparent);
  box-shadow: 0 14px 34px -16px rgba(27, 27, 27, 0.9);
  font-size: var(--fs-11);
  line-height: 1.35;
  color: var(--color-on-dark);
  text-align: center;
  transform: translateX(-50%);
  backdrop-filter: blur(8px);
}

.offline svg {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--color-amber-light);
}

.offline-enter-active,
.offline-leave-active {
  transition:
    opacity 0.22s ease-out,
    transform 0.22s ease-out;
}

.offline-enter-from,
.offline-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}

@media (max-width: 899px) {
  .offline {
    bottom: calc(var(--snav-space) + 12px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .offline-enter-active,
  .offline-leave-active {
    transition: none;
  }
}
</style>
