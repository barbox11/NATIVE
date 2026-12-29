<script setup lang="ts">
import { Star } from '@lucide/vue'
import { formatDecimal } from '@/utils/format'

withDefaults(
  defineProps<{
    value: number
    count?: number
    size?: number
  }>(),
  { size: 13 },
)
</script>

<template>
  <span class="rating" :style="{ '--star-size': `${size}px` }">
    <Star class="rating__icon" aria-hidden="true" />
    <strong class="rating__value">{{ formatDecimal(value) }}</strong>
    <span v-if="count !== undefined" class="rating__count">({{ count }})</span>
    <span class="sr-only">
      Calificación {{ formatDecimal(value) }} de 5<template v-if="count !== undefined">
        , {{ count }} opiniones</template
      >.
    </span>
  </span>
</template>

<style scoped>
.rating {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--fs-13);
  font-variant-numeric: tabular-nums;
  color: var(--color-ink);
  line-height: 1;
}

.rating__icon {
  width: var(--star-size);
  height: var(--star-size);
  color: var(--color-amber);
  fill: currentColor;
  flex: none;
}

.rating__value {
  font-weight: 700;
  letter-spacing: -0.01em;
}

.rating__count {
  color: var(--color-ink-mute);
  font-size: var(--fs-11);
  font-weight: 500;
}
</style>
