<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui'
import { ArrowUpRight, Gift, X } from '@lucide/vue'
import RankBadge from '@/components/social/RankBadge.vue'
import type { Rank } from '@/data/ranks'

const props = defineProps<{ rank: Rank }>()
const emit = defineEmits<{ close: [] }>()

const closeButton = ref<HTMLButtonElement | null>(null)

/* Respaldo de foco: el padre desmonta este componente al instante del
   cierre (v-if sobre el aviso), así que el retorno de foco de Reka puede
   no llegar a ejecutarse. Capturamos el elemento previo y lo devolvemos
   al desmontar, igual que hacía el trap manual anterior. */
const previousActiveElement =
  typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null

function close() {
  emit('close')
}

function onOpenChange(open: boolean) {
  if (!open) close()
}

/* Foco inicial en el botón de cierre, como antes (no en el contenido). */
function onOpenAutoFocus(event: Event) {
  event.preventDefault()
  closeButton.value?.focus()
}

onBeforeUnmount(() => {
  previousActiveElement?.focus()
})
</script>

<template>
  <DialogRoot :open="true" modal @update:open="onOpenChange">
    <DialogPortal>
      <DialogOverlay class="rankup-overlay" />
      <DialogContent
        class="rankup"
        @open-auto-focus="onOpenAutoFocus"
        :style="{
          '--rank': props.rank.color,
          '--rank-ink': props.rank.ink,
          '--rank-soft': props.rank.soft,
          '--rank-light': props.rank.light,
        }"
      >
        <DialogClose as-child>
          <button ref="closeButton" type="button" class="rankup__close">
            <X aria-hidden="true" />
            <span class="sr-only">Cerrar</span>
          </button>
        </DialogClose>

        <svg class="rankup__topo" viewBox="0 0 600 320" fill="none" aria-hidden="true">
          <g stroke="currentColor" stroke-width="1">
            <path d="M-20 66c80-22 128 24 208 12s118-40 206-22 128 32 226 12" opacity="0.28" />
            <path d="M-20 106c78-18 126 20 206 8s120-34 208-16 126 26 226 8" opacity="0.22" />
            <path d="M-20 146c76-14 124 16 204 4s122-28 210-10 124 20 226 4" opacity="0.16" />
            <path d="M-20 186c74-10 122 12 202 0s124-22 212-4 122 14 226 0" opacity="0.11" />
          </g>
        </svg>

        <div class="rankup__stamp" aria-hidden="true">
          <span>{{ String(props.rank.index).padStart(2, '0') }}</span>
        </div>

        <RankBadge :rank="props.rank" size="lg" />

        <DialogTitle>Has llegado a {{ props.rank.name }}</DialogTitle>
        <DialogDescription class="rankup__tagline">{{ props.rank.tagline }}</DialogDescription>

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
          <DialogClose as-child>
            <button type="button" class="btn btn--ghost">Seguir explorando</button>
          </DialogClose>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
/* Overlay y tarjeta son ahora los elementos de Reka (vestidos con los
   tokens de la casa); el Dialog aporta trampa de foco, Escape, clic
   fuera, bloqueo de scroll y ARIA (role/labelledby/describedby). */
.rankup-overlay {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(27, 27, 27, 0.62);
  backdrop-filter: blur(6px);
  animation: rankup-fade 0.24s ease both;
}

.rankup {
  position: fixed;
  top: 50%;
  left: 50%;
  z-index: 91;
  width: min(480px, calc(100vw - 40px));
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
  transform: translate(-50%, -50%);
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
  font-size: var(--fs-40);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--rank-ink);
}

.rankup h2 {
  position: relative;
  margin-top: 14px;
  font-size: clamp(var(--fs-28), 5vw, var(--fs-40));
  line-height: 1.02;
  letter-spacing: -0.02em;
}

.rankup h2 em {
  font-style: italic;
  color: var(--rank-ink);
}

.rankup__tagline {
  margin-top: 10px;
  font-size: var(--fs-13);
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
  font-size: var(--fs-11);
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
  font-size: var(--fs-13);
  color: var(--color-ink);
}

.rankup__reward span {
  font-size: var(--fs-11);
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
    transform: translate(-50%, -50%) translateY(22px) scale(0.97);
  }
}

@media (max-width: 420px) {
  .rankup__actions .btn {
    width: 100%;
  }
}
</style>
