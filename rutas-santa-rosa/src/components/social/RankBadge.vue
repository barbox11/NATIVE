<script setup lang="ts">
import type { Component } from 'vue'
import {
  BadgeCheck,
  Compass,
  Crown,
  Footprints,
  Mountain,
  PawPrint,
  Sprout,
  Trees,
} from '@lucide/vue'
import type { Rank, RankIcon } from '@/data/ranks'

withDefaults(
  defineProps<{
    rank: Rank
    size?: 'sm' | 'md' | 'lg'
    tone?: 'paper' | 'night'
  }>(),
  { size: 'sm', tone: 'paper' },
)

const ICONS: Record<RankIcon, Component> = {
  sprout: Sprout,
  footprints: Footprints,
  compass: Compass,
  paw: PawPrint,
  mountain: Mountain,
  trees: Trees,
  badge: BadgeCheck,
  crown: Crown,
}
</script>

<template>
  <span
    class="rank"
    :class="[`rank--${size}`, `rank--${tone}`]"
    :style="{
      '--rank': rank.color,
      '--rank-ink': rank.ink,
      '--rank-soft': rank.soft,
      '--rank-light': rank.light,
    }"
  >
    <component :is="ICONS[rank.icon]" aria-hidden="true" />
    <span>{{ rank.name }}</span>
  </span>
</template>

<style scoped>
.rank {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px 2px 6px;
  border-radius: 999px;
  background: var(--rank-soft);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  line-height: 1.5;
  color: var(--rank-ink);
  white-space: nowrap;
}

.rank svg {
  width: 11px;
  height: 11px;
  flex: none;
}

.rank--md {
  gap: 5px;
  padding: 3px 9px 3px 8px;
  font-size: var(--fs-11);
}

.rank--md svg {
  width: 13px;
  height: 13px;
}

.rank--lg {
  gap: 7px;
  padding: 5px 11px 5px 10px;
  font-size: var(--fs-11);
}

.rank--lg svg {
  width: 16px;
  height: 16px;
}

.rank--night {
  background: color-mix(in srgb, var(--rank) 24%, transparent);
  color: var(--rank-light);
}
</style>
