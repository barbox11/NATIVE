<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUpRight } from '@lucide/vue'
import ElevationProfile from '@/components/routes/ElevationProfile.vue'
import RouteArt from '@/components/routes/RouteArt.vue'
import ProtectedAreaBadge from '@/components/parks/ProtectedAreaBadge.vue'
import { CATEGORY_META } from '@/data/categories'
import type { TrailRoute } from '@/data/routes'
import { nombreTransicionRuta } from '@/anim/transiciones'
import { DIFFICULTY_LABEL, formatDecimal, formatDuration } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    route: TrailRoute
    index: number
    variant?: 'lead' | 'row' | 'mini'
    flip?: boolean
  }>(),
  { variant: 'row', flip: false },
)

const meta = computed(() => CATEGORY_META[props.route.category])
const number = computed(() => String(props.index).padStart(2, '0'))
const duration = computed(() => props.route.durationLabel ?? formatDuration(props.route.durationMin))
</script>

<template>
  <article
    class="rcard"
    :class="[`rcard--${variant}`, { 'rcard--flip': flip }]"
    :style="{ '--cat': meta.color, '--cat-ink': meta.ink }"
  >
    <RouterLink
      :to="`/rutas/${route.slug}`"
      class="rcard__media"
      :data-vt="nombreTransicionRuta(route.slug)"
      :aria-label="`Abrir la ruta ${route.name}`"
    >
      <span class="rcard__frame">
        <RouteArt :route="route" :quiet="variant === 'mini'" />
      </span>
      <span class="rcard__no">
        <small>Ruta</small>
        {{ number }}
      </span>
      <span class="rcard__cat">
        <span class="rcard__dot" aria-hidden="true" />
        {{ meta.short }}
      </span>
    </RouterLink>

    <div class="rcard__body">
      <p class="rcard__kicker">{{ route.kicker }}</p>

      <ProtectedAreaBadge
        v-if="route.protectedAreaId"
        class="rcard__park"
        :area-id="route.protectedAreaId"
        compact
      />

      <h3 class="rcard__title">
        <RouterLink :to="`/rutas/${route.slug}`">{{ route.name }}</RouterLink>
      </h3>

      <p class="rcard__summary">{{ route.summary }}</p>

      <dl class="rcard__stats">
        <div>
          <dt>Distancia</dt>
          <dd>{{ formatDecimal(route.distanceKm) }}<small>km</small></dd>
        </div>
        <div>
          <dt>Desnivel</dt>
          <dd>+{{ route.elevationGainM }}<small>m</small></dd>
        </div>
        <div>
          <dt>Duración</dt>
          <dd>{{ duration }}</dd>
        </div>
        <div>
          <dt>Dificultad</dt>
          <dd>{{ DIFFICULTY_LABEL[route.difficulty] }}</dd>
        </div>
      </dl>

      <div class="rcard__profile" aria-hidden="true">
        <ElevationProfile
          :samples="route.profile"
          :distance-km="route.distanceKm"
          :color="meta.ink"
          compact
        />
      </div>

      <RouterLink :to="`/rutas/${route.slug}`" class="rcard__cta">
        Abrir ruta
        <ArrowUpRight aria-hidden="true" />
      </RouterLink>
    </div>
  </article>
</template>

<style scoped>
.rcard {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1fr);
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 18px;
  background: var(--color-card);
  transition:
    border-color 0.2s var(--ease-out),
    box-shadow 0.22s var(--ease-out),
    transform 0.22s var(--ease-out);
}

.rcard--flip .rcard__media {
  order: 2;
}

.rcard__park {
  margin-bottom: 7px;
}

.rcard__media {
  position: relative;
  display: block;
  min-height: 300px;
  overflow: hidden;
  background: var(--color-paper-2);
  text-decoration: none;
}

.rcard__frame {
  position: absolute;
  inset: 0;
  display: block;
  transition: transform 0.25s var(--ease-out);
}

/* Magnificación solo con ratón/puntero fino: en táctil el :hover se
   quedaba pegado tras tocar la tarjeta. */
@media (hover: hover) and (pointer: fine) {
  .rcard:hover {
    border-color: var(--color-line-strong);
    transform: translateY(-2px);
    box-shadow: 0 26px 50px -38px rgba(35, 35, 35, 0.85);
  }

  .rcard:hover .rcard__frame {
    transform: scale(1.03);
  }

  .rcard__cta:hover svg {
    transform: translate(2px, -2px);
  }
}

.rcard__no {
  position: absolute;
  left: 16px;
  bottom: 16px;
  display: flex;
  align-items: flex-start;
  gap: 5px;
  padding: 5px 12px 6px;
  border-radius: 10px;
  background: rgba(248, 245, 242, 0.92);
  backdrop-filter: blur(6px);
  font-family: var(--font-display);
  font-size: var(--fs-28);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.01em;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
  box-shadow: 0 10px 24px -18px rgba(35, 35, 35, 0.9);
}

.rcard__no small {
  margin-top: 3px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.rcard__cat {
  position: absolute;
  left: 16px;
  top: 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(248, 245, 242, 0.86);
  backdrop-filter: blur(6px);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--cat-ink);
}

.rcard__dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--cat);
}

.rcard__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 26px 26px 22px;
}

.rcard__kicker {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--cat-ink);
}

.rcard__title {
  font-size: clamp(var(--fs-22), 2.2vw, var(--fs-28));
  line-height: 1.15;
  letter-spacing: -0.02em;
}

.rcard__title a {
  color: var(--color-ink);
  text-decoration: none;
  transition: color 0.16s ease;
}

.rcard__title a:hover {
  color: var(--cat-ink);
}

.rcard__summary {
  max-width: 46ch;
  font-size: var(--fs-13);
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.rcard__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin: 4px 0 0;
  padding: 12px 0;
  border-top: 1px solid var(--color-line);
  border-bottom: 1px solid var(--color-line);
}

.rcard__stats div {
  min-width: 0;
}

.rcard__stats dt {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.rcard__stats dd {
  margin: 4px 0 0;
  font-family: var(--font-mono);
  font-size: var(--fs-16);
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.rcard__stats dd small {
  font-size: 0.7em;
  font-weight: 500;
  color: var(--color-ink-mute);
}

.rcard--mini .rcard__stats dd {
  font-size: var(--fs-13);
}

.rcard__profile {
  height: 44px;
  margin-top: -2px;
  opacity: 0.9;
}

.rcard__cta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  margin-top: auto;
  padding-top: 4px;
  font-size: var(--fs-13);
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--cat-ink);
  text-decoration: none;
}

.rcard__cta svg {
  width: 15px;
  height: 15px;
  transition: transform 0.2s var(--ease-out);
}

/* --- Tarjeta principal --- */
.rcard--lead {
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
}

.rcard--lead .rcard__media {
  min-height: 440px;
}

.rcard--lead .rcard__body {
  padding: clamp(26px, 3.4vw, 44px);
  justify-content: center;
}

.rcard--lead .rcard__title {
  font-size: clamp(var(--fs-28), 3.4vw, var(--fs-40));
}

.rcard--lead .rcard__summary {
  font-size: var(--fs-16);
}

/* --- Tarjeta pequeña (otras rutas) --- */
.rcard--mini {
  grid-template-columns: 1fr;
}

.rcard--mini .rcard__media {
  min-height: 0;
  aspect-ratio: 16 / 10;
}

.rcard--mini .rcard__body {
  gap: 7px;
  padding: 16px 17px 15px;
}

.rcard--mini .rcard__title {
  font-size: var(--fs-22);
}

.rcard--mini .rcard__summary,
.rcard--mini .rcard__profile {
  display: none;
}

.rcard--mini .rcard__stats {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding: 9px 0;
}

.rcard--mini .rcard__stats div:last-child {
  display: none;
}

.rcard--mini .rcard__no {
  font-size: var(--fs-22);
  padding: 4px 9px 5px;
}

@media (max-width: 860px) {
  .rcard,
  .rcard--lead {
    grid-template-columns: 1fr;
  }

  .rcard--flip .rcard__media {
    order: 0;
  }

  .rcard__media,
  .rcard--lead .rcard__media {
    min-height: 0;
    aspect-ratio: 16 / 10;
  }

  .rcard__body,
  .rcard--lead .rcard__body {
    padding: 20px 20px 18px;
  }

  .rcard--lead .rcard__title {
    font-size: var(--fs-28);
  }

  .rcard__summary {
    font-size: var(--fs-13);
  }

  .rcard__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rcard:hover,
  .rcard:hover .rcard__frame,
  .rcard__cta:hover svg {
    transform: none;
  }
}
</style>
