<script setup lang="ts">
import { computed } from 'vue'
import {
  ArrowUpRight,
  Bookmark,
  Clock,
  MessageCircle,
  Mountain,
  Navigation,
  Route as RouteIcon,
  Share2,
  WifiOff,
  X,
} from '@lucide/vue'
import StarRating from '@/components/ui/StarRating.vue'
import { CATEGORY_META } from '@/data/categories'
import type { Place } from '@/types'
import { DIFFICULTY_LABEL, formatDuration, formatKm } from '@/utils/format'

const props = defineProps<{
  place: Place
  index: number
  saved: boolean
  distanceKm: number
  /** Ruta completa a la que pertenece el lugar, si forma parte de una. */
  route?: { slug: string; name: string; stops: number }
  /** Entradas de la comunidad registradas en este lugar. */
  entries?: number
}>()

const emit = defineEmits<{
  close: []
  save: [id: string]
  share: [id: string]
  open: [id: string]
}>()

const meta = computed(() => CATEGORY_META[props.place.category])
const number = computed(() => String(props.index).padStart(2, '0'))
</script>

<template>
  <article class="spot" :style="{ '--cat': meta.color, '--cat-ink': meta.ink }">
    <div class="spot__scene" :style="{ backgroundImage: meta.scene }">
      <svg class="spot__glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" v-html="meta.iconSvg" />
      <div class="spot__scene-top">
        <span class="spot__badge">
          <span class="spot__no">{{ number }}</span>
          {{ meta.short }}
        </span>
        <button type="button" class="spot__close" aria-label="Cerrar ficha" @click="emit('close')">
          <X aria-hidden="true" />
        </button>
      </div>
      <p class="spot__coords">
        {{ place.lat.toFixed(4) }}° · {{ place.lng.toFixed(4) }}°
      </p>
    </div>

    <div class="spot__body">
      <h2 class="spot__title">{{ place.name }}</h2>

      <div class="spot__meta">
        <StarRating :value="place.rating" :count="place.reviews" />
        <span class="spot__dot" aria-hidden="true"></span>
        <span class="spot__diff">{{ DIFFICULTY_LABEL[place.difficulty] }}</span>
        <span v-if="place.noSignal" class="spot__signal">
          <WifiOff aria-hidden="true" />
          Sin señal
        </span>
      </div>

      <p class="spot__desc">{{ place.description }}</p>

      <dl class="spot__stats">
        <div>
          <dt><Navigation aria-hidden="true" />Distancia</dt>
          <dd>{{ formatKm(distanceKm) }}</dd>
        </div>
        <div>
          <dt><Mountain aria-hidden="true" />Desnivel</dt>
          <dd>{{ place.elevationGainM }} m</dd>
        </div>
        <div>
          <dt><Clock aria-hidden="true" />Duración</dt>
          <dd>{{ formatDuration(place.durationMin) }}</dd>
        </div>
      </dl>

      <RouterLink v-if="route" :to="`/rutas/${route.slug}`" class="spot__route">
        <RouteIcon aria-hidden="true" />
        <span class="spot__route-text">
          <span class="spot__route-kicker">Parte de la ruta</span>
          <span class="spot__route-name">{{ route.name }}</span>
        </span>
        <span class="spot__route-go">
          Ver recorrido
          <ArrowUpRight aria-hidden="true" />
        </span>
      </RouterLink>

      <RouterLink :to="`/comunidad?lugar=${place.id}`" class="spot__entries">
        <MessageCircle aria-hidden="true" />
        <span>
          {{ entries ?? 0 }}
          {{ (entries ?? 0) === 1 ? 'entrada aquí' : 'entradas aquí' }}
        </span>
        <ArrowUpRight aria-hidden="true" />
      </RouterLink>

      <div class="spot__actions">
        <button type="button" class="spot__cta" @click="emit('open', place.id)">
          Ver detalle
          <ArrowUpRight aria-hidden="true" />
        </button>
        <button
          type="button"
          class="spot__icon"
          :class="{ 'is-saved': saved }"
          :aria-pressed="saved"
          :aria-label="saved ? 'Quitar de guardados' : 'Guardar en favoritos'"
          @click="emit('save', place.id)"
        >
          <Bookmark aria-hidden="true" :fill="saved ? 'currentColor' : 'none'" />
        </button>
        <button
          type="button"
          class="spot__icon"
          aria-label="Compartir lugar"
          @click="emit('share', place.id)"
        >
          <Share2 aria-hidden="true" />
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.spot {
  display: flex;
  flex-direction: column;
  width: 100%;
  overflow: hidden;
  border: 1px solid var(--color-line-strong);
  border-radius: 20px;
  background: var(--color-card);
  box-shadow:
    0 30px 60px -34px rgba(35, 35, 35, 0.85),
    0 2px 8px rgba(35, 35, 35, 0.07);
}

.spot__scene {
  position: relative;
  height: 84px;
  padding: 10px 12px;
  color: #fff;
  isolation: isolate;
}

.spot__scene::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    radial-gradient(circle at 82% 12%, rgba(255, 255, 255, 0.3), transparent 46%),
    repeating-radial-gradient(
      circle at 18% 130%,
      transparent 0 11px,
      rgba(255, 255, 255, 0.16) 11px 12px
    );
}

.spot__glyph {
  position: absolute;
  right: 14px;
  bottom: -18px;
  width: 96px;
  height: 96px;
  opacity: 0.28;
  /* Decorativo: nunca debe interceptar clics (tapaba la X de cerrar). */
  pointer-events: none;
}

.spot__scene-top {
  position: relative;
  /* Por encima del glifo decorativo, que es absoluto y pintaría encima. */
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.spot__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px 3px 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.22);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  backdrop-filter: blur(4px);
}

.spot__no {
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  color: var(--cat-ink);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0;
  font-variant-numeric: tabular-nums;
}

.spot__close {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex: none;
  border: 0;
  border-radius: 999px;
  background: rgba(12, 24, 16, 0.28);
  color: #fff;
  transition:
    background 0.15s ease-out,
    transform 0.15s ease-out;
}

.spot__close:active {
  transform: scale(0.97);
}

@media (hover: hover) and (pointer: fine) {
  .spot__close:hover {
    background: rgba(12, 24, 16, 0.5);
  }
}

.spot__close svg {
  width: 14px;
  height: 14px;
}

.spot__coords {
  position: absolute;
  left: 12px;
  bottom: 8px;
  font-family: var(--font-mono);
  font-size: var(--fs-9);
  font-weight: 400;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
  color: rgba(255, 255, 255, 0.85);
}

.spot__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px 14px;
}

.spot__title {
  font-size: var(--fs-18);
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.spot__meta {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  font-size: var(--fs-11);
  color: var(--color-ink-soft);
}

.spot__dot {
  width: 3px;
  height: 3px;
  border-radius: 999px;
  background: var(--color-line-strong);
}

.spot__diff {
  font-weight: 600;
}

.spot__signal {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border-radius: 6px;
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-clay);
  background: var(--color-clay-soft);
}

.spot__signal svg {
  width: 10px;
  height: 10px;
}

.spot__desc {
  font-size: var(--fs-13);
  line-height: 1.45;
  color: var(--color-ink-mute);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.spot__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin: 2px 0 0;
}

.spot__stats > div {
  padding: 7px 8px;
  border-radius: 11px;
  background: var(--color-paper);
  border: 1px solid var(--color-line);
}

.spot__stats dt {
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.spot__stats dt svg {
  width: 10px;
  height: 10px;
}

.spot__stats dd {
  margin: 3px 0 0;
  font-family: var(--font-mono);
  font-size: var(--fs-13);
  font-weight: 600;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: var(--color-ink);
}

.spot__route {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 2px;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--color-moss) 28%, var(--color-line));
  border-radius: 12px;
  background: var(--color-moss-soft);
  color: var(--color-ink);
  transition:
    border-color 0.15s var(--ease-out),
    background 0.15s var(--ease-out),
    transform 0.16s var(--ease-out);
}

.spot__route:active {
  transform: scale(0.98);
}

.spot__route:hover {
  border-color: var(--color-moss);
  background: color-mix(in srgb, var(--color-moss-soft) 72%, var(--color-card));
}

.spot__route > svg {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--color-moss-dark);
}

.spot__route-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}

.spot__route-kicker {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.spot__route-name {
  font-size: var(--fs-13);
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.spot__route-go {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
  flex: none;
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-moss-dark);
}

.spot__route-go svg {
  width: 13px;
  height: 13px;
}

.spot__actions {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
}

.spot__entries {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: 34px;
  padding: 0 11px;
  border: 1px dashed color-mix(in srgb, var(--color-river) 42%, var(--color-line));
  border-radius: 11px;
  background: color-mix(in srgb, var(--color-river) 6%, transparent);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-soft);
  text-decoration: none;
  transition:
    border-color 0.15s ease,
    color 0.15s ease;
}

.spot__entries:hover {
  border-color: var(--color-river);
  color: var(--color-river);
}

.spot__entries svg {
  width: 13px;
  height: 13px;
  flex: none;
  color: var(--color-river);
}

.spot__entries svg:last-child {
  margin-left: auto;
}

.spot__cta {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  border: 0;
  border-radius: 12px;
  background: var(--color-ink);
  color: var(--color-paper);
  font-size: var(--fs-13);
  font-weight: 600;
  transition:
    background 0.15s var(--ease-out),
    transform 0.16s var(--ease-out);
}

.spot__cta:active {
  transform: scale(0.97);
}

@media (hover: hover) and (pointer: fine) {
  .spot__cta:hover {
    background: var(--color-moss-dark);
  }
}

.spot__cta svg {
  width: 15px;
  height: 15px;
}

.spot__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 1px solid var(--color-line);
  border-radius: 12px;
  background: var(--color-card);
  color: var(--color-ink-soft);
  transition:
    color 0.15s var(--ease-out),
    border-color 0.15s var(--ease-out),
    background 0.15s var(--ease-out),
    transform 0.16s var(--ease-out);
}

.spot__icon:active {
  transform: scale(0.97);
}

.spot__icon:hover {
  border-color: var(--color-line-strong);
  color: var(--color-ink);
}

.spot__icon.is-saved {
  color: var(--color-amber-ink);
  background: var(--color-amber-soft);
  border-color: color-mix(in srgb, var(--color-amber) 34%, transparent);
}

.spot__icon svg {
  width: 16px;
  height: 16px;
}

@media (max-width: 1023px) {
  .spot__scene {
    height: 62px;
  }

  .spot__glyph {
    width: 72px;
    height: 72px;
    bottom: -16px;
  }

  .spot__desc {
    display: none;
  }

  .spot__body {
    gap: 6px;
    padding: 10px 12px 12px;
  }

  .spot__title {
    font-size: var(--fs-18);
  }

  .spot__stats > div {
    padding: 6px 7px;
  }

  .spot__stats dd {
    font-size: var(--fs-13);
  }

  .spot__cta,
  .spot__icon {
    height: 38px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .spot__close:active,
  .spot__cta:active,
  .spot__icon:active,
  .spot__route:active {
    transform: none;
  }
}
</style>
