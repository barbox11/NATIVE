<script setup lang="ts">
import { ref, watch } from 'vue'
import { RefreshCw, X } from '@lucide/vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'

const { needRefresh, updateServiceWorker } = useRegisterSW({ immediate: true })
const dismissed = ref(false)
const updating = ref(false)

watch(needRefresh, (value) => {
  if (value) dismissed.value = false
})

async function update() {
  updating.value = true
  await updateServiceWorker(true)
}
</script>

<template>
  <Transition name="update">
    <aside
      v-if="needRefresh && !dismissed"
      class="update"
      role="status"
      aria-live="polite"
      aria-label="Actualización disponible"
    >
      <span class="update__icon" aria-hidden="true">
        <RefreshCw />
      </span>

      <div class="update__body">
        <strong>Hay una versión nueva.</strong>
        <p>Actualiza para ver las últimas rutas y correcciones.</p>
      </div>

      <div class="update__actions">
        <button type="button" class="update__go" :disabled="updating" @click="update">
          {{ updating ? 'Actualizando…' : 'Actualizar' }}
        </button>
        <button
          type="button"
          class="update__later"
          aria-label="Recordarme más tarde"
          @click="dismissed = true"
        >
          <X aria-hidden="true" />
        </button>
      </div>
    </aside>
  </Transition>
</template>

<style scoped>
.update {
  position: fixed;
  right: max(16px, env(safe-area-inset-right));
  bottom: max(74px, calc(env(safe-area-inset-bottom) + 74px));
  z-index: 95;
  display: flex;
  align-items: flex-start;
  gap: 11px;
  width: min(360px, calc(100% - 32px));
  padding: 13px 13px 13px 14px;
  border: 1px solid rgba(255, 254, 254, 0.18);
  border-radius: 16px;
  background: color-mix(in srgb, var(--color-night) 96%, transparent);
  box-shadow: 0 26px 60px -24px rgba(27, 27, 27, 0.92);
  color: var(--color-on-dark);
  backdrop-filter: blur(12px);
}

.update__icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 999px;
  background: rgba(232, 184, 119, 0.16);
  color: var(--color-amber-light);
}

.update__icon svg {
  width: 15px;
  height: 15px;
}

.update__body {
  flex: 1;
  min-width: 0;
}

.update__body strong {
  display: block;
  font-family: var(--font-display);
  font-size: var(--fs-16);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.01em;
}

.update__body p {
  margin-top: 3px;
  font-size: var(--fs-11);
  line-height: 1.4;
  color: var(--color-night-soft);
}

.update__actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  flex: none;
}

.update__go {
  height: 28px;
  padding: 0 11px;
  border: 0;
  border-radius: 999px;
  background: var(--color-inverse-surface);
  font-size: var(--fs-11);
  font-weight: 700;
  color: var(--color-inverse-ink);
  white-space: nowrap;
  transition:
    background 0.16s ease-out,
    transform 0.16s ease-out;
}

.update__go:active {
  transform: scale(0.97);
}

@media (hover: hover) and (pointer: fine) {
  .update__go:hover {
    background: var(--color-amber-light);
  }
}

.update__go:disabled {
  opacity: 0.6;
}

.update__later {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex: none;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--color-night-mute);
  transition:
    background 0.16s ease-out,
    color 0.16s ease-out,
    transform 0.16s ease-out;
}

.update__later svg {
  width: 13px;
  height: 13px;
}

.update__later:active {
  transform: scale(0.97);
}

@media (hover: hover) and (pointer: fine) {
  .update__later:hover {
    background: rgba(255, 254, 254, 0.1);
    color: var(--color-paper);
  }
}

.update-enter-active,
.update-leave-active {
  transition:
    opacity 0.22s ease-out,
    transform 0.22s ease-out;
}

.update-enter-from,
.update-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

@media (max-width: 520px) {
  .update {
    left: 12px;
    right: 12px;
    bottom: calc(var(--snav-space) + 20px);
    width: auto;
  }

  .update__body p {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .update-enter-active,
  .update-leave-active {
    transition: none;
  }

  .update__go:active,
  .update__later:active {
    transform: none;
  }
}
</style>
