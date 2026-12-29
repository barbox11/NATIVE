<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Layers } from '@lucide/vue'
import { CATEGORY_META, CATEGORY_ORDER, type CategoryId } from '@/data/categories'

defineProps<{
  modelValue: CategoryId | 'todos'
  counts: Record<CategoryId | 'todos', number>
}>()

const emit = defineEmits<{ 'update:modelValue': [value: CategoryId | 'todos'] }>()

function pick(id: CategoryId | 'todos') {
  emit('update:modelValue', id)
}

/* En móvil las categorías se deslizan: desvanecido en el borde hasta el final. */
const strip = ref<HTMLDivElement | null>(null)
const atStart = ref(true)
const atEnd = ref(false)

function syncEdges() {
  const el = strip.value
  if (!el) return
  const max = el.scrollWidth - el.clientWidth
  atStart.value = el.scrollLeft <= 2
  atEnd.value = el.scrollLeft >= max - 2 || max <= 0
}

let observer: ResizeObserver | null = null

onMounted(() => {
  syncEdges()
  observer = new ResizeObserver(syncEdges)
  if (strip.value) observer.observe(strip.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
})
</script>

<template>
  <div
    class="chips-wrap"
    :class="{ 'at-start': atStart, 'at-end': atEnd }"
  >
    <div
      ref="strip"
      class="chips"
      role="group"
      aria-label="Filtrar por categoría"
      @scroll.passive="syncEdges"
    >
      <button
        type="button"
        class="chip"
        :style="{ '--chip': 'var(--color-moss)', '--chip-ink': 'var(--color-moss-dark)' }"
        :class="{ 'chip--active': modelValue === 'todos' }"
        :aria-pressed="modelValue === 'todos'"
        @click="pick('todos')"
      >
        <Layers class="chip__icon" aria-hidden="true" />
        <span>Todos</span>
        <span class="chip__count">{{ counts.todos }}</span>
      </button>

      <button
        v-for="id in CATEGORY_ORDER"
        :key="id"
        type="button"
        class="chip"
        :style="{ '--chip': CATEGORY_META[id].color, '--chip-ink': CATEGORY_META[id].ink }"
        :class="{ 'chip--active': modelValue === id }"
        :aria-pressed="modelValue === id"
        @click="pick(id)"
      >
        <svg
          class="chip__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          v-html="CATEGORY_META[id].iconSvg"
        />
        <span>{{ CATEGORY_META[id].label }}</span>
        <span class="chip__count">{{ counts[id] }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.chips-wrap {
  position: relative;
  min-width: 0;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  padding-bottom: 2px;
  scrollbar-width: none;
  -ms-overflow-style: none;
  overscroll-behavior-x: contain;
}

.chips::-webkit-scrollbar {
  display: none;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  flex: none;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-card);
  color: var(--color-ink-soft);
  font-size: var(--fs-13);
  font-weight: 600;
  white-space: nowrap;
  transition:
    background 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.chip:hover {
  border-color: var(--chip-ink);
  color: var(--chip-ink);
}

.chip:active {
  transform: scale(0.97);
}

.chip--active,
.chip--active:hover {
  background: var(--chip-ink);
  border-color: var(--chip-ink);
  color: #fff;
  box-shadow: 0 8px 16px -10px var(--chip-ink);
}

.chip__icon {
  width: 15px;
  height: 15px;
  flex: none;
  color: var(--chip-ink);
  transition: color 0.18s ease;
}

.chip--active .chip__icon,
.chip:hover .chip__icon {
  color: currentColor;
}

.chip__count {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  opacity: 1;
  font-variant-numeric: tabular-nums;
}

.chip--active .chip__count {
  opacity: 1;
}

/* En móvil los filtros se deslizan en horizontal */
@media (max-width: 1023px) {
  .chips {
    flex-wrap: nowrap;
    padding-right: 16px;
    overflow-x: auto;
    scroll-snap-type: x proximity;
  }

  .chip {
    height: 36px;
    padding: 0 13px;
    scroll-snap-align: start;
  }

  /* Desvanecido lateral: indica que hay más categorías al deslizar */
  .chips-wrap::before,
  .chips-wrap::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 2px;
    z-index: 1;
    width: 26px;
    pointer-events: none;
    transition: opacity 0.22s ease;
  }

  .chips-wrap::before {
    left: 0;
    background: linear-gradient(270deg, transparent, color-mix(in srgb, var(--color-paper) 95%, transparent));
    opacity: 0;
  }

  .chips-wrap::after {
    right: 0;
    background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-paper) 95%, transparent));
  }

  .chips-wrap:not(.at-start)::before {
    opacity: 1;
  }

  .chips-wrap.at-end::after {
    opacity: 0;
  }
}
</style>
