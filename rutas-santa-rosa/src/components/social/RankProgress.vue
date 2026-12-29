<script setup lang="ts">
import { computed } from 'vue'
import RankBadge from '@/components/social/RankBadge.vue'
import { rankProgress } from '@/data/ranks'
import { formatNumber } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    huellas: number
    tone?: 'paper' | 'night'
    /** Oculta el enlace final en contextos donde ya se está en Rangos. */
    link?: boolean
  }>(),
  { tone: 'paper', link: true },
)

const progress = computed(() => rankProgress(props.huellas))
const width = computed(() => `${Math.max(2, progress.value.percent).toFixed(1)}%`)
</script>

<template>
  <div class="rp" :class="`rp--${tone}`">
    <div class="rp__head">
      <RankBadge :rank="progress.rank" size="md" :tone="tone === 'night' ? 'night' : 'paper'" />
      <span v-if="progress.next" class="rp__next">
        Próximo · {{ progress.next.name }}
      </span>
      <span v-else class="rp__next">Rango máximo</span>
    </div>

    <p class="rp__value">
      <strong>{{ formatNumber(huellas) }}</strong>
      <span>huellas</span>
      <span v-if="progress.next" class="rp__ceiling">/ {{ formatNumber(progress.next.min) }}</span>
    </p>

    <div
      class="rp__track"
      role="progressbar"
      :aria-valuemin="progress.floor"
      :aria-valuemax="progress.ceiling"
      :aria-valuenow="Math.min(huellas, progress.ceiling)"
      :aria-valuetext="`${formatNumber(huellas)} huellas de ${formatNumber(progress.ceiling)}`"
      :aria-label="`Progreso hacia ${progress.next?.name ?? 'el rango máximo'}`"
    >
      <span class="rp__fill" :style="{ width }" />
      <span class="rp__marker" :style="{ left: width }" aria-hidden="true" />
    </div>

    <div class="rp__foot">
      <span v-if="progress.next">
        Faltan <strong>{{ formatNumber(progress.remaining) }}</strong> huellas para
        {{ progress.next.name }}
      </span>
      <span v-else>Estás en el rango más alto.</span>
      <RouterLink v-if="link && tone === 'paper'" to="/rangos" class="rp__link">
        Ver recompensas
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.rp {
  --rp-ink: var(--color-ink);
  --rp-mute: var(--color-ink-mute);
  --rp-track: var(--color-paper-3);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rp--night {
  --rp-ink: var(--color-paper);
  --rp-mute: var(--color-night-mute);
  --rp-track: rgba(255, 254, 254, 0.14);
}

.rp__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.rp__next {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--rp-mute);
}

.rp__value {
  display: flex;
  align-items: baseline;
  gap: 5px;
  line-height: 1;
}

.rp__value strong {
  font-family: var(--font-display);
  font-size: var(--fs-28);
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--rp-ink);
  font-variant-numeric: tabular-nums;
}

.rp__value span {
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--rp-mute);
}

.rp__ceiling {
  font-family: var(--font-mono);
  font-size: var(--fs-11) !important;
  font-weight: 500 !important;
}

.rp__track {
  position: relative;
  height: 8px;
  margin-top: 2px;
  border-radius: 999px;
  background: var(--rp-track);
  box-shadow: inset 0 1px 2px rgba(35, 35, 35, 0.12);
}

.rp__fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: inherit;
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--color-moss) 70%, #fffefe) 0%,
    var(--color-moss) 58%,
    var(--color-amber) 100%
  );
  transition: width 0.6s cubic-bezier(0.22, 0.7, 0.24, 1);
}

.rp--night .rp__fill {
  background: linear-gradient(90deg, #7cc4c2 0%, #f7a89b 100%);
}

.rp__marker {
  position: absolute;
  top: 50%;
  width: 13px;
  height: 13px;
  border: 2px solid var(--color-card);
  border-radius: 999px;
  background: var(--color-moss);
  box-shadow: 0 1px 4px rgba(35, 35, 35, 0.3);
  transform: translate(-50%, -50%);
  transition: left 0.6s cubic-bezier(0.22, 0.7, 0.24, 1);
}

.rp--night .rp__marker {
  border-color: var(--color-night);
  background: #f7a89b;
}

.rp__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: var(--fs-11);
  color: var(--rp-mute);
}

.rp__foot strong {
  color: var(--rp-ink);
  font-variant-numeric: tabular-nums;
}

.rp__link {
  flex: none;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
  text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, var(--color-moss) 35%, transparent);
  /* 24 px de alto táctil sin mover el ritmo del panel. */
  padding-block: 6px;
  margin-block: -6px;
}

.rp__link:hover {
  border-color: var(--color-moss);
}
</style>
