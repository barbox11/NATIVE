<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDown, ArrowRight, ArrowUpRight } from '@lucide/vue'
import ElevationProfile from '@/components/routes/ElevationProfile.vue'
import HeroLandscape from '@/components/routes/HeroLandscape.vue'
import RouteArt from '@/components/routes/RouteArt.vue'
import SiteFooter from '@/components/ui/SiteFooter.vue'
import SiteHeader from '@/components/ui/SiteHeader.vue'
import { CATEGORY_META, CATEGORY_ORDER, type CategoryId } from '@/data/categories'
import { ROUTES, routeIndex, type TrailRoute } from '@/data/routes'
import { usePageMeta } from '@/composables/usePageMeta'
import { useScrollProgress } from '@/composables/useScrollProgress'
import { DIFFICULTY_LABEL, formatDecimal, formatDuration, formatNumber } from '@/utils/format'

const active = ref<CategoryId | 'todos'>('todos')
const hero = ref<HTMLElement | null>(null)
const progress = useScrollProgress(hero)

const CATEGORY_DESC: Record<CategoryId, string> = {
  sendero: 'Niebla, helechos y filos.',
  rio: 'Termales, pozos y cascadas.',
  ciclismo: 'Café, lomo y destapado.',
  acampada: 'Noche alta, fogón y silencio.',
}

const categories = computed(() =>
  CATEGORY_ORDER.map((id) => ({
    id,
    label: CATEGORY_META[id].label,
    short: CATEGORY_META[id].short,
    color: CATEGORY_META[id].color,
    light: CATEGORY_META[id].light,
    desc: CATEGORY_DESC[id],
    count: ROUTES.filter((route) => route.category === id).length,
  })),
)

const filteredRoutes = computed(() =>
  active.value === 'todos' ? ROUTES : ROUTES.filter((route) => route.category === active.value),
)

const lead = computed(() => ROUTES[0])

const totals = computed(() => {
  const km = ROUTES.reduce((sum, route) => sum + route.distanceKm, 0)
  const gain = ROUTES.reduce((sum, route) => sum + route.elevationGainM, 0)
  return { km: Math.round(km), gain }
})

const steps = [
  {
    title: 'Elige por terreno',
    text: 'Río, sendero, ciclorruta o acampada. El filtro del índice separa lo que se camina de lo que se pedalea.',
  },
  {
    title: 'Lee el perfil',
    text: 'Antes que la distancia, mira el desnivel: dice más del esfuerzo real que cualquier kilómetro suelto.',
  },
  {
    title: 'Sal y registra',
    text: 'Descarga la traza, avisa tu hora de regreso y vuelve con una nota nueva para el cuaderno.',
  },
]

function routeFor(category: CategoryId): TrailRoute {
  return ROUTES.find((route) => route.category === category) ?? ROUTES[0]
}

function durationOf(route: TrailRoute): string {
  return route.durationLabel ?? formatDuration(route.durationMin)
}

function pickCategory(category: CategoryId) {
  active.value = category
  document.getElementById('rutas')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

usePageMeta(() => ({
  title: 'Rutas de Santa Rosa de Cabal',
  description:
    'Seis rutas trazadas a mano entre termales, filos de niebla y cafetales de Santa Rosa de Cabal. Perfil de elevación, paradas y traza GPX descargable.',
}))
</script>

<template>
  <div class="site">
    <SiteHeader overlay />

    <main id="contenido" tabindex="-1">
      <!-- Portada inmersiva -->
      <section ref="hero" class="hero" :style="{ '--p': progress }">
        <HeroLandscape class="hero__land" :progress="progress" />
        <div class="hero__shade" aria-hidden="true" />

        <div class="hero__inner wrap">
          <p class="hero__kicker">Guía de campo · Eje Cafetero</p>
          <h1 class="hero__title">Rutas</h1>
          <p class="hero__tagline">de Santa Rosa de Cabal</p>
          <p class="hero__lede">
            Seis recorridos trazados a mano entre termales, filos de niebla y cafetales. Elige uno
            y abre su mapa.
          </p>

          <div class="hero__actions">
            <a href="#rutas" class="hero__pill hero__pill--solid">
              Explorar rutas
              <ArrowDown aria-hidden="true" />
            </a>
            <RouterLink to="/mapa" class="hero__pill hero__pill--ghost">
              Mapa general
              <ArrowUpRight aria-hidden="true" />
            </RouterLink>
          </div>

          <p class="hero__meta">
            {{ String(ROUTES.length).padStart(2, '0') }} rutas · {{ formatNumber(totals.km) }} km ·
            {{ formatNumber(totals.gain) }} m de desnivel · 14 puntos
          </p>
        </div>

        <div class="hero__foot">
          <div class="wrap hero__foot-inner">
            <span>4°52′N · 75°37′O</span>
            <span class="hero__scroll"><i aria-hidden="true" />Desliza</span>
            <span>1.710 m s. n. m.</span>
          </div>
        </div>
      </section>

      <!-- Terrenos -->
      <section class="terrains">
        <div class="wrap">
          <header class="sec" v-reveal>
            <p class="sec__kicker">Explora por terreno</p>
            <div class="sec__row">
              <h2 class="sec__title">Cuatro formas de <em>entrar</em> al bosque.</h2>
              <p class="sec__note">
                Ríos, senderos, ciclorrutas y acampadas. Elige un terreno y el índice se filtra
                solo.
              </p>
            </div>
          </header>

          <div class="terrains__grid">
            <button
              v-for="(category, position) in categories"
              :key="category.id"
              type="button"
              class="terrain"
              v-reveal="position * 90"
              :aria-label="`Ver las rutas de ${category.label}`"
              @click="pickCategory(category.id)"
            >
              <span class="terrain__art">
                <RouteArt :route="routeFor(category.id)" quiet />
              </span>
              <span class="terrain__veil" aria-hidden="true" />

              <span class="terrain__top">
                <span class="terrain__count">
                  / {{ String(category.count).padStart(2, '0') }} rutas
                </span>
                <span class="terrain__icon">
                  <ArrowUpRight aria-hidden="true" />
                </span>
              </span>

              <span class="terrain__body">
                <span
                  class="terrain__dot"
                  :style="{ background: category.color }"
                  aria-hidden="true"
                />
                <span class="terrain__name">{{ category.label }}</span>
                <span class="terrain__desc">{{ category.desc }}</span>
              </span>
            </button>
          </div>
        </div>
      </section>

      <!-- Índice de rutas -->
      <section id="rutas" class="routes">
        <div class="wrap">
          <header class="sec sec--split" v-reveal>
            <div>
              <p class="sec__kicker">El índice</p>
              <h2 class="sec__title">Seis rutas, <em>una por página.</em></h2>
            </div>
            <div class="sec__side">
              <p class="sec__note">
                Cada ficha incluye la traza completa, el perfil de elevación y las paradas con
                agua, sombra o refugio.
              </p>
              <span class="sec__count">
                {{ String(filteredRoutes.length).padStart(2, '0') }} /
                {{ String(ROUTES.length).padStart(2, '0') }}
              </span>
            </div>
          </header>

          <div class="filters" role="group" aria-label="Filtrar rutas por terreno" v-reveal="80">
            <button
              type="button"
              class="chip"
              :class="{ 'is-active': active === 'todos' }"
              :aria-pressed="active === 'todos'"
              @click="active = 'todos'"
            >
              <span class="chip__dot chip__dot--all" aria-hidden="true" />
              Todas
              <span class="chip__count">{{ ROUTES.length }}</span>
            </button>

            <button
              v-for="category in categories"
              :key="category.id"
              type="button"
              class="chip"
              :class="{ 'is-active': active === category.id }"
              :style="{ '--chip': category.color }"
              :aria-pressed="active === category.id"
              @click="active = category.id"
            >
              <span class="chip__dot" aria-hidden="true" />
              {{ category.label }}
              <span class="chip__count">{{ category.count }}</span>
            </button>
          </div>

          <TransitionGroup name="card" tag="div" class="routes__grid">
            <article
              v-for="(route, position) in filteredRoutes"
              :key="route.id"
              class="rrow"
              v-reveal="Math.min(position, 3) * 70"
            >
              <div class="rrow__text">
                <div class="rrow__top">
                  <span class="rrow__no">{{ String(routeIndex(route)).padStart(2, '0') }}</span>
                  <span
                    class="rrow__cat"
                    :style="{ '--cat': CATEGORY_META[route.category].light }"
                  >
                    <i
                      :style="{ background: CATEGORY_META[route.category].color }"
                      aria-hidden="true"
                    />
                    {{ CATEGORY_META[route.category].short }}
                  </span>
                  <span class="rrow__difficulty">{{ DIFFICULTY_LABEL[route.difficulty] }}</span>
                </div>

                <h3>
                  <RouterLink :to="`/rutas/${route.slug}`">{{ route.name }}</RouterLink>
                </h3>
                <p class="rrow__summary">{{ route.summary }}</p>

                <dl class="rrow__stats">
                  <div>
                    <dt>Distancia</dt>
                    <dd>{{ formatDecimal(route.distanceKm) }} km</dd>
                  </div>
                  <div>
                    <dt>Desnivel</dt>
                    <dd>+{{ formatNumber(route.elevationGainM) }} m</dd>
                  </div>
                  <div>
                    <dt>Duración</dt>
                    <dd>{{ durationOf(route) }}</dd>
                  </div>
                </dl>

                <RouterLink :to="`/rutas/${route.slug}`" class="rrow__cta">
                  Abrir ruta
                  <ArrowUpRight aria-hidden="true" />
                </RouterLink>
              </div>

              <RouterLink
                :to="`/rutas/${route.slug}`"
                class="rrow__media"
                :aria-label="`Abrir la ruta ${route.name}`"
              >
                <span class="rrow__frame">
                  <RouteArt :route="route" />
                </span>
                <span class="rrow__km">{{ formatDecimal(route.distanceKm) }} km</span>
              </RouterLink>
            </article>
          </TransitionGroup>

          <p v-if="!filteredRoutes.length" class="routes__empty">
            Todavía no hay rutas de ese terreno. Vuelve a “Todas” para ver el índice completo.
          </p>
        </div>
      </section>

      <!-- Método de campo -->
      <section id="como-funciona" class="method">
        <div class="wrap">
          <header class="method__head" v-reveal>
            <p class="method__kicker">Método de campo</p>
            <h2>Tres pasos antes de <em>calzarte.</em></h2>
            <p>
              No hace falta experiencia: cada ficha está escrita para decidir en cinco minutos y
              caminar con la información justa.
            </p>
          </header>

          <div class="method__grid">
            <ol class="steps">
              <li v-for="(step, position) in steps" :key="step.title" v-reveal="position * 90">
                <span class="steps__no">{{ String(position + 1).padStart(2, '0') }}</span>
                <div>
                  <h3>{{ step.title }}</h3>
                  <p>{{ step.text }}</p>
                </div>
              </li>
            </ol>

            <aside class="note" v-reveal="140">
              <span class="note__tape" aria-hidden="true" />
              <p class="note__label">Nota de campo · ruta 01</p>
              <p class="note__quote">
                “El cañón tiene su propio clima: sale con sol y vuelve con lluvia.”
              </p>
              <div class="note__profile" aria-hidden="true">
                <ElevationProfile
                  :samples="lead.profile"
                  :distance-km="lead.distanceKm"
                  :color="CATEGORY_META[lead.category].ink"
                  compact
                />
              </div>
              <div class="note__foot">
                <span>{{ lead.name }}</span>
                <strong>+{{ formatNumber(lead.elevationGainM) }} m</strong>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <!-- Mapa colaborativo -->
      <section class="invite">
        <svg class="invite__topo" viewBox="0 0 760 420" fill="none" aria-hidden="true">
          <g stroke="currentColor" stroke-width="1" stroke-linecap="round">
            <path d="M-30 60c110-30 152 30 262 16s150-56 272-36 172 46 296 20" opacity="0.5" />
            <path d="M-30 96c108-26 150 26 260 12s152-50 274-30 170 40 296 16" opacity="0.42" />
            <path d="M-30 132c106-22 148 22 258 8s154-44 276-24 168 34 296 12" opacity="0.34" />
            <path d="M-30 168c104-18 146 18 256 4s156-38 278-18 166 28 296 8" opacity="0.27" />
            <path d="M-30 204c102-14 144 14 254 0s158-32 280-12 164 22 296 4" opacity="0.2" />
            <path d="M-30 240c100-10 142 10 252-4s160-26 282-6 162 16 296 0" opacity="0.14" />
          </g>
        </svg>

        <div class="wrap invite__inner">
          <div class="invite__copy" v-reveal>
            <p class="sec__kicker">Mapa colaborativo</p>
            <h2>Los catorce puntos,<br /><em>en una sola carta.</em></h2>
            <p>
              Filtra por río, sendero, ciclismo o acampada. Cada punto guarda coordenadas, acceso y
              señales de campo.
            </p>
            <RouterLink to="/mapa" class="hero__pill hero__pill--solid">
              Abrir el mapa general
              <ArrowRight aria-hidden="true" />
            </RouterLink>
          </div>

          <ul class="invite__facts" v-reveal="120">
            <li>
              <strong>14</strong>
              <span>puntos cartografiados</span>
            </li>
            <li>
              <strong>04</strong>
              <span>terrenos distintos</span>
            </li>
            <li>
              <strong>{{ formatNumber(totals.km) }}</strong>
              <span>kilómetros de traza</span>
            </li>
          </ul>
        </div>
      </section>
    </main>

    <SiteFooter />
  </div>
</template>

<style scoped>
.site {
  position: relative;
  z-index: 1;
  min-height: 100%;
  background: var(--color-night);
}

.wrap {
  width: min(1320px, 100% - 48px);
  margin: 0 auto;
}

/* ------------------------------------------------------------------
   Hero inmersivo
------------------------------------------------------------------ */
.hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100svh;
  overflow: hidden;
  background: var(--color-night);
  color: var(--color-paper);
}

.hero__land {
  position: absolute;
  inset: 0;
}

.hero__shade {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background:
    linear-gradient(180deg, rgba(6, 17, 11, 0.56) 0%, rgba(6, 17, 11, 0.1) 34%, rgba(6, 17, 11, 0.04) 56%, rgba(10, 25, 18, 0.9) 100%),
    radial-gradient(90% 60% at 50% 42%, rgba(6, 17, 11, 0.42) 0%, transparent 70%);
}

.hero__inner {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 124px 0 136px;
  text-align: center;
  transform: translate3d(0, calc(var(--p) * 54px), 0);
  opacity: calc(1 - var(--p) * 1.2);
}

.hero__kicker {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--color-moss-light);
  animation: hero-rise 0.9s cubic-bezier(0.16, 0.84, 0.3, 1) both;
}

.hero__kicker::before,
.hero__kicker::after {
  content: '';
  width: 30px;
  height: 1px;
  background: currentColor;
  opacity: 0.45;
}

.hero__title {
  margin-top: 18px;
  font-size: clamp(92px, 16.5vw, 244px);
  font-weight: 600;
  line-height: 0.76;
  letter-spacing: -0.058em;
  color: var(--color-paper);
  text-shadow: 0 26px 70px rgba(0, 0, 0, 0.35);
  animation: hero-rise 1.05s cubic-bezier(0.16, 0.84, 0.3, 1) 0.06s both;
}

.hero__tagline {
  margin-top: 12px;
  font-family: var(--font-display);
  font-style: italic;
  font-size: clamp(22px, 3vw, 43px);
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--color-amber-light);
  animation: hero-rise 1.05s cubic-bezier(0.16, 0.84, 0.3, 1) 0.14s both;
}

.hero__lede {
  max-width: 50ch;
  margin-top: 22px;
  font-size: clamp(13.5px, 1.2vw, 16px);
  line-height: 1.6;
  color: var(--color-night-soft);
  animation: hero-rise 1.05s cubic-bezier(0.16, 0.84, 0.3, 1) 0.22s both;
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 30px;
  animation: hero-rise 1.05s cubic-bezier(0.16, 0.84, 0.3, 1) 0.3s both;
}

.hero__pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 48px;
  padding: 0 24px;
  border: 1px solid transparent;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.01em;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.hero__pill svg {
  width: 16px;
  height: 16px;
}

.hero__pill--solid {
  background: var(--color-paper);
  color: var(--color-ink);
}

.hero__pill--solid:hover {
  background: #fffdf7;
  transform: translateY(-2px);
  box-shadow: 0 18px 34px -20px rgba(0, 0, 0, 0.9);
}

.hero__pill--ghost {
  border-color: rgba(244, 241, 232, 0.32);
  color: var(--color-paper);
}

.hero__pill--ghost:hover {
  border-color: var(--color-paper);
  background: rgba(244, 241, 232, 0.08);
}

.hero__meta {
  margin-top: 24px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--color-night-mute);
  animation: hero-rise 1.05s cubic-bezier(0.16, 0.84, 0.3, 1) 0.38s both;
}

.hero__foot {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 3;
  border-top: 1px solid rgba(244, 241, 232, 0.14);
  background: linear-gradient(180deg, rgba(10, 25, 18, 0), rgba(10, 25, 18, 0.55));
}

.hero__foot-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 58px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--color-night-mute);
}

.hero__scroll {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--color-amber-light);
}

.hero__scroll i {
  position: relative;
  display: block;
  width: 1px;
  height: 22px;
  overflow: hidden;
  background: currentColor;
}

.hero__scroll i::after {
  content: '';
  position: absolute;
  top: -8px;
  left: 0;
  width: 1px;
  height: 8px;
  background: var(--color-paper);
  animation: scroll-drop 2.2s ease-in-out infinite;
}

@keyframes hero-rise {
  from {
    opacity: 0;
    transform: translate3d(0, 28px, 0);
    filter: blur(6px);
  }
  to {
    opacity: 1;
    transform: none;
    filter: none;
  }
}

@keyframes scroll-drop {
  0% {
    transform: translateY(0);
    opacity: 0;
  }
  25% {
    opacity: 1;
  }
  100% {
    transform: translateY(30px);
    opacity: 0;
  }
}

/* ------------------------------------------------------------------
   Cabeceras de sección
------------------------------------------------------------------ */
.sec {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.sec__kicker,
.method__kicker {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.sec__kicker {
  color: var(--color-moss-light);
}

.sec__kicker::before,
.method__kicker::before {
  content: '';
  width: 28px;
  height: 1px;
  background: currentColor;
}

.sec__row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 40px;
}

.sec__title {
  max-width: 18ch;
  font-size: clamp(38px, 5.2vw, 76px);
  line-height: 0.93;
  letter-spacing: -0.045em;
  color: var(--color-paper);
  text-wrap: balance;
}

.sec__title em {
  font-style: italic;
  color: var(--color-amber-light);
}

.sec__note {
  max-width: 38ch;
  font-size: 13px;
  line-height: 1.6;
  color: var(--color-night-soft);
}

.sec--split {
  flex-direction: row;
  align-items: flex-end;
  justify-content: space-between;
  gap: clamp(30px, 5vw, 80px);
}

.sec__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 14px;
  max-width: 40ch;
  text-align: right;
}

.sec__count {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--color-amber-light);
  font-variant-numeric: tabular-nums;
}

/* ------------------------------------------------------------------
   Terrenos
------------------------------------------------------------------ */
.terrains {
  position: relative;
  padding: clamp(64px, 8vw, 116px) 0;
  border-top: 1px solid var(--color-night-line);
  background: var(--color-night);
}

.terrains__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-top: clamp(30px, 4vw, 50px);
}

.terrain {
  position: relative;
  display: block;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  padding: 0;
  border: 1px solid var(--color-night-line);
  border-radius: 16px;
  background: var(--color-night-2);
  color: var(--color-paper);
  text-align: left;
}

.terrain__art {
  position: absolute;
  inset: 0;
  display: block;
  transition:
    transform 1s cubic-bezier(0.2, 0.7, 0.2, 1),
    filter 0.5s ease;
}

.terrain__veil {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(10, 25, 18, 0.04) 0%,
    rgba(10, 25, 18, 0.12) 42%,
    rgba(8, 20, 14, 0.94) 100%
  );
}

.terrain__top {
  position: absolute;
  top: 14px;
  left: 14px;
  right: 14px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(20, 38, 28, 0.78);
}

.terrain__icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid rgba(20, 38, 28, 0.22);
  border-radius: 999px;
  background: rgba(255, 253, 247, 0.62);
  backdrop-filter: blur(5px);
  color: var(--color-ink);
  transition:
    background 0.2s ease,
    color 0.2s ease,
    transform 0.2s ease;
}

.terrain__icon svg {
  width: 14px;
  height: 14px;
}

.terrain__body {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 16px;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
}

.terrain__dot {
  width: 8px;
  height: 8px;
  margin-bottom: 5px;
  border-radius: 999px;
  box-shadow: 0 0 0 4px rgba(244, 241, 232, 0.12);
}

.terrain__name {
  font-family: var(--font-display);
  font-size: clamp(22px, 2.1vw, 31px);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
}

.terrain__desc {
  font-size: 11.5px;
  line-height: 1.4;
  color: rgba(244, 241, 232, 0.7);
}

.terrain:hover .terrain__art {
  transform: scale(1.06);
  filter: brightness(1.08);
}

.terrain:hover .terrain__icon {
  transform: translate(2px, -2px);
  background: var(--color-paper);
  color: var(--color-ink);
}

.terrain:focus-visible {
  outline: 2px solid var(--color-amber-light);
  outline-offset: 3px;
}

/* ------------------------------------------------------------------
   Índice de rutas
------------------------------------------------------------------ */
.routes {
  padding: clamp(64px, 8vw, 116px) 0;
  border-top: 1px solid var(--color-night-line);
  background: var(--color-night);
  scroll-margin-top: 84px;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 26px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--color-night-line);
  border-radius: 999px;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-night-soft);
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.chip:hover {
  border-color: rgba(244, 241, 232, 0.32);
  background: rgba(244, 241, 232, 0.06);
  color: var(--color-paper);
}

.chip__dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--chip);
}

.chip__dot--all {
  background: linear-gradient(135deg, #9fc7ac 0 50%, #7fd0e6 50% 100%);
}

.chip__count {
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 500;
  color: var(--color-night-mute);
  font-variant-numeric: tabular-nums;
}

.chip.is-active {
  border-color: var(--color-paper);
  background: var(--color-paper);
  color: var(--color-ink);
}

.chip.is-active .chip__count {
  color: var(--color-ink-mute);
}

.routes__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: clamp(28px, 4vw, 64px);
  margin-top: 20px;
}

.rrow {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.8fr);
  align-items: stretch;
  gap: 20px;
  min-height: 292px;
  padding: 26px 0;
  border-top: 1px solid var(--color-night-line);
  transition: background 0.25s ease;
}

.rrow:hover {
  background: rgba(244, 241, 232, 0.025);
}

.rrow__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.rrow__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-night-mute);
}

.rrow__no {
  font-weight: 600;
  color: var(--color-amber-light);
  font-variant-numeric: tabular-nums;
}

.rrow__cat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--cat);
}

.rrow__cat i {
  width: 6px;
  height: 6px;
  border-radius: 999px;
}

.rrow__difficulty {
  margin-left: auto;
  padding: 3px 8px;
  border: 1px solid var(--color-night-line);
  border-radius: 999px;
  color: var(--color-night-soft);
}

.rrow h3 {
  margin-top: 14px;
  font-size: clamp(24px, 2.35vw, 34px);
  line-height: 1;
  letter-spacing: -0.035em;
  text-wrap: balance;
}

.rrow h3 a {
  color: var(--color-paper);
  text-decoration: none;
  transition: color 0.2s ease;
}

.rrow h3 a:hover {
  color: var(--color-amber-light);
}

.rrow__summary {
  display: -webkit-box;
  margin-top: 10px;
  overflow: hidden;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--color-night-soft);
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

.rrow__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 18px 0 0;
  padding: 12px 0;
  border-top: 1px solid var(--color-night-line);
  border-bottom: 1px solid var(--color-night-line);
}

.rrow__stats dt {
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-night-mute);
}

.rrow__stats dd {
  margin: 4px 0 0;
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--color-paper);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.rrow__cta {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  align-self: flex-start;
  margin-top: auto;
  padding-top: 14px;
  font-size: 12px;
  font-weight: 700;
  color: var(--color-amber-light);
  text-decoration: none;
}

.rrow__cta svg {
  width: 15px;
  height: 15px;
  transition: transform 0.2s ease;
}

.rrow:hover .rrow__cta svg {
  transform: translate(2px, -2px);
}

.rrow__media {
  position: relative;
  display: block;
  min-height: 240px;
  overflow: hidden;
  border: 1px solid var(--color-night-line);
  border-radius: 14px;
  background: var(--color-paper-2);
}

.rrow__frame {
  position: absolute;
  inset: 0;
  display: block;
  transition: transform 0.9s cubic-bezier(0.2, 0.7, 0.2, 1);
}

.rrow:hover .rrow__frame {
  transform: scale(1.045);
}

.rrow__km {
  position: absolute;
  left: 10px;
  bottom: 10px;
  z-index: 2;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(8, 20, 14, 0.74);
  backdrop-filter: blur(6px);
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.04em;
  color: var(--color-paper);
  font-variant-numeric: tabular-nums;
}

.routes__empty {
  margin-top: 24px;
  font-size: 13px;
  color: var(--color-night-soft);
}

/* ------------------------------------------------------------------
   Método de campo (papel)
------------------------------------------------------------------ */
.method {
  position: relative;
  padding: clamp(64px, 9vw, 124px) 0;
  background: var(--color-paper);
  color: var(--color-ink);
}

.method::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.55;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.035'/%3E%3C/svg%3E");
}

.method__head {
  position: relative;
  z-index: 1;
  max-width: 760px;
}

.method__kicker {
  color: var(--color-amber-ink);
}

.method__head h2 {
  margin-top: 16px;
  font-size: clamp(40px, 5.6vw, 82px);
  line-height: 0.92;
  letter-spacing: -0.045em;
  text-wrap: balance;
}

.method__head h2 em {
  font-style: italic;
  color: var(--color-moss);
}

.method__head p {
  max-width: 52ch;
  margin-top: 18px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--color-ink-soft);
}

.method__grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(300px, 0.72fr);
  align-items: start;
  gap: clamp(34px, 5vw, 86px);
  margin-top: clamp(34px, 5vw, 58px);
}

.steps {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.steps li {
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr);
  gap: 22px;
  padding: 26px 0;
  border-top: 1px solid var(--color-line);
}

.steps li:first-child {
  padding-top: 0;
  border-top: 0;
}

.steps__no {
  font-family: var(--font-display);
  font-size: 48px;
  font-weight: 600;
  line-height: 0.78;
  letter-spacing: -0.04em;
  color: var(--color-paper-3);
  font-variant-numeric: tabular-nums;
}

.steps h3 {
  font-size: clamp(20px, 2vw, 27px);
  line-height: 1.05;
  letter-spacing: -0.03em;
}

.steps p {
  max-width: 46ch;
  margin-top: 7px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--color-ink-mute);
}

.note {
  position: relative;
  padding: 26px 22px 18px;
  border: 1px solid var(--color-line);
  border-radius: 3px;
  background: var(--color-card);
  transform: rotate(-1.2deg);
  box-shadow: 0 28px 54px -40px rgba(20, 38, 28, 0.85);
}

.note__tape {
  position: absolute;
  top: -12px;
  left: 50%;
  width: 104px;
  height: 24px;
  background: rgba(201, 123, 46, 0.24);
  border-right: 1px dashed rgba(201, 123, 46, 0.3);
  border-left: 1px dashed rgba(201, 123, 46, 0.3);
  transform: translateX(-50%) rotate(2deg);
}

.note__label {
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.note__quote {
  margin-top: 12px;
  font-family: var(--font-display);
  font-size: clamp(18px, 1.75vw, 23px);
  line-height: 1.3;
  letter-spacing: -0.02em;
  color: var(--color-ink);
}

.note__profile {
  height: 44px;
  margin-top: 18px;
  color: var(--color-moss);
}

.note__foot {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--color-line);
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--color-ink-mute);
}

.note__foot strong {
  color: var(--color-moss);
  font-variant-numeric: tabular-nums;
}

/* ------------------------------------------------------------------
   Mapa colaborativo
------------------------------------------------------------------ */
.invite {
  position: relative;
  overflow: hidden;
  padding: clamp(64px, 8vw, 112px) 0;
  border-top: 1px solid var(--color-night-line);
  background: var(--color-night-2);
  color: var(--color-paper);
}

.invite__topo {
  position: absolute;
  top: -12%;
  right: -6%;
  width: 68%;
  height: auto;
  color: var(--color-moss-light);
  opacity: 0.16;
  pointer-events: none;
}

.invite::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.4;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.05'/%3E%3C/svg%3E");
}

.invite__inner {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 48px;
}

.invite__copy .sec__kicker {
  color: var(--color-moss-light);
}

.invite h2 {
  margin-top: 16px;
  font-size: clamp(40px, 5.8vw, 86px);
  line-height: 0.92;
  letter-spacing: -0.045em;
}

.invite h2 em {
  font-style: italic;
  color: var(--color-amber-light);
}

.invite p {
  max-width: 44ch;
  margin-top: 18px;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--color-night-soft);
}

.invite__copy .hero__pill {
  margin-top: 26px;
}

.invite__facts {
  display: grid;
  gap: 14px;
  min-width: 210px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.invite__facts li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 20px;
  padding-top: 12px;
  border-top: 1px solid var(--color-night-line);
}

.invite__facts strong {
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--color-amber-light);
  font-variant-numeric: tabular-nums;
}

.invite__facts span {
  max-width: 12ch;
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.1em;
  text-align: right;
  text-transform: uppercase;
  color: var(--color-night-mute);
}

/* ------------------------------------------------------------------
   Responsive
------------------------------------------------------------------ */
@media (max-width: 1180px) {
  .routes__grid {
    grid-template-columns: 1fr;
  }

  .rrow {
    grid-template-columns: minmax(0, 1fr) minmax(0, 0.72fr);
    min-height: 272px;
  }
}

@media (max-width: 1023px) {
  .wrap {
    width: calc(100% - 40px);
  }

  .terrains__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .terrain {
    aspect-ratio: 4 / 3.4;
  }

  .method__grid {
    grid-template-columns: 1fr;
  }

  .note {
    max-width: 420px;
    margin-top: 8px;
  }
}

@media (max-width: 860px) {
  .sec__row,
  .sec--split {
    flex-direction: column;
    align-items: flex-start;
    gap: 18px;
  }

  .sec__side {
    align-items: flex-start;
    max-width: 52ch;
    text-align: left;
  }

  .invite__inner {
    grid-template-columns: 1fr;
    align-items: start;
    gap: 34px;
  }

  .invite__facts {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    min-width: 0;
    gap: 12px;
  }

  .invite__facts li {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  .invite__facts span {
    max-width: none;
    text-align: left;
  }
}

@media (max-width: 767px) {
  .wrap {
    width: calc(100% - 32px);
  }

  .hero {
    min-height: max(640px, 100svh);
  }

  .hero__inner {
    padding: 104px 0 120px;
  }

  .hero__title {
    font-size: clamp(84px, 26vw, 132px);
  }

  .hero__tagline {
    font-size: clamp(21px, 6.4vw, 30px);
  }

  .hero__lede {
    max-width: 34ch;
    font-size: 13.5px;
  }

  .hero__pill {
    height: 46px;
    padding: 0 20px;
    font-size: 12.5px;
  }

  .hero__meta {
    max-width: 38ch;
    line-height: 1.7;
  }

  .hero__foot-inner span:last-child {
    display: none;
  }

  .hero__foot-inner {
    justify-content: space-between;
  }

  .rrow {
    grid-template-columns: 1fr;
    gap: 16px;
    min-height: 0;
    padding: 22px 0;
  }

  .rrow__media {
    order: -1;
    min-height: 0;
    aspect-ratio: 16 / 10;
  }

  .rrow__summary {
    -webkit-line-clamp: 2;
  }

  .rrow__stats {
    margin-top: 14px;
  }

  .rrow__cta {
    padding-top: 12px;
  }

  .terrain {
    aspect-ratio: 4 / 4.6;
  }

  .terrain__body {
    left: 13px;
    right: 13px;
    bottom: 13px;
  }

  .terrain__top {
    top: 11px;
    left: 11px;
    right: 11px;
  }

  .terrain__desc {
    display: none;
  }

  .steps li {
    grid-template-columns: 58px minmax(0, 1fr);
    gap: 16px;
    padding: 22px 0;
  }

  .steps__no {
    font-size: 38px;
  }

  .note {
    transform: rotate(-0.8deg);
  }
}

@media (max-width: 520px) {
  .hero__actions {
    width: 100%;
  }

  .hero__pill {
    flex: 1;
  }

  .filters {
    gap: 6px;
  }

  .chip {
    height: 32px;
    padding: 0 10px;
    font-size: 11.5px;
  }

  .invite__facts {
    grid-template-columns: 1fr;
  }

  .invite__facts li {
    flex-direction: row;
    align-items: baseline;
  }
}

@media (max-height: 720px) and (min-width: 768px) {
  .hero__title {
    font-size: clamp(78px, 13vw, 160px);
  }

  .hero__lede {
    display: none;
  }

  .hero__inner {
    padding: 100px 0 100px;
  }
}
</style>
