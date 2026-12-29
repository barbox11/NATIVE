<script setup lang="ts">
import { computed } from 'vue'
import { Baby, Bookmark, Clock, Dog, Mountain, WifiOff } from '@lucide/vue'
import StarRating from '@/components/ui/StarRating.vue'
import { CATEGORY_META } from '@/data/categories'
import type { Place } from '@/types'
import { formatDuration, formatKm } from '@/utils/format'

const props = defineProps<{
  place: Place
  index: number
  selected: boolean
  saved: boolean
  distanceKm: number
}>()

const emit = defineEmits<{
  select: [id: string]
  'toggle-save': [id: string]
  hover: [id: string | null]
}>()

const meta = computed(() => CATEGORY_META[props.place.category])
const number = computed(() => String(props.index).padStart(2, '0'))
</script>

<template>
  <article
    class="card"
    :class="{ 'is-selected': selected }"
    :style="{ '--cat': meta.color, '--cat-ink': meta.ink }"
    @mouseenter="emit('hover', place.id)"
    @mouseleave="emit('hover', null)"
  >
    <span class="card__tab" aria-hidden="true" />

    <button
      type="button"
      class="card__open"
      :aria-label="`Ver ${place.name}, ${meta.short}, ${formatKm(distanceKm)}`"
      @click="emit('select', place.id)"
    >
      <span class="card__swatch" :style="{ backgroundImage: meta.scene }" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
          v-html="meta.iconSvg"
        />
      </span>

      <span class="card__body">
        <span class="card__top">
          <span class="card__cat">
            <span class="card__no">{{ number }}</span>
            {{ meta.short }}
          </span>
          <span class="card__dist">{{ formatKm(distanceKm) }}</span>
        </span>

        <span class="card__title">{{ place.name }}</span>
        <span class="card__desc">{{ place.description }}</span>

        <span class="card__foot">
          <StarRating :value="place.rating" :count="place.reviews" />
          <span class="card__meta">
            <Clock aria-hidden="true" />
            {{ formatDuration(place.durationMin) }}
          </span>
          <span class="card__meta">
            <Mountain aria-hidden="true" />
            {{ place.elevationGainM }} m
          </span>
          <span v-if="place.kidFriendly || place.petFriendly || place.noSignal" class="card__traits">
            <span v-if="place.kidFriendly" class="card__trait" title="Apto para niños">
              <Baby aria-hidden="true" />
              <span class="sr-only">Apto para niños</span>
            </span>
            <span v-if="place.petFriendly" class="card__trait" title="Apto para mascotas">
              <Dog aria-hidden="true" />
              <span class="sr-only">Apto para mascotas</span>
            </span>
            <span v-if="place.noSignal" class="card__trait" title="Zona sin señal">
              <WifiOff aria-hidden="true" />
              <span class="sr-only">Zona sin señal</span>
            </span>
          </span>
        </span>
      </span>
    </button>

    <button
      type="button"
      class="card__save"
      :class="{ 'is-saved': saved }"
      :aria-pressed="saved"
      :aria-label="saved ? `Quitar ${place.name} de guardados` : `Guardar ${place.name}`"
      @click="emit('toggle-save', place.id)"
    >
      <Bookmark aria-hidden="true" :fill="saved ? 'currentColor' : 'none'" />
    </button>
  </article>
</template>

<style scoped>
.card {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
  transition:
    border-color 0.18s var(--ease-out),
    transform 0.2s var(--ease-out),
    box-shadow 0.2s var(--ease-out);
}

/* Pestaña de color: como el lomo de una ficha de archivo */
.card__tab {
  position: absolute;
  top: 14px;
  bottom: 14px;
  left: 0;
  z-index: 2;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--cat);
  opacity: 0.32;
  transition:
    opacity 0.2s ease,
    top 0.2s ease,
    bottom 0.2s ease;
}

@media (hover: hover) and (pointer: fine) {
  .card:hover {
    border-color: var(--color-line-strong);
    transform: translateY(-2px);
    box-shadow: 0 14px 28px -22px rgba(35, 35, 35, 0.9);
  }

  .card:hover .card__swatch svg {
    transform: scale(1.08);
  }

  .card:hover .card__tab {
    top: 8px;
    bottom: 8px;
    opacity: 1;
  }
}

.card.is-selected {
  border-color: var(--cat);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--cat) 14%, transparent);
}

.card.is-selected .card__tab {
  top: 0;
  bottom: 0;
  border-radius: 0;
  opacity: 1;
}

.card__open {
  display: grid;
  grid-template-columns: 54px minmax(0, 1fr);
  gap: 11px;
  align-items: start;
  width: 100%;
  padding: 11px 40px 12px 11px;
  border: 0;
  border-radius: 13px;
  background: none;
  text-align: left;
}

.card__swatch {
  position: relative;
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  overflow: hidden;
  border-radius: 11px;
  color: #fff;
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.34),
    inset 0 -10px 18px -12px rgba(0, 0, 0, 0.5);
}

/* Curvas de nivel: textura de carta topográfica */
.card__swatch::before {
  content: '';
  position: absolute;
  inset: -30%;
  background: repeating-radial-gradient(
    circle at 118% 128%,
    transparent 0 7px,
    rgba(255, 255, 255, 0.22) 7px 8px
  );
  opacity: 0.85;
  pointer-events: none;
}

.card__swatch::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 26% 16%, rgba(255, 255, 255, 0.34), transparent 58%);
  pointer-events: none;
}

.card__swatch svg {
  position: relative;
  z-index: 1;
  width: 23px;
  height: 23px;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.25));
  transition: transform 0.2s var(--ease-out);
}

.card__body {
  display: block;
  min-width: 0;
}

.card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 3px;
}

.card__cat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--cat-ink);
}

.card__no {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0;
  padding: 0 4px;
  border-radius: 4px;
  color: #fff;
  background: var(--cat-ink);
  font-variant-numeric: tabular-nums;
}

.card__dist {
  padding: 1px 7px;
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
  color: var(--cat-ink);
  background: color-mix(in srgb, var(--cat) 11%, transparent);
}

.card__title {
  display: block;
  font-family: var(--font-display);
  font-size: var(--fs-16);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.01em;
  color: var(--color-ink);
}

.card__desc {
  display: -webkit-box;
  margin-top: 4px;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: var(--fs-13);
  line-height: 1.4;
  color: var(--color-ink-mute);
}

.card__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 9px;
  margin-top: 8px;
  font-size: var(--fs-11);
  color: var(--color-ink-soft);
}

.card__meta {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.card__meta svg {
  width: 12px;
  height: 12px;
  color: var(--color-ink-mute);
}

.card__trait {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border: 1px solid var(--color-line);
  border-radius: 6px;
  color: var(--color-ink-soft);
  background: var(--color-paper);
}

.card__trait svg {
  width: 12px;
  height: 12px;
}

/* Los rasgos viajan juntos: si no caben, bajan como bloque. */
.card__traits {
  display: inline-flex;
  flex: none;
  gap: 4px;
  margin-left: auto;
  padding-left: 2px;
}

.card__save {
  position: absolute;
  top: 9px;
  right: 9px;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--color-ink-mute);
  transition:
    color 0.15s var(--ease-out),
    background 0.15s var(--ease-out),
    border-color 0.15s var(--ease-out),
    transform 0.16s var(--ease-out);
}

.card__save:active {
  transform: scale(0.97);
}

.card__save:hover {
  border-color: var(--color-line);
  background: var(--color-paper);
  color: var(--color-ink);
}

.card__save.is-saved {
  color: var(--color-amber-ink);
  background: var(--color-amber-soft);
  border-color: color-mix(in srgb, var(--color-amber) 30%, transparent);
}

.card__save svg {
  width: 15px;
  height: 15px;
}

/* En móvil el pie de la tarjeta va más apretado para que quepa en una línea */
@media (max-width: 1023px) {
  .card__foot {
    gap: 3px 7px;
  }

  .card__trait {
    width: 18px;
    height: 18px;
  }

  .card__trait svg {
    width: 11px;
    height: 11px;
  }

  .card__traits {
    gap: 3px;
    padding-left: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .card:hover,
  .card:hover .card__swatch svg,
  .card__save:active {
    transform: none;
  }
}
</style>
