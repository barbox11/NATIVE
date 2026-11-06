<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUpRight, Award, Crown, Sparkles, Trophy, Users } from '@lucide/vue'
import ChallengeCard from '@/components/social/ChallengeCard.vue'
import LeagueTable from '@/components/social/LeagueTable.vue'
import RankBadge from '@/components/social/RankBadge.vue'
import RankProgress from '@/components/social/RankProgress.vue'
import SocialShell from '@/components/social/SocialShell.vue'
import UserAvatar from '@/components/social/UserAvatar.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { rankFor } from '@/data/ranks'
import { useSocialStore } from '@/stores/social'
import { formatNumber } from '@/utils/format'
import { timeUntil } from '@/utils/time'

const social = useSocialStore()

usePageMeta(() => ({
  title: 'Liga semanal',
  description:
    'La liga de la comunidad NATIVE: huellas ganadas en la semana, retos activos y premios de temporada en Santa Rosa de Cabal.',
}))

const podium = computed(() => social.leaderboardWeekly.slice(0, 3))
const reset = computed(() => timeUntil(social.nextReset))
const activeChallenges = computed(() => social.state.challenges)
const myWeekly = computed(() => social.me.weeklyHuellas)
const gapToNext = computed(() => {
  const position = social.myWeeklyPosition
  if (position <= 1) return 0
  const above = social.leaderboardWeekly[position - 2]
  return above ? Math.max(0, above.weeklyHuellas - myWeekly.value) : 0
})

const rules = [
  {
    title: 'Cuenta la semana, no el histórico',
    text: 'La liga mide las huellas ganadas desde el lunes. Tu rango total nunca baja por inactividad.',
  },
  {
    title: 'Grupos de treinta por cercanía',
    text: 'Cada grupo reúne exploradores de la misma zona. El top tres asciende al grupo siguiente.',
  },
  {
    title: 'La temporada dura ocho semanas',
    text: 'Al cerrar, las tres primeras posiciones reciben insignia, mención y recompensas de aliados.',
  },
]
</script>

<template>
  <SocialShell>
    <header class="s-page-head">
      <p class="s-kicker">Temporada 2026 · Liga semanal</p>
      <div class="s-page-head__row">
        <h1>La montaña también <em>se juega.</em></h1>
        <div class="countdown">
          <span>Cierra en</span>
          <strong>{{ reset }}</strong>
          <small>lunes · 00:00</small>
        </div>
      </div>
      <p class="s-page-head__lede">
        Aquí no gana quien más publica, sino quien más camina y mejor reporta. Cada semana
        las huellas vuelven a cero en la liga; tu rango, en cambio, se queda contigo.
      </p>
    </header>

    <section class="podium" aria-labelledby="podio-title">
      <h2 id="podio-title" class="sr-only">Podio de la semana</h2>

      <div
        v-for="(user, index) in podium"
        :key="user.id"
        class="podium__spot"
        :class="`podium__spot--${index + 1}`"
      >
        <div class="podium__person">
          <span class="podium__avatar">
            <UserAvatar :user="user" :size="index === 0 ? 74 : 58" />
            <Crown v-if="index === 0" class="podium__crown" aria-hidden="true" />
          </span>
          <strong>{{ user.name }}</strong>
          <RankBadge :rank="rankFor(user.huellas)" />
          <span class="podium__score">{{ formatNumber(user.weeklyHuellas) }} huellas</span>
        </div>
        <div class="podium__base">
          <span>{{ index + 1 }}°</span>
          <small>{{ ['Oro', 'Plata', 'Bronce'][index] }}</small>
        </div>
      </div>
    </section>

    <section class="s-panel s-panel--flush league" aria-labelledby="tabla-title">
      <div class="s-panel__head">
        <h2 id="tabla-title" class="s-panel__title">
          <Trophy aria-hidden="true" />
          Tabla de la semana
        </h2>
        <span class="league__hint">Huellas ganadas desde el lunes</span>
      </div>
      <div class="s-panel__body">
        <LeagueTable :users="social.leaderboardWeekly" :limit="20" label="Clasificación semanal" />
      </div>
    </section>

    <section class="challenges" aria-labelledby="retos-title">
      <div class="challenges__head">
        <h2 id="retos-title">Retos de la semana</h2>
        <span>Tres activos · uno se puede reclamar al completarlo</span>
      </div>
      <div class="challenges__grid">
        <ChallengeCard v-for="challenge in activeChallenges" :key="challenge.id" :challenge="challenge" />
      </div>
    </section>

    <section class="rules" aria-labelledby="reglas-title">
      <div class="rules__intro">
        <p class="s-kicker">Cómo se lee la liga</p>
        <h2 id="reglas-title">Competir sin <em>romper el bosque.</em></h2>
        <p>
          Las reacciones no dan huellas y las salidas duplicadas restan. La liga premia el
          recorrido real y el reporte que ayuda a otras personas.
        </p>
        <RouterLink to="/rangos" class="rules__link">
          Ver el sistema de rangos
          <ArrowUpRight aria-hidden="true" />
        </RouterLink>
      </div>

      <ol class="rules__list">
        <li v-for="(rule, index) in rules" :key="rule.title">
          <span>{{ String(index + 1).padStart(2, '0') }}</span>
          <div>
            <h3>{{ rule.title }}</h3>
            <p>{{ rule.text }}</p>
          </div>
        </li>
      </ol>
    </section>

    <template #rail>
      <section class="s-panel myweek" aria-labelledby="misemana-title">
        <div class="s-panel__head">
          <h2 id="misemana-title" class="s-panel__title">
            <Sparkles aria-hidden="true" />
            Tu semana
          </h2>
          <span class="myweek__pos">#{{ social.myWeeklyPosition }}</span>
        </div>

        <div class="myweek__who">
          <UserAvatar :user="social.me" :size="38" />
          <div>
            <strong>{{ social.me.name }}</strong>
            <span>@{{ social.me.handle }}</span>
          </div>
          <RankBadge :rank="social.myRank" />
        </div>

        <p class="myweek__score">
          <strong>{{ formatNumber(myWeekly) }}</strong>
          <span>huellas esta semana</span>
        </p>

        <p v-if="gapToNext > 0" class="myweek__gap">
          A {{ formatNumber(gapToNext) }} huellas de la persona que tienes arriba.
        </p>
        <p v-else class="myweek__gap">Estás liderando tu grupo esta semana.</p>

        <RankProgress :huellas="social.me.huellas" />

        <RouterLink :to="`/perfil/${social.me.handle}`" class="myweek__link">
          Ver mi bitácora
          <ArrowUpRight aria-hidden="true" />
        </RouterLink>
      </section>

      <section class="s-panel" aria-labelledby="premios-title">
        <div class="s-panel__head">
          <h2 id="premios-title" class="s-panel__title">
            <Award aria-hidden="true" />
            Premios de temporada
          </h2>
        </div>
        <ul class="prizes">
          <li>
            <span class="prizes__icon prizes__icon--gold"><Crown aria-hidden="true" /></span>
            <div>
              <strong>Primer lugar</strong>
              <span>Insignia de cumbre y kit de campo NATIVE.</span>
            </div>
          </li>
          <li>
            <span class="prizes__icon"><Trophy aria-hidden="true" /></span>
            <div>
              <strong>Segundo lugar</strong>
              <span>Parche bordado y salida guiada.</span>
            </div>
          </li>
          <li>
            <span class="prizes__icon"><Users aria-hidden="true" /></span>
            <div>
              <strong>Tercer lugar</strong>
              <span>Mención en el perfil y café aliado.</span>
            </div>
          </li>
        </ul>
        <p class="prizes__note">
          Las recompensas físicas se entregan mediante convenios locales. Por ahora se
          muestran como “por canjear”.
        </p>
      </section>

      <section class="s-panel rail-cta">
        <p class="rail-cta__kicker">Una salida más</p>
        <p class="rail-cta__text">
          Registra lo que caminaste esta semana y mueve tu posición en la tabla.
        </p>
        <RouterLink to="/publicar" class="btn btn--primary btn--sm">Publicar salida</RouterLink>
      </section>
    </template>
  </SocialShell>
</template>

<style scoped>
.countdown {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  padding-left: 16px;
  border-left: 1px solid var(--color-line);
}

.countdown span,
.countdown small {
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.countdown strong {
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: -0.02em;
  color: var(--color-clay-ink);
  font-variant-numeric: tabular-nums;
}

.podium {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: end;
  gap: 8px;
  margin: 22px 0 18px;
  padding: 22px 16px 0;
  border: 1px solid var(--color-line);
  border-radius: 18px;
  background:
    radial-gradient(90% 120% at 50% 0%, color-mix(in srgb, var(--color-amber-soft) 40%, transparent), transparent 62%),
    var(--color-card);
  overflow: hidden;
}

.podium__spot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  min-width: 0;
}

.podium__spot--1 {
  order: 2;
}

.podium__spot--2 {
  order: 1;
}

.podium__spot--3 {
  order: 3;
}

.podium__person {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding-bottom: 12px;
  text-align: center;
}

.podium__avatar {
  position: relative;
  margin-bottom: 2px;
}

.podium__crown {
  position: absolute;
  top: -12px;
  left: 50%;
  width: 22px;
  height: 22px;
  color: var(--color-amber);
  transform: translateX(-50%) rotate(-6deg);
  filter: drop-shadow(0 2px 3px rgba(122, 90, 16, 0.3));
}

.podium__person > strong {
  display: -webkit-box;
  overflow: hidden;
  max-width: 100%;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--color-ink);
  text-wrap: balance;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.podium__score {
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--color-ink-mute);
  font-variant-numeric: tabular-nums;
}

.podium__base {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  width: 100%;
  padding: 8px 4px;
  border-radius: 8px 8px 0 0;
  background: var(--color-paper-2);
  color: var(--color-ink-soft);
}

.podium__spot--1 .podium__base {
  height: 86px;
  background: linear-gradient(180deg, #f4e8c8, #e8d3a0);
  color: #7a5a10;
}

.podium__spot--2 .podium__base {
  height: 64px;
  background: linear-gradient(180deg, #e9ece4, #d7ddd3);
  color: #4c5b4e;
}

.podium__spot--3 .podium__base {
  height: 48px;
  background: linear-gradient(180deg, #f3e2da, #e6cec2);
  color: #8c4430;
}

.podium__base span {
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 600;
  line-height: 1;
}

.podium__base small {
  font-family: var(--font-mono);
  font-size: 7px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.league {
  margin-top: 16px;
}

.league__hint {
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.challenges {
  margin-top: 30px;
}

.challenges__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px 16px;
  margin-bottom: 12px;
}

.challenges__head h2 {
  font-size: 28px;
  letter-spacing: -0.025em;
}

.challenges__head span {
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.challenges__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.rules {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: clamp(22px, 4vw, 44px);
  margin-top: 36px;
  padding: clamp(22px, 4vw, 34px);
  border-radius: 18px;
  background: var(--color-paper-2);
}

.rules__intro {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.rules__intro h2 {
  font-size: clamp(28px, 3.5vw, 38px);
  line-height: 1;
  letter-spacing: -0.03em;
}

.rules__intro h2 em {
  font-style: italic;
  color: var(--color-moss-dark);
}

.rules__intro > p {
  max-width: 42ch;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--color-ink-soft);
}

.rules__link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
  text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, var(--color-moss) 32%, transparent);
}

.rules__link svg {
  width: 13px;
  height: 13px;
}

.rules__list {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rules__list li {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-top: 1px solid color-mix(in srgb, var(--color-line-strong) 55%, transparent);
}

.rules__list li:first-child {
  padding-top: 0;
  border-top: 0;
}

.rules__list > li > span {
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--color-ink-mute);
}

.rules__list h3 {
  font-family: var(--font-sans);
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0;
}

.rules__list p {
  margin-top: 3px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.myweek {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.myweek__pos {
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--color-moss-dark);
}

.myweek__who {
  display: flex;
  align-items: center;
  gap: 8px;
}

.myweek__who div {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.myweek__who strong {
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-ink);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.myweek__who span {
  font-family: var(--font-mono);
  font-size: 8px;
  color: var(--color-ink-mute);
}

.myweek__score {
  display: flex;
  align-items: baseline;
  gap: 5px;
  padding-top: 10px;
  border-top: 1px dashed var(--color-line);
}

.myweek__score strong {
  font-family: var(--font-display);
  font-size: 34px;
  font-weight: 600;
  line-height: 0.9;
  letter-spacing: -0.035em;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.myweek__score span {
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.myweek__gap {
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.myweek__link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px dashed var(--color-line);
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
  text-decoration: none;
}

.myweek__link svg {
  width: 13px;
  height: 13px;
}

.prizes {
  display: flex;
  flex-direction: column;
  gap: 11px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.prizes li {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.prizes__icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 999px;
  background: var(--color-paper-2);
  color: var(--color-ink-soft);
}

.prizes__icon--gold {
  background: #f4e8c8;
  color: #7a5a10;
}

.prizes__icon svg {
  width: 15px;
  height: 15px;
}

.prizes li div {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.prizes strong {
  font-size: 11.5px;
  color: var(--color-ink);
}

.prizes span {
  font-size: 10px;
  line-height: 1.4;
  color: var(--color-ink-mute);
}

.prizes__note {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--color-line);
  font-family: var(--font-mono);
  font-size: 8px;
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.rail-cta {
  background: var(--color-moss-soft);
  border-color: color-mix(in srgb, var(--color-moss) 25%, var(--color-line));
}

.rail-cta__kicker {
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.rail-cta__text {
  margin: 5px 0 10px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--color-ink-soft);
}

@media (max-width: 760px) {
  .rules {
    grid-template-columns: 1fr;
  }

  .challenges__grid {
    grid-template-columns: 1fr;
  }

  .podium {
    padding-right: 8px;
    padding-left: 8px;
  }

  .podium__person > strong {
    max-width: 90px;
  }

  .podium__score {
    font-size: 8px;
  }

  .countdown {
    padding-left: 0;
    border-left: 0;
  }
}

@media (max-width: 460px) {
  .podium__person :deep(.rank) {
    display: none;
  }

  .podium__person > strong {
    font-size: 11.5px;
  }

  .podium__spot--1 .podium__base {
    height: 68px;
  }

  .podium__spot--2 .podium__base {
    height: 54px;
  }

  .podium__spot--3 .podium__base {
    height: 42px;
  }

  .podium__base span {
    font-size: 20px;
  }
}
</style>
