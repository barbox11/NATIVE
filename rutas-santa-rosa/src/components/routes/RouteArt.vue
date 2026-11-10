<script setup lang="ts">
import { computed, useId } from 'vue'
import { CATEGORY_META } from '@/data/categories'
import { seeded, type TrailRoute } from '@/data/routes'
import { formatDecimal } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    route: TrailRoute
    /** Oculta los rótulos técnicos cuando la pieza es pequeña. */
    quiet?: boolean
  }>(),
  { quiet: false },
)

const W = 640
const H = 420
const PAD = 58

const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
const meta = computed(() => CATEGORY_META[props.route.category])
/** Proyección que respeta la proporción real de la traza. */
const projected = computed(() => {
  const path = props.route.path
  const lngs = path.map((point) => point[0])
  const lats = path.map((point) => point[1])
  const minLng = Math.min(...lngs)
  const maxLng = Math.max(...lngs)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const spanLng = maxLng - minLng || 0.0001
  const spanLat = maxLat - minLat || 0.0001

  const scale = Math.min((W - PAD * 2) / spanLng, (H - PAD * 2) / spanLat)
  const offsetX = (W - spanLng * scale) / 2
  const offsetY = (H - spanLat * scale) / 2

  return path.map(([lng, lat]) => [
    offsetX + (lng - minLng) * scale,
    H - offsetY - (lat - minLat) * scale,
  ])
})

const trailPath = computed(() =>
  projected.value
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(' '),
)

/** Paradas repartidas a lo largo de la traza, según su kilómetro. */
const stopDots = computed(() =>
  props.route.stops.map((stop) => {
    const fraction = Math.min(1, Math.max(0, stop.km / props.route.distanceKm))
    const index = Math.round(fraction * (projected.value.length - 1))
    const [x, y] = projected.value[index]
    return { x, y }
  }),
)

/** Curvas de nivel: el fondo topográfico de la ficha. */
const contours = computed(() => {
  const random = seeded(props.route.seed + 3)
  return Array.from({ length: 13 }, (_, index) => {
    const baseY = 56 + index * 27 + random() * 9
    const amplitude = 5 + random() * 11
    const phase = random() * Math.PI * 2
    const frequency = 1.05 + random() * 0.65
    const points: string[] = []

    for (let step = 0; step <= 42; step++) {
      const t = step / 42
      const x = t * W
      const y =
        baseY +
        Math.sin(t * Math.PI * 2 * frequency + phase) * amplitude +
        Math.sin(t * 9.3 + phase * 1.7) * 2.4
      points.push(`${step === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
    }

    return { d: points.join(' '), opacity: (0.4 - index * 0.021).toFixed(3) }
  })
})

/** Dos cordilleras de fondo, una detrás de otra. */
const ridges = computed(() => {
  const random = seeded(props.route.seed + 9)
  const build = (baseline: number, peaks: number, spread: number) => {
    const step = W / peaks
    let d = `M-10 ${baseline + 40}`
    for (let index = 0; index <= peaks; index++) {
      const x = index * step
      const lift = (index % 2 === 0 ? 1 : 0.55) * spread + random() * 14
      d += ` L${x.toFixed(1)} ${(baseline - lift).toFixed(1)}`
    }
    d += ` L${W + 10} ${H} L-10 ${H} Z`
    return d
  }

  return [
    { d: build(276, 7, 84), opacity: 0.1 },
    { d: build(322, 9, 62), opacity: 0.16 },
  ]
})
</script>

<template>
  <div class="art" :style="{ '--art': meta.color }">
    <svg
      class="art__svg"
      :viewBox="`0 0 ${W} ${H}`"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      :aria-label="`Traza de la ruta ${route.name}`"
    >
      <defs>
        <linearGradient :id="`sky-${uid}`" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stop-color="#fffefe" />
          <stop offset="0.55" stop-color="#f8f5f2" />
          <stop offset="1" stop-color="currentColor" stop-opacity="0.16" />
        </linearGradient>
        <radialGradient :id="`sun-${uid}`" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="#ffb3a8" stop-opacity="0.95" />
          <stop offset="0.62" stop-color="#f7a89b" stop-opacity="0.5" />
          <stop offset="1" stop-color="#f7a89b" stop-opacity="0" />
        </radialGradient>
        <clipPath :id="`clip-${uid}`">
          <rect x="0" y="0" :width="W" :height="H" />
        </clipPath>
      </defs>

      <g :clip-path="`url(#clip-${uid})`">
        <rect x="0" y="0" :width="W" :height="H" :fill="`url(#sky-${uid})`" />

        <circle cx="474" cy="122" r="104" :fill="`url(#sun-${uid})`" />
        <circle
          cx="474"
          cy="122"
          r="66"
          fill="none"
          stroke="#f45d48"
          stroke-opacity="0.26"
          stroke-width="1"
        />
        <circle
          cx="474"
          cy="122"
          r="78"
          fill="none"
          stroke="#f45d48"
          stroke-opacity="0.14"
          stroke-width="1"
          stroke-dasharray="2 5"
        />

        <g class="art__contours">
          <path
            v-for="(contour, index) in contours"
            :key="index"
            :d="contour.d"
            fill="none"
            stroke="currentColor"
            :stroke-opacity="contour.opacity"
            stroke-width="1"
          />
        </g>

        <path
          v-for="(ridge, index) in ridges"
          :key="`ridge-${index}`"
          :d="ridge.d"
          fill="currentColor"
          :fill-opacity="ridge.opacity"
        />

        <!-- Traza de la ruta -->
        <path :d="trailPath" fill="none" stroke="#f8f5f2" stroke-opacity="0.7" stroke-width="8" />
        <path
          :d="trailPath"
          fill="none"
          stroke="currentColor"
          stroke-width="3.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          :d="trailPath"
          fill="none"
          stroke="#f8f5f2"
          stroke-width="1.4"
          stroke-linecap="round"
          stroke-dasharray="0 8"
        />

        <g class="art__dots">
          <circle
            v-for="(dot, index) in stopDots"
            :key="`dot-${index}`"
            :cx="dot.x"
            :cy="dot.y"
            r="5.2"
            fill="#f8f5f2"
            stroke="currentColor"
            stroke-width="2"
          />
        </g>

        <g class="art__marks" fill="none" stroke="#232323" stroke-opacity="0.28">
          <path d="M38 62v-14M38 62h14" stroke-width="1" />
          <path d="M602 62v-14M602 62h-14" stroke-width="1" />
          <path d="M38 358v14M38 358h14" stroke-width="1" />
          <path d="M602 358v14M602 358h-14" stroke-width="1" />
        </g>

        <g v-if="!quiet" class="art__labels" fill="#232323" font-size="9" fill-opacity="0.45">
          <text x="38" y="42" letter-spacing="1.2">N</text>
          <text x="560" y="382" letter-spacing="1.2">
            {{ formatDecimal(route.distanceKm) }} KM
          </text>
        </g>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.art {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #f8f5f2;
  color: var(--art);
  isolation: isolate;
}

.art::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  opacity: 0.5;
  pointer-events: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.05'/%3E%3C/svg%3E");
}

.art__svg {
  display: block;
  width: 100%;
  height: 100%;
}

.art__labels text {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}
</style>
