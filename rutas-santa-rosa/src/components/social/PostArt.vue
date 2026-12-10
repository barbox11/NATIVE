<script setup lang="ts">
import { computed, useId } from 'vue'
import type { CategoryId } from '@/data/categories'
import { seeded } from '@/data/routes'

/**
 * Ilustración de campo generada de forma determinista. Cuando la publicación
 * trae una foto comprimida se muestra la foto; si no, el territorio se dibuja
 * con la semilla de la entrada, de modo que cada publicación tiene su paisaje.
 */
const props = withDefaults(
  defineProps<{
    seed: number
    category: CategoryId
    alt: string
    src?: string
    /** Oculta la retícula técnica en piezas muy pequeñas. */
    quiet?: boolean
  }>(),
  { quiet: false },
)

const uid = useId().replace(/[^a-zA-Z0-9]/g, '')

interface Palette {
  skyTop: string
  skyBottom: string
  sun: string
  ridges: [string, string, string]
  mist: string
  ink: string
  accent: string
}

const PALETTES: Record<CategoryId, Palette> = {
  sendero: {
    skyTop: '#e2eeee',
    skyBottom: '#f8f5f2',
    sun: '#ffb3a8',
    ridges: ['#a9cbc9', '#5f9e9c', '#0a5f5f'],
    mist: '#eef6f5',
    ink: '#232323',
    accent: '#078080',
  },
  rio: {
    skyTop: '#dfecef',
    skyBottom: '#f6f3ef',
    sun: '#ffc9c0',
    ridges: ['#aec9cf', '#5f8b95', '#1d4a57'],
    mist: '#eef5f7',
    ink: '#1d3b44',
    accent: '#2f6f7f',
  },
  ciclismo: {
    skyTop: '#fbe3de',
    skyBottom: '#fbf6f2',
    sun: '#ffb3a8',
    ridges: ['#e3b3a9', '#c27063', '#7a2c1d'],
    mist: '#fdf1ee',
    ink: '#4a2019',
    accent: '#f45d48',
  },
  acampada: {
    skyTop: '#3a3a3a',
    skyBottom: '#e9e2da',
    sun: '#ffc9b8',
    ridges: ['#6b615a', '#4a423c', '#232323'],
    mist: '#d8d2cc',
    ink: '#1b1b1b',
    accent: '#b8462f',
  },
}

const palette = computed(() => PALETTES[props.category])

const scene = computed(() => {
  const random = seeded(props.seed + 23)
  const p = palette.value

  const ridges = [0, 1, 2].map((layer) => {
    const baseline = 314 + layer * 88
    const peaks = 5 + layer * 2
    const step = 800 / peaks
    let d = `M-24 ${baseline + 70}`
    for (let index = 0; index <= peaks; index++) {
      const x = index * step
      const lift = (index % 2 === 0 ? 1 : 0.46) * (82 - layer * 14) + random() * 34
      d += ` L${x.toFixed(0)} ${(baseline - lift).toFixed(0)}`
    }
    d += ' L824 640 L-24 640 Z'
    return { d, color: p.ridges[layer], opacity: [0.52, 0.76, 1][layer] }
  })

  const trees = Array.from({ length: props.category === 'acampada' ? 8 : 11 }, () => {
    const scale = 0.5 + random() * 0.8
    return {
      x: 18 + random() * 764,
      base: 528 + random() * 66,
      height: 46 * scale + 22,
      width: 7 * scale + 5,
      opacity: 0.35 + random() * 0.45,
    }
  })

  const contours = Array.from({ length: 6 }, (_, index) => {
    const baseY = 74 + index * 31
    const amplitude = 4 + random() * 9
    const phase = random() * Math.PI * 2
    const points: string[] = []
    for (let step = 0; step <= 40; step++) {
      const t = step / 40
      const x = t * 800
      const y =
        baseY + Math.sin(t * Math.PI * 2 * 1.15 + phase) * amplitude + Math.sin(t * 8.4) * 1.8
      points.push(`${step === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
    }
    return { d: points.join(' '), opacity: 0.05 + index * 0.006 }
  })

  const birds =
    props.category === 'sendero' || props.category === 'acampada'
      ? Array.from({ length: 3 }, () => ({
          x: 120 + random() * 520,
          y: 108 + random() * 150,
          s: 0.7 + random() * 0.7,
        }))
      : []

  return {
    sunrise: {
      x: 430 + random() * 210,
      y: 118 + random() * 76,
      r: 44 + random() * 24,
    },
    ridges,
    trees,
    contours,
    birds,
    mist: Array.from({ length: 3 }, (_, index) => ({
      y: 344 + index * 54 + random() * 18,
      rx: 360 + random() * 180,
      ry: 18 + random() * 16,
      opacity: 0.34 - index * 0.08,
    })),
    waterLines: Array.from({ length: 7 }, (_, index) => ({
      y: 500 + index * 13,
      x1: 60 + random() * 90,
      x2: 550 + random() * 190,
      opacity: 0.32 - index * 0.03,
    })),
  }
})
</script>

<template>
  <div class="post-art" :class="{ 'post-art--photo': src }">
    <img v-if="src" :src="src" :alt="alt" width="800" height="640" loading="lazy" decoding="async" />

    <svg
      v-else
      class="post-art__svg"
      viewBox="0 0 800 640"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      :aria-label="alt"
    >
      <defs>
        <linearGradient :id="`sky-${uid}`" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" :stop-color="palette.skyTop" />
          <stop offset="0.72" :stop-color="palette.skyBottom" />
          <stop offset="1" :stop-color="palette.skyBottom" />
        </linearGradient>
        <radialGradient :id="`glow-${uid}`" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" :stop-color="palette.sun" stop-opacity="0.95" />
          <stop offset="0.5" :stop-color="palette.sun" stop-opacity="0.42" />
          <stop offset="1" :stop-color="palette.sun" stop-opacity="0" />
        </radialGradient>
        <linearGradient :id="`vignette-${uid}`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#1b1b1b" stop-opacity="0.02" />
          <stop offset="0.72" stop-color="#1b1b1b" stop-opacity="0" />
          <stop offset="1" stop-color="#1b1b1b" stop-opacity="0.3" />
        </linearGradient>
        <clipPath :id="`clip-${uid}`">
          <rect width="800" height="640" />
        </clipPath>
      </defs>

      <g :clip-path="`url(#clip-${uid})`">
        <rect width="800" height="640" :fill="`url(#sky-${uid})`" />

        <circle
          :cx="scene.sunrise.x"
          :cy="scene.sunrise.y"
          :r="scene.sunrise.r * 2.9"
          :fill="`url(#glow-${uid})`"
        />
        <circle
          :cx="scene.sunrise.x"
          :cy="scene.sunrise.y"
          :r="scene.sunrise.r"
          :fill="palette.sun"
          fill-opacity="0.86"
        />
        <circle
          :cx="scene.sunrise.x"
          :cy="scene.sunrise.y"
          :r="scene.sunrise.r + 14"
          fill="none"
          :stroke="palette.sun"
          stroke-opacity="0.34"
          stroke-dasharray="2 6"
        />

        <g fill="none" :stroke="palette.ink" stroke-width="1">
          <path
            v-for="(contour, index) in scene.contours"
            :key="`contour-${index}`"
            :d="contour.d"
            :stroke-opacity="contour.opacity"
          />
        </g>

        <g v-if="scene.birds.length" fill="none" :stroke="palette.ink" stroke-linecap="round">
          <path
            v-for="(bird, index) in scene.birds"
            :key="`bird-${index}`"
            :d="`M${bird.x} ${bird.y} q${6 * bird.s} ${-4 * bird.s} ${12 * bird.s} 0 q${6 * bird.s} ${-4 * bird.s} ${12 * bird.s} 0`"
            :stroke-width="1.2"
            stroke-opacity="0.34"
          />
        </g>

        <path
          v-for="(ridge, index) in scene.ridges"
          :key="`ridge-${index}`"
          :d="ridge.d"
          :fill="ridge.color"
          :fill-opacity="ridge.opacity"
        />

        <g v-if="category === 'rio'" :stroke="palette.mist" stroke-linecap="round">
          <path
            v-for="(line, index) in scene.waterLines"
            :key="`water-${index}`"
            :d="`M${line.x1} ${line.y} q90 ${-7 + (index % 3) * 3} 190 0 q90 ${7 - (index % 2) * 4} 180 0`"
            :stroke-width="1.4"
            :stroke-opacity="line.opacity"
            fill="none"
          />
        </g>

        <g>
          <ellipse
            v-for="(band, index) in scene.mist"
            :key="`mist-${index}`"
            :cx="400 + (index % 2 === 0 ? -80 : 120)"
            :cy="band.y"
            :rx="band.rx"
            :ry="band.ry"
            :fill="palette.mist"
            :fill-opacity="band.opacity"
          />
        </g>

        <g :fill="palette.ridges[2]">
          <path
            v-for="(tree, index) in scene.trees"
            :key="`tree-${index}`"
            :d="`M${tree.x} ${tree.base} L${tree.x - tree.width} ${tree.base} L${tree.x} ${tree.base - tree.height} L${tree.x + tree.width} ${tree.base} Z`"
            :opacity="tree.opacity"
          />
        </g>

        <rect width="800" height="640" :fill="`url(#vignette-${uid})`" />

        <g v-if="!quiet" font-family="var(--font-mono)" :fill="palette.ink" fill-opacity="0.42">
          <g stroke="currentColor" :stroke-opacity="0.4">
            <path d="M34 50V34h16M766 50V34h-16M34 606v16h16M766 606v16h-16" fill="none" />
          </g>
          <text x="50" y="48" font-size="9" letter-spacing="1.6">N</text>
          <text x="690" y="620" font-size="9" letter-spacing="1.4">NATIVE · CAMPO</text>
        </g>
      </g>
    </svg>

    <span class="post-art__grain" aria-hidden="true" />
  </div>
</template>

<style scoped>
.post-art {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  isolation: isolate;
  background: #efeae5;
}

.post-art img,
.post-art__svg {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.post-art__grain {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  opacity: 0.5;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.055'/%3E%3C/svg%3E");
  mix-blend-mode: multiply;
}
</style>
