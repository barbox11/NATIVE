<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui'
import { RotateCcw, X } from '@lucide/vue'
import { useExploreStore } from '@/stores/explore'
import { DIFFICULTY_LABEL } from '@/utils/format'
import type { Difficulty } from '@/types'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const explore = useExploreStore()
const { difficulty, onlyKid, onlyPet, onlyNoSignal, maxDistance, filtered, activeFilterCount } =
  storeToRefs(explore)

const DIFFICULTIES: Array<Difficulty | 'todas'> = ['todas', 'facil', 'moderada', 'dificil', 'extrema']

function label(value: Difficulty | 'todas') {
  return value === 'todas' ? 'Todas' : DIFFICULTY_LABEL[value]
}

/* El Dialog de Reka aporta lo que antes se hacía a mano en este archivo:
   trampa de foco (WCAG 2.4.3 / 2.1.2), Escape, clic fuera, bloqueo de
   scroll del body y ARIA. Aquí solo queda traducir su cierre al emit. */
function onOpenChange(open: boolean) {
  if (!open) emit('close')
}

/* Foco inicial en el propio panel (tabindex="-1"), como antes, no en el
   primer control: quien abre la hoja conserva su contexto al leerla. */
function onOpenAutoFocus(event: Event) {
  event.preventDefault()
  document.getElementById('filters-panel')?.focus()
}
</script>

<template>
  <DialogRoot :open="props.open" modal @update:open="onOpenChange">
    <DialogPortal>
      <DialogOverlay class="overlay" />
      <DialogContent
        as="section"
        id="filters-panel"
        class="drawer"
        tabindex="-1"
        @open-auto-focus="onOpenAutoFocus"
      >
        <header class="drawer__head">
          <div>
            <p class="drawer__eyebrow">Ajusta la búsqueda</p>
            <DialogTitle class="drawer__title">Filtros del mapa</DialogTitle>
          </div>
          <DialogClose as-child>
            <button type="button" class="drawer__close" aria-label="Cerrar filtros">
              <X aria-hidden="true" />
            </button>
          </DialogClose>
        </header>

        <DialogDescription class="sr-only">
          Dificultad, distancia máxima y compañía para acampar: los cambios se aplican al instante
          sobre la lista de lugares.
        </DialogDescription>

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
          <DialogClose as-child>
            <button type="button" class="drawer__apply">
              Ver {{ filtered.length }} {{ filtered.length === 1 ? 'lugar' : 'lugares' }}
            </button>
          </DialogClose>
        </footer>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
/* Overlay y hoja son los elementos de Reka vestidos con los tokens de la
   casa. La entrada/salida se anima con data-state (open/closed) en vez de
   <Transition> de Vue: Presence de Reka mantiene el nodo hasta que la
   animación de salida termina. El desplazamiento de entrada vive en
   variables para reutilizar la misma clave en lateral y en hoja inferior. */
.overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(29, 29, 29, 0.42);
  backdrop-filter: blur(2px);
}

.overlay[data-state='open'] {
  animation: overlay-in 0.2s ease-out both;
}

.overlay[data-state='closed'] {
  animation: overlay-out 0.2s ease-out both;
}

.drawer {
  --drawer-dx: 28px;
  --drawer-dy: 0px;
  position: fixed;
  top: 0;
  right: 0;
  z-index: 121;
  display: flex;
  flex-direction: column;
  width: min(400px, 100%);
  height: 100%;
  border-left: 1px solid var(--color-line);
  background: var(--color-paper);
  box-shadow: -26px 0 70px -34px rgba(20, 20, 20, 0.7);
  outline: none;
}

.drawer[data-state='open'] {
  animation: drawer-in 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.drawer[data-state='closed'] {
  animation: drawer-out 0.24s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

@keyframes overlay-in {
  from {
    opacity: 0;
  }
}

@keyframes overlay-out {
  to {
    opacity: 0;
  }
}

@keyframes drawer-in {
  from {
    transform: translate(var(--drawer-dx), var(--drawer-dy));
  }
}

@keyframes drawer-out {
  to {
    transform: translate(var(--drawer-dx), var(--drawer-dy));
  }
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
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-ink);
}

.drawer__title {
  margin-top: 3px;
  font-size: var(--fs-22);
  letter-spacing: -0.01em;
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
  font-size: var(--fs-11);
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
  font-size: var(--fs-18);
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
  font-size: var(--fs-13);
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
  font-size: var(--fs-11);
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
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--color-ink);
}

.switch__text small {
  font-size: var(--fs-11);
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
  font-size: var(--fs-13);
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
  font-size: var(--fs-13);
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

@media (max-width: 1023px) {
  .drawer {
    --drawer-dx: 0px;
    --drawer-dy: 32px;
    top: auto;
    bottom: 0;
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
}

@media (prefers-reduced-motion: reduce) {
  .drawer__apply:active {
    transform: none;
  }
}
</style>
