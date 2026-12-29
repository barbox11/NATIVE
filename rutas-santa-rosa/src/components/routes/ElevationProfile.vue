<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap } from 'gsap'
import { prefersReduced } from '@/anim/reveal'
import { formatDecimal, formatNumber } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    samples: number[]
    distanceKm: number
    color?: string
    compact?: boolean
  }>(),
  { color: 'var(--color-moss)', compact: false },
)

const W = 1000
const H = 180

const min = computed(() => Math.min(...props.samples))
const max = computed(() => Math.max(...props.samples))
const span = computed(() => Math.max(1, max.value - min.value))

const points = computed(() =>
  props.samples.map((value, index) => {
    const x = (index / Math.max(1, props.samples.length - 1)) * W
    const y = H - ((value - min.value) / span.value) * (H - 16) - 8
    return [x, y] as const
  }),
)

const linePath = computed(() =>
  points.value.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' '),
)

const areaPath = computed(
  () => `${linePath.value} L${W} ${H} L0 ${H} Z`,
)

const grid = [0.2, 0.4, 0.6, 0.8]

const activeIndex = ref<number | null>(null)

const cursor = computed(() => {
  if (activeIndex.value === null) return null
  const index = activeIndex.value
  const [x, y] = points.value[index]
  return {
    left: (x / W) * 100,
    top: (y / H) * 100,
    elevation: props.samples[index],
    km: (index / Math.max(1, props.samples.length - 1)) * props.distanceKm,
  }
})

function onMove(event: PointerEvent) {
  if (props.compact) return
  const element = event.currentTarget as HTMLElement
  const rect = element.getBoundingClientRect()
  const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
  activeIndex.value = Math.round(ratio * (props.samples.length - 1))
}

function onLeave() {
  activeIndex.value = null
}

const label = computed(
  () =>
    `Perfil de elevación: de ${formatNumber(min.value)} a ${formatNumber(max.value)} metros en ${formatDecimal(props.distanceKm)} kilómetros.`,
)

/* --------------------------------------------------------------
   El trazo se dibuja solo al entrar en pantalla: `stroke-dashoffset`
   recorre la longitud del path. Con movimiento reducido no se anima.
---------------------------------------------------------------- */
const rootEl = ref<HTMLElement | null>(null)
const lineEl = ref<SVGPathElement | null>(null)
const areaEl = ref<SVGPathElement | null>(null)
let ctx: gsap.Context | null = null

onMounted(() => {
  if (prefersReduced()) return
  const line = lineEl.value
  if (!line) return
  const length = line.getTotalLength()
  if (!length || !Number.isFinite(length)) return

  ctx = gsap.context(() => {
    gsap.set(line, { strokeDasharray: length, strokeDashoffset: length })
    gsap.to(line, {
      strokeDashoffset: 0,
      duration: 1.5,
      ease: 'power2.out',
      scrollTrigger: { trigger: rootEl.value, start: 'top 88%', once: true },
    })
    if (areaEl.value) {
      gsap.from(areaEl.value, {
        opacity: 0,
        duration: 1.1,
        delay: 0.3,
        ease: 'power1.out',
        scrollTrigger: { trigger: rootEl.value, start: 'top 88%', once: true },
      })
    }
  })
})

onBeforeUnmount(() => {
  ctx?.revert()
  ctx = null
})
</script>

<template>
  <div
    ref="rootEl"
    class="profile"
    :class="{ 'profile--compact': compact }"
    :style="{ '--pc': color }"
    @pointermove="onMove"
    @pointerleave="onLeave"
  >
    <svg
      class="profile__svg"
      :viewBox="`0 0 ${W} ${H}`"
      preserveAspectRatio="none"
      role="img"
      :aria-label="label"
    >
      <line
        v-for="line in grid"
        :key="line"
        x1="0"
        :x2="W"
        :y1="H * line"
        :y2="H * line"
        stroke="currentColor"
        stroke-opacity="0.13"
        stroke-width="1"
        stroke-dasharray="3 6"
        vector-effect="non-scaling-stroke"
      />
      <path ref="areaEl" :d="areaPath" fill="currentColor" fill-opacity="0.1" />
      <path
        ref="lineEl"
        :d="linePath"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linejoin="round"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
    </svg>

    <template v-if="!compact">
      <template v-if="cursor">
        <span class="profile__guide" :style="{ left: `${cursor.left}%` }" aria-hidden="true" />
        <span
          class="profile__dot"
          :style="{ left: `${cursor.left}%`, top: `${cursor.top}%` }"
          aria-hidden="true"
        />
        <span class="profile__tip" :style="{ left: `clamp(12%, ${cursor.left}%, 88%)`, top: `${cursor.top}%` }">
          <strong>{{ formatNumber(cursor.elevation) }} m</strong>
          <span>km {{ formatDecimal(cursor.km) }}</span>
        </span>
      </template>
    </template>
  </div>
</template>

<style scoped>
.profile {
  position: relative;
  width: 100%;
  height: 180px;
  color: var(--pc);
  touch-action: pan-y;
}

.profile__svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.profile__guide {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: color-mix(in srgb, var(--pc) 55%, transparent);
  transform: translateX(-0.5px);
  pointer-events: none;
}

.profile__dot {
  position: absolute;
  width: 11px;
  height: 11px;
  border-radius: 999px;
  background: var(--color-card);
  border: 2.5px solid var(--pc);
  transform: translate(-50%, -50%);
  box-shadow: 0 3px 8px rgba(35, 35, 35, 0.25);
  pointer-events: none;
}

.profile__tip {
  position: absolute;
  z-index: 2;
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 5px 9px;
  border: 1px solid color-mix(in srgb, var(--pc) 35%, transparent);
  border-radius: 8px;
  background: var(--color-card);
  box-shadow: 0 10px 22px -14px rgba(35, 35, 35, 0.8);
  transform: translate(-50%, -145%);
  white-space: nowrap;
  pointer-events: none;
}

.profile__tip strong {
  font-family: var(--font-mono);
  font-size: var(--fs-13);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--color-ink);
}

.profile__tip span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
  font-variant-numeric: tabular-nums;
}

/* Versión de bolsillo para tarjetas */
.profile--compact {
  height: 44px;
  color: var(--pc);
}

.profile--compact .profile__svg {
  overflow: hidden;
}

.profile--compact .profile__guide,
.profile--compact .profile__dot,
.profile--compact .profile__tip {
  display: none;
}
</style>
