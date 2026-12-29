<script setup lang="ts">
import { CircleAlert, CircleCheck, Info, X } from '@lucide/vue'
import { useToast } from '@/composables/useToast'

const { toasts, dismiss } = useToast()
</script>

<template>
  <TransitionGroup name="toast" tag="div" class="toasts" role="status" aria-live="polite">
    <div v-for="toast in toasts" :key="toast.id" class="toast" :class="`toast--${toast.tone}`">
      <CircleCheck v-if="toast.tone === 'success'" class="toast__icon" aria-hidden="true" />
      <CircleAlert v-else-if="toast.tone === 'error'" class="toast__icon" aria-hidden="true" />
      <Info v-else class="toast__icon" aria-hidden="true" />
      <span class="toast__text">{{ toast.message }}</span>
      <button
        type="button"
        class="toast__close"
        aria-label="Cerrar aviso"
        @click="dismiss(toast.id)"
      >
        <X aria-hidden="true" />
      </button>
    </div>
  </TransitionGroup>
</template>

<style scoped>
.toasts {
  position: absolute;
  top: 14px;
  left: 50%;
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 7px;
  width: min(420px, calc(100% - 28px));
  transform: translateX(-50%);
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 10px 9px 12px;
  border: 1px solid var(--color-line-strong);
  border-radius: 13px;
  background: var(--color-card);
  box-shadow: 0 18px 34px -20px rgba(35, 35, 35, 0.8);
  pointer-events: auto;
}

.toast__icon {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--color-moss);
}

.toast--error .toast__icon {
  color: var(--color-clay);
}

.toast--info .toast__icon {
  color: var(--color-river);
}

.toast__text {
  flex: 1;
  font-size: var(--fs-13);
  font-weight: 500;
  line-height: 1.35;
  color: var(--color-ink);
}

.toast__close {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex: none;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink-mute);
  transition:
    background 0.15s ease-out,
    transform 0.15s ease-out;
}

.toast__close:active {
  transform: scale(0.97);
}

@media (hover: hover) and (pointer: fine) {
  .toast__close:hover {
    background: var(--color-paper-2);
  }
}

.toast__close svg {
  width: 13px;
  height: 13px;
}

@media (max-width: 1023px) {
  .toasts {
    top: auto;
    bottom: calc(var(--sheet-h) + 12px + var(--snav-space));
  }
}

@media (prefers-reduced-motion: reduce) {
  .toast__close {
    transition: none;
  }

  .toast__close:active {
    transform: none;
  }
}
</style>
