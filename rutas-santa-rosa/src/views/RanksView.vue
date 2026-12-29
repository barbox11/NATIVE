<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import {
  Award,
  BadgeCheck,
  Check,
  Compass,
  Crown,
  Footprints,
  Gift,
  Mountain,
  PawPrint,
  ShieldCheck,
  Sparkles,
  Sprout,
  Trees,
} from '@lucide/vue'
import RankBadge from '@/components/social/RankBadge.vue'
import RankProgress from '@/components/social/RankProgress.vue'
import SocialShell from '@/components/social/SocialShell.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { RANKS, type Rank, type RankIcon } from '@/data/ranks'
import { POINT_RULES } from '@/lib/points'
import { useSocialStore } from '@/stores/social'
import { formatNumber } from '@/utils/format'

const social = useSocialStore()
const notice = ref('')

usePageMeta(() => ({
  title: 'Rangos y recompensas',
  description:
    'Los ocho rangos de NATIVE: Semilla, Caminante, Explorador, Rastreador, Guía de Montaña, Guardián del Bosque, Baquiano y Leyenda de Santa Rosa. Capacidades, umbrales de huellas y recompensas de cada nivel.',
}))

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

const REWARD_KIND: Record<Rank['reward']['kind'], string> = {
  digital: 'Digital',
  local: 'Convenio local',
  fisica: 'Recompensa física',
}

const REWARD_STATUS: Record<Rank['reward']['status'], string> = {
  activa: 'Disponible',
  convenio: 'Por canjear',
  proximamente: 'Próximamente',
}

const points = computed(() => POINT_RULES)

function stateOf(rank: Rank): 'current' | 'reached' | 'locked' {
  if (social.me.huellas < rank.min) return 'locked'
  if (social.myRank.id === rank.id) return 'current'
  return 'reached'
}

function isClaimed(rank: Rank): boolean {
  return social.state.claimedRewards.includes(rank.id)
}

function remaining(rank: Rank): number {
  return Math.max(0, rank.min - social.me.huellas)
}

function claim(rank: Rank) {
  const ok = social.claimReward(rank.id)
  if (!ok) {
    notice.value = `Todavía te faltan ${formatNumber(remaining(rank))} huellas para ${rank.name}.`
    return
  }
  notice.value =
    rank.reward.kind === 'digital'
      ? `Recompensa digital activada: ${rank.reward.title}.`
      : `Solicitud registrada: ${rank.reward.title}. Te contactaremos para el canje.`
}
</script>

<template>
  <SocialShell>
    <section class="hero">
      <div class="hero__copy">
        <p class="s-kicker">El altímetro · Ocho niveles</p>
        <h1>Sube de rango sin inventar el camino.</h1>
        <p class="hero__lede">
          Las huellas se ganan caminando, reportando y contando lo que viste. No se compran
          ni se transfieren. Cada rango desbloquea capacidades y una recompensa concreta.
        </p>
        <div class="hero__actions">
          <RouterLink to="/publicar" class="btn btn--primary">
            <Sparkles aria-hidden="true" />
            Ganar mis primeras huellas
          </RouterLink>
          <RouterLink to="/liga" class="btn btn--ghost">Ver la liga</RouterLink>
          <RouterLink v-if="social.canModerate" to="/moderacion" class="btn btn--ghost">
            <ShieldCheck aria-hidden="true" />
            Revisar la cola
          </RouterLink>
        </div>
      </div>

      <aside class="altitude" aria-labelledby="altitud-title">
        <p id="altitud-title" class="altitude__kicker">Tu altitud actual</p>
        <RankBadge :rank="social.myRank" size="lg" tone="night" />
        <p class="altitude__value">
          <strong>{{ formatNumber(social.me.huellas) }}</strong>
          <span>huellas</span>
        </p>
        <div
          class="altitude__track"
          role="progressbar"
          :aria-valuemin="social.myProgress.floor"
          :aria-valuemax="social.myProgress.ceiling"
          :aria-valuenow="Math.min(social.me.huellas, social.myProgress.ceiling)"
          :aria-label="`Progreso hacia ${social.myProgress.next?.name ?? 'el rango máximo'}`"
        >
          <span :style="{ width: `${Math.max(2, social.myProgress.percent)}%` }" />
        </div>
        <p class="altitude__gap">
          <template v-if="social.myProgress.next">
            Faltan <strong>{{ formatNumber(social.myProgress.remaining) }}</strong> huellas para
            {{ social.myProgress.next.name }}
          </template>
          <template v-else>Estás en el rango más alto.</template>
        </p>
        <div v-if="social.myProgress.next" class="altitude__next">
          <span>Próxima recompensa</span>
          <strong>{{ social.myProgress.next.reward.title }}</strong>
          <small>Al llegar a {{ formatNumber(social.myProgress.next.min) }} huellas</small>
        </div>
        <div v-else class="altitude__next">
          <span>Rango máximo</span>
          <strong>Eres {{ social.myRank.name }}.</strong>
        </div>
      </aside>
    </section>

    <nav class="strip" aria-label="Los ocho rangos">
      <RouterLink
        v-for="rank in RANKS"
        :key="rank.id"
        :to="`#rango-${rank.id}`"
        class="strip__step"
        :class="{
          'is-current': social.myRank.id === rank.id,
          'is-reached': stateOf(rank) !== 'locked',
        }"
        :style="{ '--rank': rank.color }"
      >
        <span class="strip__dot" aria-hidden="true">
          <component :is="ICONS[rank.icon]" />
        </span>
        <span class="strip__name">{{ rank.name }}</span>
        <span class="strip__min">{{ rank.index === 1 ? 'Inicio' : formatNumber(rank.min) }}</span>
      </RouterLink>
    </nav>

    <section class="list" aria-labelledby="rangos-title">
      <header class="list__head">
        <h2 id="rangos-title">Los ocho rangos</h2>
        <p>Los umbrales son acumulados y nunca bajan por inactividad.</p>
      </header>

      <article
        v-for="rank in RANKS"
        :id="`rango-${rank.id}`"
        :key="rank.id"
        class="rankcard"
        :class="[`is-${stateOf(rank)}`]"
        :style="{
          '--rank': rank.color,
          '--rank-ink': rank.ink,
          '--rank-soft': rank.soft,
          '--rank-light': rank.light,
        }"
      >
        <div class="rankcard__marker" aria-hidden="true">
          <component :is="ICONS[rank.icon]" />
        </div>

        <div class="rankcard__body">
          <header class="rankcard__head">
            <div class="rankcard__title">
              <p>Rango {{ String(rank.index).padStart(2, '0') }}</p>
              <h3>
                {{ rank.name }}
                <span v-if="stateOf(rank) === 'current'" class="here">Estás aquí</span>
              </h3>
              <p class="rankcard__tagline">{{ rank.tagline }}</p>
            </div>
            <div class="rankcard__threshold">
              <strong>{{ rank.index === 1 ? '0' : formatNumber(rank.min) }}</strong>
              <span>huellas</span>
            </div>
          </header>

          <div class="rankcard__grid">
            <div class="rankcard__perks">
              <h4>Capacidades</h4>
              <ul>
                <li v-for="perk in rank.perks" :key="perk">
                  <Check aria-hidden="true" />
                  {{ perk }}
                </li>
              </ul>
            </div>

            <div class="reward">
              <div class="reward__top">
                <span class="reward__kind">
                  <Gift aria-hidden="true" />
                  {{ REWARD_KIND[rank.reward.kind] }}
                </span>
                <span class="reward__status" :class="`reward__status--${rank.reward.status}`">
                  {{ REWARD_STATUS[rank.reward.status] }}
                </span>
              </div>
              <h4>{{ rank.reward.title }}</h4>
              <p>{{ rank.reward.detail }}</p>

              <button
                v-if="stateOf(rank) !== 'locked' && !isClaimed(rank)"
                type="button"
                class="reward__claim"
                @click="claim(rank)"
              >
                Reclamar recompensa
              </button>
              <span v-else-if="isClaimed(rank)" class="reward__done">
                <Check aria-hidden="true" />
                Reclamada
              </span>
              <span v-else class="reward__locked">
                Faltan {{ formatNumber(remaining(rank)) }} huellas
              </span>
            </div>
          </div>
        </div>
      </article>
    </section>

    <p v-if="notice" class="s-toast" role="status">
      <Award aria-hidden="true" />
      {{ notice }}
    </p>

    <template #rail>
      <section class="s-panel" aria-labelledby="mipro-title">
        <div class="s-panel__head">
          <h2 id="mipro-title" class="s-panel__title">
            <Award aria-hidden="true" />
            Tu progreso
          </h2>
          <RouterLink to="/liga" class="s-panel__link">Liga</RouterLink>
        </div>
        <RankProgress :huellas="social.me.huellas" :link="false" />
        <ul class="myranks">
          <li v-for="rank in RANKS" :key="rank.id" :class="{ 'is-done': social.me.huellas >= rank.min }">
            <span :style="{ background: rank.color }" aria-hidden="true" />
            {{ rank.name }}
            <small>{{ rank.index === 1 ? 'Inicio' : formatNumber(rank.min) }}</small>
          </li>
        </ul>
      </section>

      <section class="s-panel" aria-labelledby="puntos-title">
        <div class="s-panel__head">
          <h2 id="puntos-title" class="s-panel__title">
            <Sparkles aria-hidden="true" />
            Cómo se ganan
          </h2>
        </div>
        <ul class="points">
          <li v-for="rule in points" :key="rule.id">
            <span>{{ rule.label }}</span>
            <strong>+{{ rule.points }}</strong>
            <small>{{ rule.cap }}</small>
          </li>
        </ul>
        <p class="points__note">
          Solo cuentan las dos primeras entradas del día. Los “Útil” tienen un tope de 20
          huellas por entrada. La liga se reinicia cada mes; los rangos no.
        </p>
      </section>

      <section class="s-panel rail-note" aria-label="Sobre las recompensas">
        <p>
          <strong>Recompensas con aliados.</strong> Los descuentos y objetos físicos se
          entregan mediante convenios locales. Mientras no exista el aliado, la recompensa
          queda marcada como “por canjear”.
        </p>
      </section>
    </template>
  </SocialShell>
</template>

<style scoped>
.hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: clamp(24px, 4vw, 48px);
  align-items: stretch;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--color-line);
}

.hero__copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
  padding-top: 6px;
}

.hero h1 {
  font-size: clamp(var(--fs-40), 5.2vw, var(--fs-56));
  line-height: 1.05;
  letter-spacing: -0.02em;
  text-wrap: balance;
}

.hero h1 em {
  font-style: italic;
  color: var(--color-moss-dark);
}

.hero__lede {
  max-width: 56ch;
  font-size: var(--fs-13);
  line-height: 1.65;
  color: var(--color-ink-soft);
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 3px;
}

.altitude {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  overflow: hidden;
  padding: 22px 20px;
  border-radius: 18px;
  background:
    radial-gradient(120% 110% at 88% 0%, rgba(7, 128, 128, 0.36), transparent 55%),
    linear-gradient(155deg, #262626 0%, #232323 60%, #1b1b1b 100%);
  color: var(--color-on-dark);
  box-shadow: 0 24px 50px -38px rgba(27, 27, 27, 0.9);
}

.altitude::after {
  content: "";
  position: absolute;
  inset: auto -20% -35% 20%;
  height: 240px;
  border: 1px solid rgba(255, 254, 254, 0.12);
  border-radius: 50%;
  box-shadow:
    0 0 0 26px rgba(255, 254, 254, 0.035),
    0 0 0 58px rgba(255, 254, 254, 0.025);
  pointer-events: none;
}

.altitude__kicker {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 254, 254, 0.62);
}

.altitude__value {
  position: relative;
  display: flex;
  align-items: baseline;
  gap: 5px;
  z-index: 1;
}

.altitude__value strong {
  font-family: var(--font-display);
  font-size: var(--fs-40);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--color-on-dark);
  font-variant-numeric: tabular-nums;
}

.altitude__value span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 254, 254, 0.62);
}

.altitude__track {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 8px;
  margin-top: 2px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(255, 254, 254, 0.14);
  box-shadow: inset 0 1px 2px rgba(27, 27, 27, 0.3);
}

.altitude__track span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #7cc4c2 0%, #f7a89b 100%);
  transition: width 0.6s cubic-bezier(0.22, 0.7, 0.24, 1);
}

.altitude__gap {
  position: relative;
  z-index: 1;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  line-height: 1.5;
  letter-spacing: 0.02em;
  color: rgba(255, 254, 254, 0.6);
}

.altitude__gap strong {
  color: var(--color-on-dark);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.altitude__next {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
  width: 100%;
  margin-top: 4px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 254, 254, 0.16);
}

.altitude__next span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 254, 254, 0.62);
}

.altitude__next strong {
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--color-on-dark);
}

.altitude__next small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: rgba(255, 254, 254, 0.62);
}

.strip {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 2px;
  margin: 20px 0 30px;
  padding: 0;
}

.strip__step {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 10px 4px;
  border-top: 2px solid var(--color-line);
  text-decoration: none;
  transition: border-color 0.16s ease;
}

.strip__step.is-reached {
  border-top-color: color-mix(in srgb, var(--rank) 55%, var(--color-line));
}

.strip__step.is-current {
  border-top-color: var(--rank);
}

.strip__dot {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  margin-top: -23px;
  border: 2px solid var(--color-paper);
  border-radius: 999px;
  background: var(--color-paper-3);
  color: var(--color-ink-mute);
}

.strip__dot svg {
  width: 13px;
  height: 13px;
}

.strip__step.is-reached .strip__dot {
  background: color-mix(in srgb, var(--rank-soft) 80%, var(--color-card));
  color: var(--rank-ink);
}

.strip__step.is-current .strip__dot {
  background: var(--rank);
  color: var(--color-on-dark);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--rank) 18%, transparent);
}

.strip__name {
  display: block;
  min-height: 2.3em;
  font-size: var(--fs-11);
  font-weight: 600;
  text-align: center;
  line-height: 1.15;
  text-wrap: balance;
  color: var(--color-ink-soft);
}

.strip__step.is-current .strip__name {
  color: var(--color-ink);
}

.strip__min {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.list__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px 16px;
  margin-bottom: 12px;
}

.list__head h2 {
  font-size: var(--fs-28);
  letter-spacing: -0.02em;
}

.list__head p {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.rankcard {
  position: relative;
  display: flex;
  gap: 14px;
  padding: 18px 0;
  border-top: 1px solid color-mix(in srgb, var(--color-line) 65%, transparent);
  scroll-margin-top: 92px;
}

.rankcard:first-of-type {
  border-top: 0;
}

.rankcard__marker {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border: 1px solid color-mix(in srgb, var(--rank) 30%, var(--color-line));
  border-radius: 999px;
  background: color-mix(in srgb, var(--rank-soft) 55%, var(--color-card));
  color: var(--rank-ink);
}

.rankcard__marker svg {
  width: 19px;
  height: 19px;
}

.rankcard.is-locked .rankcard__marker {
  border-color: var(--color-line);
  background: var(--color-paper-2);
  color: var(--color-ink-mute);
}

.rankcard.is-current .rankcard__marker {
  border-color: var(--rank);
  background: var(--rank);
  color: var(--color-on-dark);
  box-shadow: 0 0 0 5px color-mix(in srgb, var(--rank) 14%, transparent);
}

.rankcard__body {
  flex: 1;
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
}

.rankcard.is-current .rankcard__body {
  border-color: color-mix(in srgb, var(--rank) 48%, var(--color-line));
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--rank-soft) 32%, transparent), transparent 46%),
    var(--color-card);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--rank) 18%, transparent);
}

.rankcard__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.rankcard__title > p:first-child {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.rankcard__title h3 {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-top: 2px;
  font-size: var(--fs-22);
  line-height: 1.05;
  letter-spacing: -0.01em;
}

.rankcard.is-locked .rankcard__title h3 {
  color: var(--color-ink-soft);
}

.here {
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--rank);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-on-dark);
}

.rankcard__tagline {
  margin-top: 3px;
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.rankcard__threshold {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
  flex: none;
}

.rankcard__threshold strong {
  font-family: var(--font-display);
  font-size: var(--fs-22);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.01em;
  color: var(--rank-ink);
  font-variant-numeric: tabular-nums;
}

.rankcard__threshold span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.rankcard__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.95fr);
  gap: 16px;
  margin-top: 13px;
  padding-top: 12px;
  border-top: 1px dashed color-mix(in srgb, var(--color-line) 80%, transparent);
}

.rankcard__perks h4,
.reward h4 {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.rankcard__perks ul {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.rankcard__perks li {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: var(--fs-11);
  line-height: 1.4;
  color: var(--color-ink-soft);
}

.rankcard.is-locked .rankcard__perks li {
  color: var(--color-ink-mute);
}

.rankcard__perks li svg {
  width: 12px;
  height: 12px;
  flex: none;
  margin-top: 2px;
  color: var(--color-moss);
}

.rankcard.is-locked .rankcard__perks li svg {
  color: var(--color-line-strong);
}

.reward {
  padding: 10px 11px;
  border-radius: 10px;
  background: var(--color-paper);
}

.reward__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.reward__kind {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.reward__kind svg {
  width: 11px;
  height: 11px;
}

.reward__status {
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--color-moss-soft);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.reward__status--convenio {
  background: var(--color-amber-soft);
  color: var(--color-amber-ink);
}

.reward__status--proximamente {
  background: var(--color-paper-3);
  color: var(--color-ink-soft);
}

.reward h4 {
  margin-top: 7px;
  font-family: var(--font-display);
  font-size: var(--fs-13);
  font-weight: 600;
  letter-spacing: -0.01em;
  text-transform: none;
  color: var(--color-ink);
}

.reward > p {
  margin-top: 3px;
  font-size: var(--fs-11);
  line-height: 1.45;
  color: var(--color-ink-mute);
}

.reward__claim {
  width: 100%;
  height: 28px;
  margin-top: 8px;
  border: 1px solid var(--rank-ink, var(--color-ink));
  border-radius: 999px;
  background: var(--rank-ink, var(--color-ink));
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-paper);
  transition: opacity 0.16s ease;
}

.reward__claim:hover {
  opacity: 0.88;
}

.reward__done {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-moss-dark);
}

.reward__done svg {
  width: 12px;
  height: 12px;
}

.reward__locked {
  display: block;
  margin-top: 8px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.04em;
  color: var(--color-ink-mute);
}

.myranks {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 14px 0 0;
  padding: 12px 0 0;
  border-top: 1px dashed var(--color-line);
  list-style: none;
}

.myranks li {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.myranks li > span {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  opacity: 0.35;
}

.myranks li.is-done > span {
  opacity: 1;
}

.myranks li.is-done {
  color: var(--color-ink-soft);
}

.myranks small {
  margin-left: auto;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
}

.points {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.points li {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0 8px;
  padding: 5px 0;
  border-top: 1px dashed color-mix(in srgb, var(--color-line) 60%, transparent);
  font-size: var(--fs-11);
  color: var(--color-ink-soft);
}

.points li:first-child {
  border-top: 0;
}

.points li strong {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-moss-dark);
}

.points li small {
  grid-column: 1 / -1;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.points__note {
  margin-top: 9px;
  padding-top: 9px;
  border-top: 1px solid var(--color-line);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.rail-note p {
  font-size: var(--fs-11);
  line-height: 1.55;
  color: var(--color-ink-mute);
}

.rail-note strong {
  color: var(--color-ink-soft);
}

@media (max-width: 1023px) {
  .hero {
    grid-template-columns: 1fr;
  }

  .altitude {
    max-width: 440px;
  }
}

@media (max-width: 760px) {
  .strip {
    display: flex;
    overflow-x: auto;
    gap: 0;
    padding-bottom: 6px;
    scrollbar-width: thin;
  }

  .strip__step {
    min-width: 88px;
  }

  .rankcard {
    gap: 8px;
    padding: 14px 0;
  }

  .rankcard__marker {
    width: 30px;
    height: 30px;
  }

  .rankcard__marker svg {
    width: 15px;
    height: 15px;
  }

  .rankcard__body {
    padding: 12px;
  }

  .rankcard__grid {
    grid-template-columns: 1fr;
  }

  .rankcard__threshold strong {
    font-size: var(--fs-18);
  }
}

@media (max-width: 420px) {
  .rankcard__marker {
    display: none;
  }

  .rankcard__head {
    gap: 8px;
  }

  .rankcard__title h3 {
    font-size: var(--fs-22);
  }
}
</style>
