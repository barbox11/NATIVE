<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowUpRight, Gift, X } from '@lucide/vue'
import RankBadge from '@/components/social/RankBadge.vue'
import type { Rank } from '@/data/ranks'

const props = defineProps<{ rank: Rank }>()
const emit = defineEmits<{ close: [] }>()

const closeButton = ref<HTMLButtonElement | null>(null)
const card = ref<HTMLElement | null>(null)
let previousOverflow = ''
let previousActiveElement: HTMLElement | null = null

function close() {
  emit('close')
}

/* Trampa de foco: Tab queda dentro de la tarjeta (WCAG 2.4.3 / 2.1.2). */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function focusables(): HTMLElement[] {
  return card.value ? Array.from(card.value.querySelectorAll<HTMLElement>(FOCUSABLE)) : []
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }
  if (event.key !== 'Tab') return

  const items = focusables()
  if (!items.length) {
    event.preventDefault()
    card.value?.focus()
    return
  }
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  const inside = active instanceof Node && card.value?.contains(active) === true

  if (!inside) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
    return
  }
  if (event.shiftKey && (active === first || active === card.value)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  previousOverflow = document.body.style.overflow
  previousActiveElement = document.activeElement instanceof HTMLElement ? document.activeElement : null
  document.body.style.overflow = 'hidden'
  closeButton.value?.focus()
  window.addEventListener('keydown', onKeydown, true)
})

onBeforeUnmount(() => {
  document.body.style.overflow = previousOverflow
  window.removeEventListener('keydown', onKeydown, true)
  /* El foco vuelve al elemento que abrió el aviso de rango. */
  previousActiveElement?.focus()
})
</script>

<template>
  <Teleport to="body">
    <div class="rankup" role="presentation" @click.self="close">
      <div
        ref="card"
        class="rankup__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rankup-title"
        tabindex="-1"
        :style="{
          '--rank': props.rank.color,
          '--rank-ink': props.rank.ink,
          '--rank-soft': props.rank.soft,
          '--rank-light': props.rank.light,
        }"
      >
        <button ref="closeButton" type="button" class="rankup__close" @click="close">
          <X aria-hidden="true" />
          <span class="sr-only">Cerrar</span>
        </button>

        <svg class="rankup__topo" viewBox="0 0 600 320" fill="none" aria-hidden="true">
          <g stroke="currentColor" stroke-width="1">
            <path d="M-20 66c80-22 128 24 208 12s118-40 206-22 128 32 226 12" opacity="0.28" />
            <path d="M-20 106c78-18 126 20 206 8s120-34 208-16 126 26 226 8" opacity="0.22" />
            <path d="M-20 146c76-14 124 16 204 4s122-28 210-10 124 20 226 4" opacity="0.16" />
            <path d="M-20 186c74-10 122 12 202 0s124-22 212-4 122 14 226 0" opacity="0.11" />
          </g>
        </svg>

        <p class="rankup__kicker">Nuevo rango · NATIVE</p>

        <div class="rankup__stamp" aria-hidden="true">
          <span>{{ String(props.rank.index).padStart(2, '0') }}</span>
        </div>

        <RankBadge :rank="props.rank" size="lg" />

        <h2 id="rankup-title">Has llegado a <em>{{ props.rank.name }}</em></h2>
        <p class="rankup__tagline">{{ props.rank.tagline }}</p>

        <ul class="rankup__perks">
          <li v-for="perk in props.rank.perks" :key="perk">{{ perk }}</li>
        </ul>

        <div class="rankup__reward">
          <Gift aria-hidden="true" />
          <div>
            <strong>{{ props.rank.reward.title }}</strong>
            <span>{{ props.rank.reward.detail }}</span>
          </div>
        </div>

        <div class="rankup__actions">
          <RouterLink to="/rangos" class="btn btn--primary" @click="close">
            Ver mis recompensas
            <ArrowUpRight aria-hidden="true" />
          </RouterLink>
          <button type="button" class="btn btn--ghost" @click="close">Seguir explorando</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.rankup {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(27, 27, 27, 0.62);
  backdrop-filter: blur(6px);
  animation: rankup-fade 0.24s ease both;
}

.rankup__card {
  position: relative;
  width: min(480px, 100%);
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  padding: 34px clamp(22px, 5vw, 40px) 30px;
  border: 1px solid color-mix(in srgb, var(--rank) 32%, var(--color-line));
  border-radius: 22px;
  background: var(--color-card);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.8) inset,
    0 40px 90px -30px rgba(6, 20, 13, 0.7);
  text-align: center;
  animation: rankup-rise 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.rankup__topo {
  position: absolute;
  inset: 0 0 auto;
  width: 100%;
  height: 200px;
  color: var(--rank);
  opacity: 0.5;
  pointer-events: none;
  border-radius: 22px 22px 0 0;
}

.rankup__close {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-card) 88%, transparent);
  color: var(--color-ink-mute);
}

.rankup__close:hover {
  border-color: var(--color-ink);
  color: var(--color-ink);
}

.rankup__close svg {
  width: 16px;
  height: 16px;
}

.rankup__kicker {
  position: relative;
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--rank-ink);
}

.rankup__stamp {
  position: relative;
  display: grid;
  place-items: center;
  width: 92px;
  height: 92px;
  margin: 18px auto 16px;
  border: 1px dashed color-mix(in srgb, var(--rank) 55%, transparent);
  border-radius: 999px;
  background: var(--rank-soft);
  transform: rotate(-7deg);
}

.rankup__stamp::before,
.rankup__stamp::after {
  content: '';
  position: absolute;
  inset: 6px;
  border: 1px solid color-mix(in srgb, var(--rank) 38%, transparent);
  border-radius: 999px;
}

.rankup__stamp::after {
  inset: 13px;
  border-style: dotted;
}

.rankup__stamp span {
  font-family: var(--font-display);
  font-size: 38px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.04em;
  color: var(--rank-ink);
}

.rankup h2 {
  position: relative;
  margin-top: 14px;
  font-size: clamp(27px, 5vw, 36px);
  line-height: 1.02;
  letter-spacing: -0.03em;
}

.rankup h2 em {
  font-style: italic;
  color: var(--rank-ink);
}

.rankup__tagline {
  margin-top: 10px;
  font-size: 14px;
  color: var(--color-ink-mute);
  text-wrap: balance;
}

.rankup__perks {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin: 18px 0 0;
  padding: 0;
  list-style: none;
}

.rankup__perks li {
  padding: 5px 10px;
  border: 1px solid color-mix(in srgb, var(--rank) 24%, var(--color-line));
  border-radius: 999px;
  background: color-mix(in srgb, var(--rank-soft) 55%, var(--color-card));
  font-size: 11px;
  font-weight: 600;
  color: var(--rank-ink);
}

.rankup__reward {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 20px;
  padding: 13px 15px;
  border-radius: 14px;
  background: var(--color-paper);
  text-align: left;
}

.rankup__reward > svg {
  width: 20px;
  height: 20px;
  flex: none;
  color: var(--rank-ink);
}

.rankup__reward div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rankup__reward strong {
  font-size: 12.5px;
  color: var(--color-ink);
}

.rankup__reward span {
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--color-ink-mute);
}

.rankup__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 22px;
}

@keyframes rankup-fade {
  from {
    opacity: 0;
  }
}

@keyframes rankup-rise {
  from {
    opacity: 0;
    transform: translateY(22px) scale(0.97);
  }
}

@media (max-width: 420px) {
  .rankup__actions .btn {
    width: 100%;
  }
}
</style>
