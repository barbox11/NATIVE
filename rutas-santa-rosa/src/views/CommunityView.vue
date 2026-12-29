<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute as useRouterLocation, useRouter } from 'vue-router'
import { ArrowUpRight, Compass, MapPin, Plus, Sparkles, Trophy, Users } from '@lucide/vue'
import { AnimatePresence, MotionConfig, motion } from 'motion-v'

/* Curva de entrada de la casa (--ease-out): la misma familia que usa el
   resto de la capa de movimiento, para que motion-v conviva con GSAP y
   las View Transitions sin una segunda identidad de movimiento. */
const EASE_OUT: [number, number, number, number] = [0.2, 0.8, 0.2, 1]
import ChallengeCard from '@/components/social/ChallengeCard.vue'
import LeagueTable from '@/components/social/LeagueTable.vue'
import PostCard from '@/components/social/PostCard.vue'
import RankBadge from '@/components/social/RankBadge.vue'
import RankProgress from '@/components/social/RankProgress.vue'
import SocialShell from '@/components/social/SocialShell.vue'
import UserAvatar from '@/components/social/UserAvatar.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { CATEGORY_META } from '@/data/categories'
import { PLACES } from '@/data/places'
import { ROUTES } from '@/data/routes'
import { FEED_TABS } from '@/data/social'
import { useCuadernoStore } from '@/stores/cuaderno'
import { useSocialStore } from '@/stores/social'
import { formatDecimal, formatNumber } from '@/utils/format'
import { timeAgo, timeUntil } from '@/utils/time'
import type { FeedFilter } from '@/types/social'

const social = useSocialStore()
const cuaderno = useCuadernoStore()
const location = useRouterLocation()
const router = useRouter()

usePageMeta(() => ({
  title: 'Comunidad',
  description:
    'La bitácora compartida de Santa Rosa de Cabal: salidas, hallazgos y notas de quienes caminan, pedalean y acampan en el territorio. Gana huellas y sube de rango.',
}))

const stats = computed(() => social.globalStats)
const reset = computed(() => timeUntil(social.nextReset))
const activeChallenges = computed(() => social.state.challenges.filter((item) => !item.claimed).slice(0, 2))
const routes = computed(() => ROUTES.slice(0, 3))

const PAGE_SIZE = 5
const LOAD_DELAY = 300

const visibleCount = ref(PAGE_SIZE)
const loadingMore = ref(false)
const liveMessage = ref('')
const sentinel = ref<HTMLElement | null>(null)

let observer: IntersectionObserver | null = null
let loadTimer = 0

const totalPosts = computed(() => social.feedPosts.length)
const visiblePosts = computed(() => social.feedPosts.slice(0, visibleCount.value))
const hasMore = computed(() => visibleCount.value < totalPosts.value)
const remaining = computed(() => Math.max(totalPosts.value - visibleCount.value, 0))
const countLabel = computed(() => {
  if (!totalPosts.value) return 'Sin entradas'
  if (!hasMore.value) {
    return `${totalPosts.value} ${totalPosts.value === 1 ? 'entrada' : 'entradas'}`
  }
  return `${visiblePosts.value.length} de ${totalPosts.value}`
})

function setFilter(id: FeedFilter) {
  if (social.feedFilter === id) return
  social.feedFilter = id
  resetFeed()
  void nextTick(() => {
    observeSentinel()
    const feed = document.getElementById('feed')
    if (feed && feed.getBoundingClientRect().top < 0) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      feed.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    }
  })
}

function resetFeed() {
  window.clearTimeout(loadTimer)
  loadingMore.value = false
  visibleCount.value = PAGE_SIZE
  liveMessage.value = ''
}

/* --- Ámbito territorial (deep linking desde la guía) ---
   /comunidad?ruta=slug y /comunidad?lugar=id cierran el feed a ese
   territorio; el estado vive en la URL para poder compartirlo. */
const scopeLabel = computed(() => {
  const scope = social.feedScope
  if (!scope) return ''
  if (scope.kind === 'ruta') return ROUTES.find((item) => item.id === scope.id)?.name ?? ''
  return PLACES.find((item) => item.id === scope.id)?.name ?? ''
})

function syncScopeFromQuery() {
  const slug = String(location.query.ruta ?? '')
  const placeId = String(location.query.lugar ?? '')
  const before = social.feedScope ? `${social.feedScope.kind}:${social.feedScope.id}` : ''

  if (slug) {
    const found = ROUTES.find((item) => item.slug === slug || item.id === slug)
    if (found) social.setFeedScope('ruta', found.id)
    else social.clearFeedScope()
  } else if (placeId && PLACES.some((item) => item.id === placeId)) {
    social.setFeedScope('lugar', placeId)
  } else {
    social.clearFeedScope()
  }

  const after = social.feedScope ? `${social.feedScope.kind}:${social.feedScope.id}` : ''
  if (before !== after) resetFeed()
}

function clearScope() {
  social.clearFeedScope()
  void router.replace({ path: '/comunidad' })
}

/* «Cerca de ti»: las entradas de las rutas que guardaste en el Cuaderno. */
const nearPosts = computed(() =>
  cuaderno.savedRouteIds
    .flatMap((id) => social.visiblePostsForRoute(id))
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .slice(0, 3),
)

function nearRouteName(post: { routeId?: string }): string {
  return ROUTES.find((item) => item.id === post.routeId)?.name ?? ''
}

function loadMore() {
  if (!hasMore.value || loadingMore.value) return
  loadingMore.value = true
  loadTimer = window.setTimeout(() => {
    const before = visiblePosts.value.length
    visibleCount.value = Math.min(visibleCount.value + PAGE_SIZE, totalPosts.value)
    loadingMore.value = false
    const loaded = visiblePosts.value.length - before
    liveMessage.value =
      loaded === 1
        ? `Se cargó 1 entrada más. ${visibleCount.value} de ${totalPosts.value}.`
        : `Se cargaron ${loaded} entradas más. ${visibleCount.value} de ${totalPosts.value}.`
    void nextTick(observeSentinel)
  }, LOAD_DELAY)
}

function observeSentinel() {
  observer?.disconnect()
  if (observer && sentinel.value) observer.observe(sentinel.value)
}

onMounted(() => {
  syncScopeFromQuery()
  if (typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadMore()
    },
    { rootMargin: '480px 0px' },
  )
  observeSentinel()
})

watch(
  () => location.query,
  () => syncScopeFromQuery(),
)

onBeforeUnmount(() => {
  window.clearTimeout(loadTimer)
  observer?.disconnect()
  observer = null
})
</script>

<template>
  <SocialShell>
    <section class="hero" aria-labelledby="comunidad-titulo">
      <svg class="hero__topo" viewBox="0 0 900 460" fill="none" aria-hidden="true">
        <g stroke="currentColor" stroke-width="1" stroke-linecap="round">
          <path d="M-40 88c120-40 172 34 294 18s166-66 304-44 192 56 402 24" opacity="0.28" />
          <path d="M-40 134c118-36 170 30 292 14s168-60 306-38 190 50 402 22" opacity="0.24" />
          <path d="M-40 180c116-32 168 26 290 10s170-54 308-32 188 44 402 20" opacity="0.2" />
          <path d="M-40 226c114-28 166 22 288 6s172-48 310-26 186 38 402 18" opacity="0.15" />
          <path d="M-40 272c112-24 164 18 286 2s174-42 312-20 184 32 402 16" opacity="0.11" />
        </g>
      </svg>

      <div class="hero__body" v-reveal="{ y: 26, duration: 0.8 }">
        <h1 id="comunidad-titulo">
          El territorio se cuenta entre todos.
        </h1>
        <span
          class="beta-chip"
          title="NATIVE funciona sin servidor: los datos se guardan en este dispositivo"
          aria-label="NATIVE funciona sin servidor: los datos se guardan en este dispositivo"
          role="note"
        >
          Beta local
        </span>
        <p class="hero__lede">
          Cada salida deja una huella. Registra lo que caminaste, reporta cómo está el camino
          y ayuda a que la próxima persona llegue mejor preparada.
        </p>

        <div class="hero__actions">
          <RouterLink to="/publicar" class="btn btn--light">
            <Plus aria-hidden="true" />
            Registrar una salida
          </RouterLink>
          <RouterLink to="/rangos" class="btn hero__ghost">
            Cómo funcionan los rangos
            <ArrowUpRight aria-hidden="true" />
          </RouterLink>
        </div>
      </div>

      <div class="hero__side" v-reveal="{ delay: 0.18, y: 26, duration: 0.8 }">
        <dl class="hero__stats">
          <div>
            <dt>Exploradores</dt>
            <dd>{{ formatNumber(stats.members) }}</dd>
          </div>
          <div>
            <dt>Salidas este mes</dt>
            <dd>{{ formatNumber(stats.outingsMonth) }}</dd>
          </div>
          <div>
            <dt>Kilómetros del mes</dt>
            <dd>{{ formatNumber(stats.kmMonth) }}<small>km</small></dd>
          </div>
          <div>
            <dt>Reportes del mes</dt>
            <dd>{{ formatNumber(stats.reportsMonth) }}</dd>
          </div>
        </dl>

        <div class="hero__seal" aria-hidden="true">
          <span>NATIVE</span>
          <span>Club de campo</span>
          <span>2026</span>
        </div>
      </div>
    </section>

    <RouterLink v-if="!social.onboarded" to="/bienvenida" class="wz-banner">
      <span class="wz-banner__icon" aria-hidden="true"><Sparkles /></span>
      <span class="wz-banner__text">
        <strong>Crea tu perfil y activa tus 3 misiones</strong>
        <small>Tres pasos, un minuto y +15 huellas de bienvenida.</small>
      </span>
      <span class="wz-banner__cta">
        Empezar
        <ArrowUpRight aria-hidden="true" />
      </span>
    </RouterLink>

    <RouterLink to="/publicar" class="quick">
      <UserAvatar :user="social.me" :size="42" />
      <span class="quick__text">
        <strong>¿Qué traes del monte?</strong>
        <small>Una salida, un reporte del camino, una pregunta o una nota.</small>
      </span>
      <span class="quick__cta">
        <Plus aria-hidden="true" />
        Publicar
      </span>
    </RouterLink>

    <div v-if="social.feedScope && scopeLabel" class="scope-chip" role="status">
      <MapPin aria-hidden="true" />
      <span>
        Entradas de <strong>{{ scopeLabel }}</strong>
      </span>
      <button type="button" @click="clearScope">Quitar filtro</button>
    </div>

    <!-- motion-v solo aquí: la píldora compartida entre pestañas y el
         reorden/salida del feed al filtrar. GSAP (v-reveal) y las View
         Transitions (tarjeta→ficha) siguen mandando en el resto; con
         movimiento reducido, MotionConfig apaga transform/layout y
         queda solo el fundido de opacidad. -->
    <MotionConfig reduced-motion="user">
      <div id="feed" class="feedbar">
        <div class="feedbar__tabs" role="group" aria-label="Filtrar publicaciones">
          <button
            v-for="tab in FEED_TABS"
            :key="tab.id"
            type="button"
            :aria-pressed="social.feedFilter === tab.id"
            :class="{ 'is-active': social.feedFilter === tab.id }"
            @click="setFilter(tab.id)"
          >
            <motion.span
              v-if="social.feedFilter === tab.id"
              layout-id="feed-activa"
              class="feedbar__tab-pill"
              aria-hidden="true"
              :transition="{ duration: 0.32, ease: EASE_OUT }"
            />
            <span class="feedbar__tab-label">{{ tab.label }}</span>
          </button>
        </div>
        <span class="feedbar__count">{{ countLabel }}</span>
      </div>

      <div class="feed" :aria-busy="loadingMore">
        <AnimatePresence mode="popLayout">
          <motion.div
            v-for="post in visiblePosts"
            :key="post.id"
            class="feed__item"
            layout
            :initial="{ opacity: 0, y: 12 }"
            :animate="{ opacity: 1, y: 0 }"
            :exit="{ opacity: 0, y: 8, scale: 0.99 }"
            :transition="{
              duration: 0.26,
              ease: EASE_OUT,
              layout: { duration: 0.34, ease: EASE_OUT },
            }"
          >
            <PostCard :post="post" />
          </motion.div>
        </AnimatePresence>
      </div>
    </MotionConfig>

    <div ref="sentinel" class="feed-sentinel" aria-hidden="true" />

    <div v-if="loadingMore" class="feed-loading" role="status">
      <div class="feed-skeleton" aria-hidden="true">
        <div v-for="n in 2" :key="n" class="feed-skeleton__card">
          <span class="feed-skeleton__avatar" />
          <div class="feed-skeleton__body">
            <span class="feed-skeleton__line feed-skeleton__line--short" />
            <span class="feed-skeleton__line" />
            <span class="feed-skeleton__line feed-skeleton__line--medium" />
          </div>
        </div>
      </div>
      <p class="feed-loading__label">
        <span class="feed-loading__track" aria-hidden="true"><i /><i /><i /></span>
        Cargando más del monte…
      </p>
    </div>

    <div v-else-if="hasMore" class="feed-more">
      <button type="button" class="btn btn--ghost btn--sm" @click="loadMore">
        Cargar más entradas
      </button>
      <small>Quedan {{ remaining }} por descubrir</small>
    </div>

    <p v-else-if="totalPosts" class="feed-end">
      <span aria-hidden="true">—</span>
      Estás al día. {{ totalPosts }} {{ totalPosts === 1 ? 'entrada leída' : 'entradas leídas' }}.
      <a href="#feed">Volver al inicio del feed</a>
    </p>

    <p class="sr-only" aria-live="polite">{{ liveMessage }}</p>

    <div v-if="!social.feedPosts.length" class="s-empty">
      <Compass aria-hidden="true" />
      <h2>Este filtro está en silencio.</h2>
      <p>
        Todavía no hay entradas con este criterio. Cambia la pestaña o registra la primera
        salida del día.
      </p>
      <RouterLink to="/publicar" class="btn btn--primary btn--sm">Publicar ahora</RouterLink>
    </div>

    <template #rail>
      <section class="s-panel me" aria-labelledby="mi-bitacora" v-reveal="{ y: 22 }">
        <div class="me__head">
          <UserAvatar :user="social.me" :size="46" />
          <div>
            <h2 id="mi-bitacora">{{ social.me.name }}</h2>
            <p>@{{ social.me.handle }}</p>
          </div>
          <RankBadge :rank="social.myRank" size="md" />
        </div>

        <RankProgress :huellas="social.me.huellas" />

        <div class="me__stats">
          <RouterLink :to="`/perfil/${social.me.handle}`">
            <strong>{{ social.myPosts.length }}</strong>
            <span>entradas</span>
          </RouterLink>
          <RouterLink to="/cuaderno">
            <strong>{{ social.savedPosts.length }}</strong>
            <span>guardadas</span>
          </RouterLink>
          <RouterLink to="/liga">
            <strong>#{{ social.myMonthlyPosition }}</strong>
            <span>en la liga</span>
          </RouterLink>
        </div>

        <RouterLink :to="`/perfil/${social.me.handle}`" class="me__link">
          Abrir mi bitácora
          <ArrowUpRight aria-hidden="true" />
        </RouterLink>
      </section>

      <section
        class="s-panel s-panel--flush"
        aria-labelledby="liga-rail"
        v-reveal="{ delay: 0.08, y: 22 }"
      >
        <div class="s-panel__head">
          <h2 id="liga-rail" class="s-panel__title">
            <Trophy aria-hidden="true" />
            Liga del mes
          </h2>
          <RouterLink to="/liga" class="s-panel__link">Ver tabla</RouterLink>
        </div>
        <div class="s-panel__body">
          <LeagueTable :users="social.leaderboardMonthly" :limit="5" compact />
          <p class="rail-note">
            Cierra en <strong>{{ reset }}</strong> · reinicia el primer día del mes a las 00:00.
          </p>
        </div>
      </section>

      <section class="rail-challenges" aria-labelledby="retos-rail" v-reveal="{ delay: 0.16, y: 22 }">
        <div class="rail-challenges__head">
          <h2 id="retos-rail" class="s-panel__title">
            <Sparkles aria-hidden="true" />
            Retos activos
          </h2>
          <RouterLink to="/liga" class="s-panel__link">Todos</RouterLink>
        </div>
        <ChallengeCard
          v-for="challenge in activeChallenges"
          :key="challenge.id"
          :challenge="challenge"
        />
      </section>

      <section v-if="nearPosts.length" class="s-panel" aria-labelledby="cerca-rail" v-reveal="{ delay: 0.24, y: 22 }">
        <div class="s-panel__head">
          <h2 id="cerca-rail" class="s-panel__title">
            <MapPin aria-hidden="true" />
            Cerca de ti
          </h2>
          <RouterLink to="/cuaderno" class="s-panel__link">Cuaderno</RouterLink>
        </div>
        <ul class="rail-near">
          <li v-for="post in nearPosts" :key="post.id">
            <RouterLink :to="`/comunidad/${post.id}`">
              <small>{{ nearRouteName(post) }}</small>
              <strong>{{ post.title }}</strong>
              <span>{{ timeAgo(post.createdAt) }}</span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <section class="s-panel" aria-labelledby="rutas-rail" v-reveal="{ delay: 0.32, y: 22 }">
        <div class="s-panel__head">
          <h2 id="rutas-rail" class="s-panel__title">
            <Users aria-hidden="true" />
            Salir este mes
          </h2>
          <RouterLink to="/" class="s-panel__link">Índice</RouterLink>
        </div>
        <ul class="rail-routes">
          <li v-for="route in routes" :key="route.id">
            <RouterLink :to="`/rutas/${route.slug}`">
              <span
                class="rail-routes__dot"
                :style="{ background: CATEGORY_META[route.category].color }"
                aria-hidden="true"
              />
              <span class="rail-routes__text">
                <strong>{{ route.name }}</strong>
                <small>
                  {{ formatDecimal(route.distanceKm) }} km · +{{ formatNumber(route.elevationGainM) }} m
                </small>
              </span>
              <ArrowUpRight aria-hidden="true" />
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>
  </SocialShell>
</template>

<style scoped>
.hero {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 250px;
  gap: clamp(24px, 4vw, 54px);
  overflow: hidden;
  padding: clamp(26px, 4.4vw, 48px);
  border-radius: 22px;
  background:
    radial-gradient(120% 130% at 88% 4%, rgba(244, 93, 72, 0.24), transparent 52%),
    linear-gradient(152deg, #262626 0%, #202020 54%, #1b1b1b 100%);
  color: var(--color-on-dark);
  box-shadow: 0 30px 70px -46px rgba(27, 27, 27, 0.9);
}

.hero__topo {
  position: absolute;
  inset: -10% -6% auto auto;
  width: 76%;
  height: 130%;
  color: #7cc4c2;
  opacity: 0.4;
  pointer-events: none;
}

.hero__body {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
  max-width: 640px;
}

.hero h1 {
  font-size: clamp(var(--fs-40), 5.4vw, var(--fs-72));
  line-height: 1.05;
  letter-spacing: -0.02em;
  text-wrap: balance;
}

.hero h1 em {
  font-style: italic;
  color: #f7a89b;
}

/* Señal honesta: prototipo local, sin servidor. Discreta pero visible. */
.beta-chip {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  max-width: 100%;
  margin-top: -4px;
  padding: 4px 9px;
  border: 1px solid rgba(248, 245, 242, 0.32);
  border-radius: 999px;
  background: rgba(248, 245, 242, 0.12);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  line-height: 1.25;
  text-transform: uppercase;
  color: #f8f5f2;
  white-space: nowrap;
}

.hero__lede {
  max-width: 50ch;
  font-size: var(--fs-13);
  line-height: 1.65;
  color: rgba(255, 254, 254, 0.72);
  text-wrap: pretty;
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}

.hero__ghost {
  border-color: rgba(255, 254, 254, 0.28);
  background: transparent;
  color: var(--color-on-dark);
}

.hero__ghost:hover {
  border-color: rgba(255, 254, 254, 0.6);
  background: rgba(255, 254, 254, 0.08);
}

.hero__side {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 22px;
  padding-left: clamp(16px, 2.5vw, 28px);
  border-left: 1px solid rgba(255, 254, 254, 0.16);
}

.hero__stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px 16px;
  margin: 0;
}

.hero__stats dt {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 254, 254, 0.62);
}

.hero__stats dd {
  margin: 3px 0 0;
  font-family: var(--font-mono);
  font-size: var(--fs-28);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--color-on-dark);
  font-variant-numeric: tabular-nums;
}

.hero__stats dd small {
  margin-left: 2px;
  font-family: var(--font-mono);
  font-size: 0.7em;
  font-weight: 500;
  color: rgba(255, 254, 254, 0.62);
}

.hero__seal {
  display: grid;
  place-items: center;
  align-self: flex-start;
  width: 92px;
  height: 92px;
  border: 1px dashed rgba(232, 184, 119, 0.5);
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: var(--fs-9);
  line-height: 1.35;
  letter-spacing: 0.12em;
  text-align: center;
  text-transform: uppercase;
  color: #f7a89b;
  transform: rotate(-9deg);
}

.hero__seal span {
  display: block;
}

.wz-banner {
  display: flex;
  align-items: center;
  gap: 13px;
  margin-top: 18px;
  padding: 13px 16px;
  border: 1px solid color-mix(in srgb, var(--color-river) 45%, transparent);
  border-radius: 15px;
  background: color-mix(in srgb, var(--color-river) 9%, var(--color-card));
  text-decoration: none;
  transition:
    border-color 0.16s ease,
    transform 0.16s ease;
}

.wz-banner:hover {
  border-color: var(--color-river);
  transform: translateY(-1px);
}

.wz-banner__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 999px;
  background: var(--color-river);
  color: var(--color-on-dark);
}

.wz-banner__icon svg {
  width: 17px;
  height: 17px;
}

.wz-banner__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.wz-banner__text strong {
  font-size: var(--fs-16);
  font-weight: 650;
  color: var(--color-ink);
}

.wz-banner__text small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.wz-banner__cta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-river-ink);
}

.wz-banner__cta svg {
  width: 14px;
  height: 14px;
}

.quick {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 18px;
  padding: 12px 14px;
  border: 1px solid var(--color-line);
  border-radius: 15px;
  background: var(--color-card);
  text-decoration: none;
  box-shadow: 0 14px 32px -30px rgba(35, 35, 35, 0.6);
  transition:
    border-color 0.16s ease,
    transform 0.16s ease;
}

.quick:hover {
  border-color: var(--color-line-strong);
  transform: translateY(-1px);
}

.quick__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.quick__text strong {
  font-size: var(--fs-13);
  color: var(--color-ink);
}

.quick__text small {
  overflow: hidden;
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quick__cta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 34px;
  padding: 0 13px;
  border-radius: 999px;
  background: var(--color-moss);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-on-moss);
  white-space: nowrap;
}

.quick__cta svg {
  width: 14px;
  height: 14px;
}

.quick:hover .quick__cta {
  background: var(--color-moss-hover);
}

.feedbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 22px 0 12px;
}

.feedbar__tabs {
  display: flex;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-paper-2);
}

.feedbar__tabs button {
  position: relative;
  height: 29px;
  padding: 0 13px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink-mute);
  transition: color 0.16s ease;
}

/* La píldora la dibuja motion-v (layoutId): se desplaza entre pestañas
   en vez de saltar. Con movimiento reducido se coloca sin animar. */
.feedbar__tab-pill {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--color-card);
  box-shadow: 0 2px 6px -2px rgba(35, 35, 35, 0.2);
}

.feedbar__tab-label {
  position: relative;
  z-index: 1;
}

.feedbar__tabs button:hover {
  color: var(--color-ink);
}

.feedbar__tabs button.is-active {
  color: var(--color-ink);
}

.feedbar__count {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.feed {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* Envoltura de cada tarjeta para el layout/exit de motion-v: ocupa el
   ancho de la columna como ocupaba la tarjeta directamente. */
.feed__item {
  min-width: 0;
}

#feed {
  scroll-margin-top: 88px;
}

.feed-loading {
  margin-top: 14px;
}

.feed-skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.feed-skeleton__card {
  display: flex;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--color-line);
  border-radius: 16px;
  background: var(--color-card);
}

.feed-skeleton__avatar {
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 999px;
  background: var(--color-paper-3);
  animation: feed-pulse 1.6s ease-in-out infinite;
}

.feed-skeleton__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 9px;
  padding-top: 4px;
}

.feed-skeleton__line {
  height: 8px;
  border-radius: 999px;
  background: var(--color-paper-3);
  animation: feed-pulse 1.6s ease-in-out infinite;
}

.feed-skeleton__line--short {
  width: 32%;
}

.feed-skeleton__line--medium {
  width: 64%;
}

.feed-loading__label {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  margin-top: 14px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.feed-loading__track {
  display: inline-flex;
  gap: 3px;
}

.feed-loading__track i {
  width: 4px;
  height: 4px;
  border-radius: 999px;
  background: var(--color-moss);
  animation: feed-dot 1.1s ease-in-out infinite;
}

.feed-loading__track i:nth-child(2) {
  animation-delay: 0.14s;
}

.feed-loading__track i:nth-child(3) {
  animation-delay: 0.28s;
}

.feed-more {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  margin: 22px 0 4px;
}

.feed-more small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.feed-end {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 5px 8px;
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px dashed color-mix(in srgb, var(--color-line) 85%, transparent);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  line-height: 1.6;
  letter-spacing: 0.12em;
  text-align: center;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.feed-end span {
  color: var(--color-moss);
}

.feed-end a {
  color: var(--color-moss-ink);
  text-underline-offset: 3px;
}

.feed-end a:hover {
  color: var(--color-ink);
}

.feed-sentinel {
  width: 100%;
  height: 1px;
}

@keyframes feed-pulse {
  0%,
  100% {
    opacity: 0.45;
  }

  50% {
    opacity: 0.9;
  }
}

@keyframes feed-dot {
  0%,
  100% {
    opacity: 0.25;
    transform: translateY(0);
  }

  50% {
    opacity: 1;
    transform: translateY(-2px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .feed-skeleton__avatar,
  .feed-skeleton__line,
  .feed-loading__track i {
    animation: none;
  }

  .feed-skeleton__avatar,
  .feed-skeleton__line {
    opacity: 0.6;
  }
}

.me {
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.me__head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.me__head div {
  flex: 1;
  min-width: 0;
}

.me__head h2 {
  overflow: hidden;
  font-family: var(--font-sans);
  font-size: var(--fs-13);
  font-weight: 600;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.me__head p {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.me__stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 2px;
  padding-top: 11px;
  border-top: 1px dashed color-mix(in srgb, var(--color-line) 80%, transparent);
}

.me__stats a {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 0 6px;
  text-decoration: none;
  border-left: 1px solid color-mix(in srgb, var(--color-line) 55%, transparent);
}

.me__stats a:first-child {
  padding-left: 0;
  border-left: 0;
}

.me__stats strong {
  font-family: var(--font-display);
  font-size: var(--fs-18);
  font-weight: 600;
  line-height: 1;
  color: var(--color-ink);
}

.me__stats span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.me__stats a:hover strong {
  color: var(--color-moss-dark);
}

.me__link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px dashed color-mix(in srgb, var(--color-line) 80%, transparent);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
  text-decoration: none;
}

.me__link svg {
  width: 13px;
  height: 13px;
}

.me__link:hover {
  color: var(--color-ink);
}

.rail-note {
  margin-top: 9px;
  padding-top: 9px;
  border-top: 1px solid color-mix(in srgb, var(--color-line) 55%, transparent);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.rail-note strong {
  color: var(--color-ink-soft);
}

.rail-challenges {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rail-challenges__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 2px;
}

.rail-routes {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.scope-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 18px;
  padding: 9px 12px;
  border: 1px solid color-mix(in srgb, var(--color-river) 40%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-river) 8%, var(--color-card));
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-soft);
}

.scope-chip svg {
  width: 13px;
  height: 13px;
  flex: none;
  color: var(--color-river);
}

.scope-chip strong {
  color: var(--color-ink);
  font-weight: 700;
}

.scope-chip button {
  margin-left: auto;
  padding: 3px 9px;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  background: var(--color-card);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink);
  cursor: pointer;
  transition: border-color 0.14s ease;
}

.scope-chip button:hover {
  border-color: var(--color-ink);
}

.rail-near {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rail-near a {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border: 1px solid var(--color-line);
  border-radius: 11px;
  text-decoration: none;
  transition:
    border-color 0.14s ease,
    background 0.14s ease;
}

.rail-near a:hover {
  border-color: var(--color-line-strong);
  background: var(--color-paper);
}

.rail-near small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.rail-near strong {
  overflow: hidden;
  font-size: var(--fs-13);
  font-weight: 600;
  line-height: 1.3;
  color: var(--color-ink);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.rail-near span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.rail-routes a {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 4px;
  border-radius: 8px;
  text-decoration: none;
  transition: background 0.14s ease;
}

.rail-routes a:hover {
  background: var(--color-paper);
}

.rail-routes__dot {
  width: 7px;
  height: 7px;
  flex: none;
  border-radius: 999px;
}

.rail-routes__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.rail-routes__text strong {
  overflow: hidden;
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rail-routes__text small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.rail-routes a > svg {
  width: 12px;
  height: 12px;
  flex: none;
  color: var(--color-ink-mute);
}

/* 900-1023 px: el copy mantiene dos columnas, pero el raíl va apilado
   (selón bajo las métricas) y las métricas en 2×2: en una banda de
   220 px, cuatro columnas desbordaban la tarjeta. */
@media (max-width: 1023px) {
  .hero {
    grid-template-columns: minmax(0, 1fr) minmax(180px, 220px);
  }
}

@media (max-width: 640px) {
  .hero {
    grid-template-columns: 1fr;
    border-radius: 17px;
    padding: 24px 18px;
  }

  .hero__stats {
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }

  .hero__seal {
    display: none;
  }

  .hero__side {
    padding-top: 20px;
    padding-left: 0;
    border-top: 1px solid rgba(255, 254, 254, 0.16);
    border-left: 0;
  }

  .quick {
    align-items: flex-start;
    padding: 11px 12px;
  }

  .quick__text small {
    white-space: normal;
  }

  .quick__cta {
    align-self: center;
    padding: 0 10px;
  }

  .quick__cta svg {
    display: none;
  }

  .feedbar {
    flex-wrap: wrap;
  }

  .feedbar__tabs {
    overflow-x: auto;
    max-width: 100%;
  }

  .feedbar__count {
    width: 100%;
  }

  .feedbar__tabs button {
    padding: 0 11px;
    white-space: nowrap;
  }
}
</style>
