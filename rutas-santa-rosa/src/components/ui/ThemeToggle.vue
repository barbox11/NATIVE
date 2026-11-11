<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue'
import { useTheme } from '@/composables/useTheme'

withDefaults(defineProps<{ overlay?: boolean }>(), { overlay: false })

const { theme, toggleTheme } = useTheme()
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :class="{ 'theme-toggle--overlay': overlay }"
    :aria-label="theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
    :aria-pressed="theme === 'dark'"
    :title="theme === 'dark' ? 'Tema claro' : 'Tema oscuro'"
    @click="toggleTheme"
  >
    <Sun v-if="theme === 'dark'" class="theme-toggle__icon" aria-hidden="true" />
    <Moon v-else class="theme-toggle__icon" aria-hidden="true" />
  </button>
</template>

<style scoped>
.theme-toggle {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  padding: 0;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink-soft);
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.theme-toggle:hover {
  border-color: var(--color-ink);
  background: var(--color-paper-2);
  color: var(--color-ink);
}

.theme-toggle__icon {
  width: 16px;
  height: 16px;
  stroke-width: 1.8;
}

.theme-toggle--overlay {
  border-color: var(--color-overlay-line);
  color: var(--color-overlay-ink);
}

.theme-toggle--overlay:hover {
  border-color: var(--color-overlay-ink);
  background: var(--color-overlay-wash);
  color: var(--color-overlay-ink);
}
</style>
