<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Search, X } from '@lucide/vue'

const model = defineModel<string>({ required: true })
const input = ref<HTMLInputElement | null>(null)

function clear() {
  model.value = ''
  input.value?.focus()
}

function onKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  const typing =
    target?.tagName === 'INPUT' ||
    target?.tagName === 'TEXTAREA' ||
    target?.isContentEditable === true

  if (event.key === '/' && !typing) {
    event.preventDefault()
    input.value?.focus()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="search">
    <Search class="search__icon" aria-hidden="true" />
    <label class="sr-only" for="place-search">Buscar un lugar por nombre</label>
    <input
      id="place-search"
      ref="input"
      v-model="model"
      class="search__input"
      type="search"
      placeholder="Buscar sendero, río o finca…"
      autocomplete="off"
      enterkeyhint="search"
    />
    <button
      v-if="model"
      class="search__clear"
      type="button"
      aria-label="Borrar búsqueda"
      @click="clear"
    >
      <X aria-hidden="true" />
    </button>
    <kbd v-else class="search__hint" aria-hidden="true">/</kbd>
  </div>
</template>

<style scoped>
.search {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 46px;
  padding: 0 10px 0 14px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, var(--color-paper) 55%, transparent),
    0 1px 2px rgba(35, 35, 35, 0.04);
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.search:focus-within {
  border-color: var(--color-moss);
  box-shadow:
    0 0 0 4px rgba(7, 128, 128, 0.12),
    inset 0 1px 0 color-mix(in srgb, var(--color-paper) 55%, transparent);
}

.search__icon {
  width: 17px;
  height: 17px;
  flex: none;
  color: var(--color-ink-mute);
}

.search__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: 0;
  background: transparent;
  font-size: var(--fs-13);
  font-weight: 500;
}

@media (max-width: 899px) {
  .search__input {
    font-size: var(--fs-16);
  }
}

.search__input::placeholder {
  color: var(--color-ink-mute);
  font-weight: 400;
}

.search__input::-webkit-search-cancel-button {
  display: none;
}

.search__hint {
  flex: none;
  padding: 1px 6px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  color: var(--color-ink-mute);
  background: var(--color-paper-2);
  border: 1px solid var(--color-line);
  border-radius: 6px;
}

.search__clear {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: none;
  border: 0;
  border-radius: 999px;
  color: var(--color-ink-soft);
  background: var(--color-paper-2);
  transition: background 0.15s ease;
}

.search__clear:hover {
  background: var(--color-line);
}

.search__clear svg {
  width: 14px;
  height: 14px;
}
</style>
