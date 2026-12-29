<script setup lang="ts">
import { computed } from 'vue'
import { ShieldCheck } from '@lucide/vue'
import { protectedAreaById } from '@/data/protected-areas'

const props = withDefaults(
  defineProps<{
    areaId?: string
    /** Solo el acrónimo, para tarjetas y pies de foto. */
    compact?: boolean
  }>(),
  { compact: false },
)

const area = computed(() => protectedAreaById(props.areaId))
const label = computed(() => {
  if (!area.value) return ''
  return props.compact ? 'PNN' : area.value.name.replace('Parque Nacional Natural ', 'PNN ')
})
</script>

<template>
  <span v-if="area" class="park-badge" :title="area.name">
    <ShieldCheck aria-hidden="true" />
    {{ label }}
    <span v-if="!compact" class="park-badge__demo">perímetro demostrativo</span>
  </span>
</template>

<style scoped>
.park-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px 2px 6px;
  border: 1px solid color-mix(in srgb, var(--color-moss) 34%, var(--color-line));
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-moss-soft) 58%, transparent);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.04em;
  line-height: 1.4;
  color: var(--color-moss-dark);
  white-space: nowrap;
}

.park-badge svg {
  width: 11px;
  height: 11px;
  flex: none;
}

.park-badge__demo {
  padding-left: 4px;
  border-left: 1px solid color-mix(in srgb, var(--color-moss) 26%, transparent);
  color: var(--color-ink-mute);
  letter-spacing: 0;
  text-transform: none;
}
</style>
