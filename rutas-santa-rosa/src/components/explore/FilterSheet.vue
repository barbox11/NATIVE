<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { RotateCcw, X } from '@lucide/vue'
import { useExploreStore } from '@/stores/explore'
import { DIFFICULTY_LABEL } from '@/utils/format'
import type { Difficulty } from '@/types'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const explore = useExploreStore()
const { difficulty, onlyKid, onlyPet, onlyNoSignal, maxDistance, filtered, activeFilterCount } =
  storeToRefs(explore)

const panel = ref<HTMLElement | null>(null)

const DIFFICULTIES: Array<Difficulty | 'todas'> = ['todas', 'facil', 'moderada', 'dificil', 'extrema']

function label(value: Difficulty | 'todas') {
  return value === 'todas' ? 'Todas' : DIFFICULTY_LABEL[value]
}

/* Trampa de foco: el Tab queda dentro del diálogo mientras esté abierto
   (WCAG 2.4.3 / 2.1.2) y Escape lo cierra desde cualquier punto. */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function focusables(): HTMLElement[] {
  return panel.value ? Array.from(panel.value.querySelectorAll<HTMLElement>(FOCUSABLE)) : []
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
    return
  }
  if (event.key !== 'Tab') return

  const items = focusables()
  if (!items.length) {
    event.preventDefault()
    panel.value?.focus()
    return
  }
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  const inside = active instanceof Node && panel.value?.contains(active) === true

  if (!inside) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
    return
  }
  if (event.shiftKey && (active === first || active === panel.value)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (active === last || active === panel.value)) {
    event.preventDefault()
    first.focus()
  }
}

let previousOverflow = ''
let previousActiveElement: HTMLElement | null = null

watch(
  () => props.open,
  async (open) => {
    if (open) {
      previousOverflow = document.body.style.overflow
      previousActiveElement = document.activeElement instanceof HTMLElement ? document.activeElement : null
      document.body.style.overflow = 'hidden'
      await nextTick()
      panel.value?.focus()
      window.addEventListener('keydown', onKeydown, true)
    } else {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeydown, true)
      /* El foco vuelve al control que abrió la hoja. */
      previousActiveElement?.focus()
      previousActiveElement = null
    }
  },
)

onBeforeUnmount(() => {
  document.body.style.overflow = previousOverflow
  window.removeEventListener('keydown', onKeydown, true)
  previousActiveElement?.focus()
  previousActiveElement = null
})
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="overlay" @click.self="emit('close')">
        <Transition name="drawer" appear>
          <section
            ref="panel"
            id="filters-panel"
            class="drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="filters-title"
            tabindex="-1"
          >
            <header class="drawer__head">
              <div>
                <p class="drawer__eyebrow">Ajusta la búsqueda</p>
                <h2 id="filters-title">Filtros del mapa</h2>
              </div>
              <button type="button" class="drawer__close" aria-label="Cerrar filtros" @click="emit('close')">
                <X aria-hidden="true" />
              </button>
            </header>

            <div class="drawer__body scroll-area">
              <fieldset class="group">
                <legend class="group__label">Dificultad</legend>
                <div class="segmented">
                  <button
                    v-for="value in DIFFICULTIES"
                    :key="value"
                    type="button"
                    class="segmented__item"
                    :class="{ 'is-active': difficulty === value }"
                    :aria-pressed="difficulty === value"
                    @click="difficulty = value"
                  >
                    {{ label(value) }}
                  </button>
                </div>
              </fieldset>

              <div class="group">
                <div class="group__row">
                  <label class="group__label" for="distance-range">Distancia máxima</label>
                  <output class="group__value" for="distance-range">{{ maxDistance }} km</output>
                </div>
                <input
                  id="distance-range"
                  v-model.number="maxDistance"
                  class="range"
                  type="range"
                  min="1"
                  max="30"
                  step="1"
                  :style="{ '--pct': `${((maxDistance - 1) / 29) * 100}%` }"
                />
                <div class="range__scale" aria-hidden="true">
                  <span>1 km</span>
                  <span>30 km</span>
                </div>
              </div>

              <fieldset class="group">
                <legend class="group__label">¿Con quién vas?</legend>

                <label class="switch">
                  <span class="switch__text">
                    <strong>Apto para niños</strong>
                    <small>Caminos cortos y seguros en familia</small>
                  </span>
                  <input v-model="onlyKid" type="checkbox" class="switch__input" />
                  <span class="switch__track" aria-hidden="true"><span class="switch__thumb" /></span>
                </label>

                <label class="switch">
                  <span class="switch__text">
                    <strong>Apto para mascotas</strong>
                    <small>Lugares donde puede entrar tu perro</small>
                  </span>
                  <input v-model="onlyPet" type="checkbox" class="switch__input" />
                  <span class="switch__track" aria-hidden="true"><span class="switch__thumb" /></span>
                </label>

                <label class="switch">
                  <span class="switch__text">
                    <strong>Zona sin señal</strong>
                    <small>Para desconectarte de verdad</small>
                  </span>
                  <input v-model="onlyNoSignal" type="checkbox" class="switch__input" />
                  <span class="switch__track" aria-hidden="true"><span class="switch__thumb" /></span>
                </label>
              </fieldset>
            </div>

            <footer class="drawer__foot">
              <button
                type="button"
                class="drawer__reset"
                :disabled="activeFilterCount === 0"
                @click="explore.clearFilters()"
              >
                <RotateCcw aria-hidden="true" />
                Limpiar
              </button>
              <button type="button" class="drawer__apply" @click="emit('close')">
                Ver {{ filtered.length }} {{ filtered.length === 1 ? 'lugar' : 'lugares' }}
              </button>
            </footer>
          </section>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  justify-content: flex-end;
  background: rgba(29, 29, 29, 0.42);
  backdrop-filter: blur(2px);
}

.drawer {
  display: flex;
  flex-direction: column;
  width: min(400px, 100%);
  height: 100%;
  border-left: 1px solid var(--color-line);
  background: var(--color-paper);
  box-shadow: -26px 0 70px -34px rgba(20, 20, 20, 0.7);
  outline: none;
}

.drawer__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 20px 14px;
  border-bottom: 1px solid var(--color-line);
}

.drawer__eyebrow {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--color-moss-ink);
}

.drawer__head h2 {
  margin-top: 3px;
  font-size: 22px;
  letter-spacing: -0.025em;
}

.drawer__close {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--color-card);
  color: var(--color-ink-soft);
}

.drawer__close:hover {
  background: var(--color-paper-2);
  color: var(--color-ink);
}

.drawer__close svg {
  width: 15px;
  height: 15px;
}

.drawer__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.group {
  display: block;
  margin: 0;
  padding: 0;
  border: 0;
}

.group__label {
  display: block;
  padding: 0;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.group__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.group__value {
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 600;
  color: var(--color-moss-ink);
  font-variant-numeric: tabular-nums;
}

.segmented {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 9px;
  padding: 4px;
  border: 1px solid var(--color-line);
  border-radius: 13px;
  background: var(--color-card);
}

.segmented__item {
  flex: 1 1 auto;
  min-width: 62px;
  height: 32px;
  padding: 0 8px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-ink-soft);
  transition:
    background 0.16s ease,
    color 0.16s ease;
}

.segmented__item:hover {
  background: var(--color-paper-2);
}

.segmented__item.is-active {
  background: var(--color-ink);
  color: var(--color-paper);
}

.range {
  width: 100%;
  margin: 14px 0 0;
  appearance: none;
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--color-moss) 0%,
    var(--color-moss) var(--pct),
    var(--color-line) var(--pct),
    var(--color-line) 100%
  );
  cursor: pointer;
}

.range::-webkit-slider-thumb {
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  border: 3px solid var(--color-card);
  background: var(--color-moss);
  box-shadow: 0 2px 8px rgba(35, 35, 35, 0.35);
}

.range::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 999px;
  border: 3px solid var(--color-card);
  background: var(--color-moss);
}

@media (max-width: 480px) {
  /* Amplía el objetivo táctil sin engordar la pista visible. */
  .range {
    box-sizing: content-box;
    padding: 18px 0;
    background-clip: content-box;
    background-origin: content-box;
  }
}

.range__scale {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 10.5px;
  color: var(--color-ink-mute);
  font-variant-numeric: tabular-nums;
}

.switch {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 9px;
  padding: 10px 12px;
  border: 1px solid var(--color-line);
  border-radius: 13px;
  background: var(--color-card);
  cursor: pointer;
  transition: border-color 0.16s ease-out;
}

.switch:hover {
  border-color: var(--color-line-strong);
}

.switch__text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: 1;
  min-width: 0;
}

.switch__text strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-ink);
}

.switch__text small {
  font-size: 11px;
  color: var(--color-ink-mute);
}

.switch__input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.switch__track {
  position: relative;
  width: 42px;
  height: 24px;
  flex: none;
  border-radius: 999px;
  background: var(--color-line);
  transition: background 0.18s ease-out;
}

.switch__thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: var(--color-inverse-surface);
  box-shadow: 0 1px 4px rgba(35, 35, 35, 0.3);
  transition: transform 0.18s ease-out;
}

.switch__input:checked + .switch__track {
  background: var(--color-moss);
}

.switch__input:checked + .switch__track .switch__thumb {
  transform: translateX(18px);
}

.switch__input:focus-visible + .switch__track {
  outline: 2px solid var(--color-moss);
  outline-offset: 2px;
}

.drawer__foot {
  display: flex;
  gap: 8px;
  padding: 12px 16px calc(14px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--color-line);
  background: var(--color-paper-2);
}

.drawer__reset {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 44px;
  padding: 0 16px;
  border: 1px solid var(--color-line-strong);
  border-radius: 12px;
  background: transparent;
  color: var(--color-ink-soft);
  font-size: 13px;
  font-weight: 600;
}

.drawer__reset:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.drawer__reset svg {
  width: 14px;
  height: 14px;
}

.drawer__apply {
  flex: 1;
  height: 44px;
  border: 0;
  border-radius: 12px;
  background: var(--color-ink);
  color: var(--color-paper);
  font-size: 13.5px;
  font-weight: 600;
  transition:
    background 0.15s ease-out,
    transform 0.15s ease-out;
}

.drawer__apply:active {
  transform: scale(0.97);
}

@media (hover: hover) and (pointer: fine) {
  .drawer__apply:hover {
    background: var(--color-moss-dark);
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease-out;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.drawer-enter-active,
.drawer-leave-active {
  transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.drawer-enter-from,
.drawer-leave-to {
  transform: translateX(28px);
}

@media (max-width: 1023px) {
  .overlay {
    align-items: flex-end;
  }

  .drawer {
    width: 100%;
    height: auto;
    max-height: 88svh;
    border-left: 0;
    border-radius: 22px 22px 0 0;
    border-top: 1px solid var(--color-line);
  }

  .drawer__head {
    padding: 16px 16px 12px;
  }

  .drawer__body {
    padding: 14px 16px 20px;
  }

  .drawer-enter-from,
  .drawer-leave-to {
    transform: translateY(32px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .drawer__apply:active {
    transform: none;
  }
}
</style>
