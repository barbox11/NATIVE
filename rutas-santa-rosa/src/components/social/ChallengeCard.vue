<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Clock, Sparkles } from '@lucide/vue'
import { useSocialStore } from '@/stores/social'
import { formatNumber } from '@/utils/format'
import { timeUntil } from '@/utils/time'
import type { Challenge } from '@/types/social'

const props = defineProps<{ challenge: Challenge }>()
const social = useSocialStore()
const note = ref('')

const UNIT_LABEL: Record<Challenge['unit'], string> = {
  salidas: 'salidas',
  km: 'km',
  fotos: 'fotos',
  reportes: 'reportes',
}

const current = computed(() =>
  props.challenge.unit === 'km'
    ? Math.round(props.challenge.current)
    : props.challenge.current,
)
const percent = computed(() =>
  Math.min(100, Math.round((props.challenge.current / props.challenge.target) * 100)),
)
const done = computed(() => props.challenge.current >= props.challenge.target)
const remaining = computed(() =>
  props.challenge.endsAt ? timeUntil(props.challenge.endsAt) : 'sin fecha límite',
)

function claim() {
  const result = social.claimChallenge(props.challenge.id)
  if (!result.ok) {
    note.value = 'Todavía no completas este reto.'
    return
  }
  note.value = `Reclamaste +${result.points} huellas.`
}
</script>

<template>
  <article class="ch" :class="{ 'is-done': done, 'is-claimed': challenge.claimed }">
    <header class="ch__head">
      <span class="ch__tag">
        <Sparkles aria-hidden="true" />
        Reto del mes
      </span>
      <span class="ch__time">
        <Clock aria-hidden="true" />
        {{ remaining }}
      </span>
    </header>

    <h3>{{ challenge.title }}</h3>
    <p class="ch__desc">{{ challenge.description }}</p>

    <div class="ch__progress">
      <div class="ch__numbers">
        <span>
          <strong>{{ current }}</strong> / {{ formatNumber(challenge.target) }}
          {{ UNIT_LABEL[challenge.unit] }}
        </span>
        <span>{{ percent }} %</span>
      </div>
      <div
        class="ch__track"
        role="progressbar"
        :aria-valuemin="0"
        :aria-valuemax="challenge.target"
        :aria-valuenow="Math.min(challenge.current, challenge.target)"
        :aria-label="`Progreso del reto ${challenge.title}`"
      >
        <span :style="{ width: `${Math.max(3, percent)}%` }" />
      </div>
    </div>

    <footer class="ch__foot">
      <span class="ch__reward">+{{ challenge.rewardPoints }} huellas</span>

      <button
        v-if="!challenge.claimed"
        type="button"
        class="ch__claim"
        :disabled="!done"
        @click="claim"
      >
        {{ done ? 'Reclamar' : 'En curso' }}
      </button>
      <span v-else class="ch__claimed">
        <Check aria-hidden="true" />
        Reclamado
      </span>
    </footer>

    <p class="sr-only" role="status">{{ note }}</p>
  </article>
</template>

<style scoped>
.ch {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 15px 16px 14px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
  transition:
    transform 0.22s var(--ease-out),
    box-shadow 0.22s var(--ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .ch:hover {
    transform: translateY(-2px);
    box-shadow: 0 18px 34px -26px rgba(35, 35, 35, 0.55);
  }
}

.ch.is-done {
  border-color: color-mix(in srgb, var(--color-moss) 40%, var(--color-line));
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--color-moss-soft) 38%, transparent), transparent 58%),
    var(--color-card);
}

.ch__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ch__tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-amber-ink);
}

.ch__tag svg {
  width: 11px;
  height: 11px;
}

.ch__time {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.ch__time svg {
  width: 11px;
  height: 11px;
}

.ch h3 {
  font-size: var(--fs-18);
  line-height: 1.15;
  letter-spacing: -0.01em;
}

.ch__desc {
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.ch__progress {
  margin-top: 3px;
}

.ch__numbers {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 5px;
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.ch__numbers strong {
  font-family: var(--font-mono);
  font-size: var(--fs-13);
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.ch__numbers span:last-child {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
}

.ch__track {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--color-paper-3);
}

.ch__track span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--color-moss), var(--color-amber));
  transition: width 0.5s cubic-bezier(0.22, 0.7, 0.24, 1);
}

.ch__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 4px;
  padding-top: 10px;
  border-top: 1px dashed color-mix(in srgb, var(--color-line) 80%, transparent);
}

.ch__reward {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.ch__claim {
  height: 28px;
  padding: 0 12px;
  border: 1px solid var(--color-ink);
  border-radius: 999px;
  background: var(--color-ink);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-paper);
  transition:
    background 0.16s var(--ease-out),
    opacity 0.16s var(--ease-out),
    transform 0.16s var(--ease-out);
}

.ch__claim:hover:not(:disabled) {
  background: var(--color-moss-dark);
}

.ch__claim:not(:disabled):active {
  transform: scale(0.97);
}

.ch__claim:disabled {
  border-color: var(--color-line);
  background: transparent;
  color: var(--color-ink-mute);
  cursor: default;
}

.ch__claimed {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-moss-dark);
}

.ch__claimed svg {
  width: 13px;
  height: 13px;
}

@media (prefers-reduced-motion: reduce) {
  .ch:hover,
  .ch__claim:not(:disabled):active {
    transform: none;
  }
}
</style>
