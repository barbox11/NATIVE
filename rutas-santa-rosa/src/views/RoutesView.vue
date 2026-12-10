<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDown, ArrowRight, ArrowUpRight } from '@lucide/vue'
import ElevationProfile from '@/components/routes/ElevationProfile.vue'
import HeroLandscape from '@/components/routes/HeroLandscape.vue'
import RouteArt from '@/components/routes/RouteArt.vue'
import PostArt from '@/components/social/PostArt.vue'
import RankBadge from '@/components/social/RankBadge.vue'
import UserAvatar from '@/components/social/UserAvatar.vue'
import SiteFooter from '@/components/ui/SiteFooter.vue'
import SiteHeader from '@/components/ui/SiteHeader.vue'
import { CATEGORY_META, CATEGORY_ORDER, type CategoryId } from '@/data/categories'
import { rankFor, RANKS } from '@/data/ranks'
import { ROUTES, routeIndex, type TrailRoute } from '@/data/routes'
import { usePageMeta } from '@/composables/usePageMeta'
import { useScrollProgress } from '@/composables/useScrollProgress'
import { useSocialStore } from '@/stores/social'
import { DIFFICULTY_LABEL, formatDecimal, formatDuration, formatNumber } from '@/utils/format'
import { timeAgo } from '@/utils/time'

const active = ref<CategoryId | 'todos'>('todos')
const hero = ref<HTMLElement | null>(null)
const progress = useScrollProgress(hero)
const social = useSocialStore()

const featuredPosts = computed(() =>
  social.state.posts.filter((post) => post.authorId !== social.me.id).slice(0, 3),
)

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
  jsonLd: {
    '@type': 'WebSite',
    name: 'NATIVE · Rutas de Santa Rosa de Cabal',
    description:
      'Guía de campo y bitácora compartida de los senderos, ríos y cafetales de Santa Rosa de Cabal.',
    inLanguage: 'es-CO',
    publisher: {
      '@type': 'Organization',
      name: 'NATIVE',
      areaServed: { '@type': 'Place', name: 'Santa Rosa de Cabal, Risaralda, Colombia' },
    },
  },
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
                    :style="{
                      '--cat': CATEGORY_META[route.category].light,
                      '--cat-ink': CATEGORY_META[route.category].ink,
                    }"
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

      <!-- Comunidad: la bitácora compartida -->
      <section class="community" aria-labelledby="community-title">
        <div class="wrap">
          <header class="community__head" v-reveal>
            <div>
              <p class="community__kicker">Comunidad · Bitácora compartida</p>
              <h2 id="community-title">Lo que el territorio <em>contó este mes.</em></h2>
            </div>
            <div class="community__aside">
              <p>
                Salidas, hallazgos y notas de quienes caminan Santa Rosa. Cada entrada suma
                huellas, y las huellas abren rangos y recompensas.
              </p>
              <div class="community__actions">
                <RouterLink to="/comunidad" class="btn btn--primary">
                  Entrar a la comunidad
                  <ArrowRight aria-hidden="true" />
                </RouterLink>
                <RouterLink to="/publicar" class="btn btn--ghost">Publicar una salida</RouterLink>
              </div>
            </div>
          </header>

          <div class="community__grid">
            <RouterLink
              v-for="post in featuredPosts"
              :key="post.id"
              :to="`/comunidad/${post.id}`"
              class="note-card"
              v-reveal
            >
              <span class="note-card__art">
                <PostArt
                  :seed="post.photos[0]?.seed ?? 11"
                  :category="post.category"
                  :alt="post.photos[0]?.alt ?? post.title"
                  :src="post.photos[0]?.src"
                  quiet
                />
              </span>
              <span class="note-card__body">
                <span class="note-card__meta">
                  <UserAvatar :user="social.userById(post.authorId)" :size="24" :ring="false" />
                  <span>{{ social.userById(post.authorId).name }}</span>
                  <RankBadge :rank="rankFor(social.userById(post.authorId).huellas)" />
                </span>
                <strong>{{ post.title }}</strong>
                <span class="note-card__foot">
                  <span v-if="post.stats">
                    {{ formatDecimal(post.stats.distanceKm) }} km · +{{
                      formatNumber(post.stats.elevationGainM)
                    }}
                    m
                  </span>
                  <span v-else>{{ CATEGORY_META[post.category].short }}</span>
                  <span>{{ timeAgo(post.createdAt) }}</span>
                </span>
              </span>
            </RouterLink>
          </div>

          <div class="community__band" v-reveal>
            <dl class="community__stats">
              <div>
                <dt>Exploradores</dt>
                <dd>{{ formatNumber(social.globalStats.members) }}</dd>
              </div>
              <div>
                <dt>Salidas este mes</dt>
                <dd>{{ formatNumber(social.globalStats.outingsMonth) }}</dd>
              </div>
              <div>
                <dt>Entradas verificadas</dt>
                <dd>{{ formatNumber(social.globalStats.verified) }}</dd>
              </div>
            </dl>

            <div class="community__ranks">
              <span
                v-for="rank in RANKS"
                :key="rank.id"
                :class="{ 'is-current': rank.id === social.myRank.id }"
              >
                {{ rank.name }}
              </span>
              <RouterLink to="/rangos" class="community__ranks-link">
                Subir de rango
                <ArrowUpRight aria-hidden="true" />
              </RouterLink>
            </div>
          </div>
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
                <span class="steps__no" aria-hidden="true">
                  {{ String(position + 1).padStart(2, '0') }}
                </span>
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
  background: var(--color-paper);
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
  --hero-scrim-top: rgba(248, 245, 242, 0.5);
  --hero-scrim-bottom: var(--color-paper);
  --hero-glow: rgba(35, 35, 35, 0.04);
  background: var(--color-paper);
  color: var(--color-ink);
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
    linear-gradient(180deg, var(--hero-scrim-top) 0%, transparent 34%, transparent 58%, var(--hero-scrim-bottom) 100%),
    radial-gradient(90% 60% at 50% 42%, var(--hero-glow) 0%, transparent 70%);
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
  color: var(--color-moss-dark);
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
  font-size: clamp(92px, 15.6vw, 230px);
  font-weight: 800;
  line-height: 0.8;
  letter-spacing: -0.048em;
  color: var(--color-ink);
  animation: hero-rise 1.05s cubic-bezier(0.16, 0.84, 0.3, 1) 0.06s both;
}

.hero__tagline {
  margin-top: 12px;
  font-family: var(--font-accent);
  font-style: italic;
  font-size: clamp(24px, 3.2vw, 46px);
  font-weight: 400;
  line-height: 1;
  letter-spacing: -0.015em;
  color: var(--color-amber-ink);
  animation: hero-rise 1.05s cubic-bezier(0.16, 0.84, 0.3, 1) 0.14s both;
}

.hero__lede {
  max-width: 50ch;
  margin-top: 22px;
  font-size: clamp(13.5px, 1.2vw, 16px);
  line-height: 1.6;
  color: var(--color-ink-soft);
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
  background: var(--color-moss);
  color: var(--color-on-moss);
}

.hero__pill--solid:hover {
  background: var(--color-moss-hover);
  transform: translateY(-2px);
  box-shadow: 0 18px 34px -20px rgba(7, 128, 128, 0.7);
}

.hero__pill--ghost {
  border-color: var(--color-overlay-line);
  color: var(--color-overlay-ink);
}

.hero__pill--ghost:hover {
  border-color: var(--color-overlay-ink);
  background: var(--color-overlay-wash);
}

.hero__meta {
  margin-top: 24px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
  animation: hero-rise 1.05s cubic-bezier(0.16, 0.84, 0.3, 1) 0.38s both;
}

.hero__foot {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 3;
  border-top: 1px solid var(--color-overlay-line);
  background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--color-paper) 72%, transparent));
}

/* La barra inferior móvil ocupa el borde: la franja «Desliza» se sube justo
   encima para seguir visible. */
@media (max-width: 899px) {
  .hero__foot {
    bottom: var(--snav-space);
  }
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
  color: var(--color-ink-mute);
}

.hero__scroll {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--color-amber-ink);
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
  background: var(--color-overlay-ink);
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
  color: var(--color-moss-dark);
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
  color: var(--color-ink);
  text-wrap: balance;
}

.sec__title em {
  font-style: italic;
  color: var(--color-amber-ink);
}

.sec__note {
  max-width: 38ch;
  font-size: 13px;
  line-height: 1.6;
  color: var(--color-ink-soft);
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
  color: var(--color-amber-ink);
  font-variant-numeric: tabular-nums;
}

/* ------------------------------------------------------------------
   Terrenos
------------------------------------------------------------------ */
.terrains {
  position: relative;
  padding: clamp(64px, 8vw, 116px) 0;
  border-top: 1px solid var(--color-line);
  background: var(--color-paper);
  color: var(--color-ink);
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
  border: 1px solid var(--color-line-strong);
  border-radius: 16px;
  background: var(--color-card);
  color: var(--color-on-dark);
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
    rgba(27, 27, 27, 0.04) 0%,
    rgba(27, 27, 27, 0.12) 42%,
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
  /* La franja superior de la lámina es papel fijo: la tinta no cambia de tema. */
  color: color-mix(in srgb, var(--color-inverse-ink) 78%, transparent);
}

.terrain__icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid color-mix(in srgb, var(--color-inverse-ink) 22%, transparent);
  border-radius: 999px;
  background: rgba(248, 245, 242, 0.62);
  backdrop-filter: blur(5px);
  color: var(--color-inverse-ink);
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
  box-shadow: 0 0 0 4px rgba(255, 254, 254, 0.12);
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
  color: rgba(255, 254, 254, 0.7);
}

.terrain:hover .terrain__art {
  transform: scale(1.06);
  filter: brightness(1.08);
}

.terrain:hover .terrain__icon {
  transform: translate(2px, -2px);
  background: var(--color-inverse-surface);
  color: var(--color-inverse-ink);
}

.terrain:focus-visible {
  outline: 2px solid var(--color-moss);
  outline-offset: 3px;
}

/* ------------------------------------------------------------------
   Índice de rutas
------------------------------------------------------------------ */
.routes {
  padding: clamp(64px, 8vw, 116px) 0;
  border-top: 1px solid var(--color-line);
  background: var(--color-paper);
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
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-ink-soft);
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.chip:hover {
  border-color: var(--color-ink);
  background: var(--color-card);
  color: var(--color-ink);
}

.chip__dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--chip);
}

.chip__dot--all {
  background: linear-gradient(135deg, #7cc4c2 0 50%, #8ecdd8 50% 100%);
}

.chip__count {
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 500;
  color: var(--color-ink-mute);
  font-variant-numeric: tabular-nums;
}

.chip.is-active {
  border-color: var(--color-ink);
  background: var(--color-ink);
  color: var(--color-paper);
}

.chip.is-active .chip__count {
  color: color-mix(in srgb, var(--color-paper) 66%, transparent);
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
  border-top: 1px solid var(--color-line);
  transition: background 0.25s ease;
}

.rrow:hover {
  background: color-mix(in srgb, var(--color-card) 62%, transparent);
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
  font-size: 9px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.rrow__no {
  font-weight: 600;
  color: var(--color-amber-ink);
  font-variant-numeric: tabular-nums;
}

.rrow__cat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--cat-ink, var(--cat));
}

.rrow__cat i {
  width: 6px;
  height: 6px;
  border-radius: 999px;
}

.rrow__difficulty {
  margin-left: auto;
  padding: 3px 8px;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  color: var(--color-ink-soft);
}

.rrow h3 {
  margin-top: 14px;
  font-size: clamp(24px, 2.35vw, 34px);
  line-height: 1;
  letter-spacing: -0.035em;
  text-wrap: balance;
}

.rrow h3 a {
  color: var(--color-ink);
  text-decoration: none;
  transition: color 0.2s ease;
}

.rrow h3 a:hover {
  color: var(--color-moss-dark);
}

.rrow__summary {
  display: -webkit-box;
  margin-top: 10px;
  overflow: hidden;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--color-ink-soft);
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

.rrow__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 18px 0 0;
  padding: 12px 0;
  border-top: 1px solid var(--color-line);
  border-bottom: 1px solid var(--color-line);
}

.rrow__stats dt {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.rrow__stats dd {
  margin: 4px 0 0;
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--color-ink);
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
  color: var(--color-moss-dark);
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
  border: 1px solid var(--color-line-strong);
  border-radius: 14px;
  background: var(--color-card);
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
  background: rgba(35, 35, 35, 0.82);
  backdrop-filter: blur(6px);
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.04em;
  color: #fffefe;
  font-variant-numeric: tabular-nums;
}

.routes__empty {
  margin-top: 24px;
  font-size: 13px;
  color: var(--color-ink-soft);
}

/* ------------------------------------------------------------------
   Comunidad: bitácora compartida
------------------------------------------------------------------ */
.community {
  position: relative;
  overflow: hidden;
  padding: clamp(62px, 8vw, 110px) 0;
  border-top: 1px solid var(--color-line-strong);
  background:
    radial-gradient(80% 90% at 12% 0%, rgba(7, 128, 128, 0.08), transparent 58%),
    radial-gradient(70% 80% at 100% 100%, rgba(244, 93, 72, 0.09), transparent 62%),
    var(--color-paper-2);
  color: var(--color-ink);
}

.community__head {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
  align-items: end;
  gap: clamp(20px, 4vw, 52px);
}

.community__kicker {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.community__kicker::before {
  content: "";
  width: 22px;
  height: 1px;
  background: currentColor;
  opacity: 0.6;
}

.community__head h2 {
  font-size: clamp(34px, 4.6vw, 58px);
  line-height: 0.98;
  letter-spacing: -0.035em;
  text-wrap: balance;
}

.community__head h2 em {
  font-style: italic;
  color: var(--color-moss-dark);
}

.community__aside {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.community__aside > p {
  max-width: 46ch;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--color-ink-soft);
}

.community__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.community__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-top: 30px;
}

.note-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
  text-decoration: none;
  transition:
    border-color 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.note-card:hover {
  border-color: var(--color-line-strong);
  box-shadow: 0 18px 36px -28px rgba(35, 35, 35, 0.55);
  transform: translateY(-2px);
}

.note-card__art {
  display: block;
  height: 148px;
  overflow: hidden;
}

.note-card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px 13px;
}

.note-card__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--color-ink-mute);
}

.note-card__meta > span:nth-child(2) {
  overflow: hidden;
  max-width: 120px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.note-card__body > strong {
  display: -webkit-box;
  overflow: hidden;
  font-family: var(--font-display);
  font-size: 19px;
  font-weight: 600;
  line-height: 1.14;
  letter-spacing: -0.02em;
  color: var(--color-ink);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.note-card:hover .note-card__body > strong {
  color: var(--color-moss-dark);
}

.note-card__foot {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px dashed color-mix(in srgb, var(--color-line) 80%, transparent);
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--color-ink-mute);
}

.community__band {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px 24px;
  margin-top: 16px;
  padding: 13px 16px;
  border: 1px solid var(--color-line);
  border-radius: 12px;
  background: color-mix(in srgb, var(--color-card) 56%, transparent);
}

.community__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0;
  margin: 0;
}

.community__stats > div {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding-right: 16px;
}

.community__stats > div + div {
  padding-left: 16px;
  border-left: 1px solid var(--color-line);
}

.community__stats dt {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.community__stats dd {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.community__ranks {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px;
}

.community__ranks > span {
  padding: 3px 7px;
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.community__ranks > span.is-current {
  background: var(--color-moss);
  color: var(--color-on-dark);
}

.community__ranks-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 5px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
  text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, var(--color-moss) 35%, transparent);
}

.community__ranks-link svg {
  width: 11px;
  height: 11px;
}

@media (max-width: 900px) {
  .community__head {
    grid-template-columns: 1fr;
  }

  .community__grid {
    grid-template-columns: 1fr 1fr;
  }

  .note-card:last-child {
    display: none;
  }
}

@media (max-width: 620px) {
  .community__grid {
    grid-template-columns: 1fr;
  }

  .note-card:last-child {
    display: flex;
  }

  .community__band {
    align-items: flex-start;
  }

  .community__ranks {
    display: none;
  }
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
  color: var(--color-moss-ink);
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
  color: var(--color-ink-mute);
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
  box-shadow: 0 28px 54px -40px rgba(35, 35, 35, 0.85);
}

.note__tape {
  position: absolute;
  top: -12px;
  left: 50%;
  width: 104px;
  height: 24px;
  background: rgba(244, 93, 72, 0.24);
  border-right: 1px dashed rgba(244, 93, 72, 0.3);
  border-left: 1px dashed rgba(244, 93, 72, 0.3);
  transform: translateX(-50%) rotate(2deg);
}

.note__label {
  font-family: var(--font-mono);
  font-size: 9px;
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
  color: var(--color-moss-ink);
  font-variant-numeric: tabular-nums;
}

/* ------------------------------------------------------------------
   Mapa colaborativo
------------------------------------------------------------------ */
.invite {
  position: relative;
  overflow: hidden;
  padding: clamp(64px, 8vw, 112px) 0;
  border-top: 1px solid var(--color-line);
  background: var(--color-paper);
  color: var(--color-ink);
}

.invite__topo {
  position: absolute;
  top: -12%;
  right: -6%;
  width: 68%;
  height: auto;
  color: var(--color-moss);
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
  color: var(--color-moss-dark);
}

.invite h2 {
  margin-top: 16px;
  font-size: clamp(40px, 5.8vw, 86px);
  line-height: 0.92;
  letter-spacing: -0.045em;
}

.invite h2 em {
  font-style: italic;
  color: var(--color-amber-ink);
}

.invite p {
  max-width: 44ch;
  margin-top: 18px;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--color-ink-soft);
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
  border-top: 1px solid var(--color-line);
}

.invite__facts strong {
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--color-amber-ink);
  font-variant-numeric: tabular-nums;
}

.invite__facts span {
  max-width: 12ch;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  text-align: right;
  text-transform: uppercase;
  color: var(--color-ink-mute);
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

  /* La mono de datos es más ancha: en pantallas de 320 px el valor de
     duración necesita poder partirse para no abrir scroll horizontal. */
  .rrow__stats dd {
    white-space: normal;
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
