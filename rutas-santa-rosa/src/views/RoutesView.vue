<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowDown, ArrowRight, ArrowUpRight } from '@lucide/vue'
import SiteFooter from '@/components/ui/SiteFooter.vue'
import SiteHeader from '@/components/ui/SiteHeader.vue'
import ElevationProfile from '@/components/routes/ElevationProfile.vue'
import RouteArt from '@/components/routes/RouteArt.vue'
import RouteCard from '@/components/routes/RouteCard.vue'
import { CATEGORY_META, type CategoryId } from '@/data/categories'
import { ROUTES, routeIndex } from '@/data/routes'
import { formatDecimal, formatNumber } from '@/utils/format'

const active = ref<CategoryId | 'todos'>('todos')

const categories = computed(() =>
  (Object.keys(CATEGORY_META) as CategoryId[]).map((id) => ({
    id,
    label: CATEGORY_META[id].label,
    color: CATEGORY_META[id].color,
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

onMounted(() => {
  document.title = 'Rutas · Santa Rosa de Cabal'
})
</script>

<template>
  <div class="site">
    <SiteHeader />

    <main>
      <!-- Portada -->
      <section class="wrap hero">
        <div class="hero__copy">
          <p class="eyebrow">Guía de campo · Eje Cafetero</p>
          <h1>Rutas para<br /><em>perderse</em> con método.</h1>
          <p class="hero__lede">
            Seis recorridos trazados a mano por Santa Rosa de Cabal: termales, filos de niebla,
            ciclorrutas de café y noches de campaña. Elige una y abre su mapa.
          </p>

          <div class="hero__actions">
            <a href="#rutas" class="btn btn--primary">
              Ver las rutas
              <ArrowDown aria-hidden="true" />
            </a>
            <RouterLink to="/mapa" class="btn btn--ghost">
              Mapa general
              <ArrowUpRight aria-hidden="true" />
            </RouterLink>
          </div>

          <dl class="hero__stats">
            <div>
              <dt>Rutas</dt>
              <dd>{{ String(ROUTES.length).padStart(2, '0') }}</dd>
            </div>
            <div>
              <dt>Kilómetros</dt>
              <dd>{{ formatNumber(totals.km) }}</dd>
            </div>
            <div>
              <dt>Desnivel</dt>
              <dd>{{ formatNumber(totals.gain) }}<small>m</small></dd>
            </div>
            <div>
              <dt>Puntos</dt>
              <dd>14</dd>
            </div>
          </dl>
        </div>

        <div class="cover">
          <div class="cover__frame">
            <RouteArt :route="lead" />
          </div>

          <div class="cover__tape" aria-hidden="true" />

          <div class="cover__chip">
            <div class="cover__chip-head">
              <span>Perfil · ruta 01</span>
              <strong>+{{ lead.elevationGainM }} m</strong>
            </div>
            <ElevationProfile
              :samples="lead.profile"
              :distance-km="lead.distanceKm"
              :color="CATEGORY_META[lead.category].color"
              compact
            />
          </div>

          <div class="cover__caption">
            <span>Ruta 01 · {{ lead.name }}</span>
            <span>{{ formatDecimal(lead.distanceKm) }} km</span>
          </div>
        </div>
      </section>

      <!-- Índice -->
      <section id="rutas" class="wrap index">
        <div class="index__head">
          <div>
            <p class="eyebrow">El índice</p>
            <h2>Seis maneras de <em>salir</em></h2>
          </div>
          <p class="index__note">
            Cada ficha incluye la traza completa, el perfil de elevación y las paradas con agua,
            sombra o refugio.
          </p>
        </div>

        <div class="filters" role="group" aria-label="Filtrar rutas por terreno">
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

        <TransitionGroup name="card" tag="div" class="route-list">
          <RouteCard
            v-for="(route, position) in filteredRoutes"
            :key="route.id"
            :route="route"
            :index="routeIndex(route)"
            :variant="position === 0 ? 'lead' : 'row'"
            :flip="position % 2 === 1"
          />
        </TransitionGroup>

        <p v-if="!filteredRoutes.length" class="index__empty">
          Todavía no hay rutas de ese terreno. Vuelve a “Todas” para ver el índice completo.
        </p>
      </section>

      <!-- Cómo se lee una ruta -->
      <section id="como-funciona" class="wrap how">
        <div class="how__head">
          <p class="eyebrow">Cómo se lee una ruta</p>
          <h2>Del mapa a las <em>botas</em>.</h2>
          <p>
            No hace falta experiencia: cada ficha está escrita para decidir en cinco minutos y
            caminar con la información justa.
          </p>
        </div>

        <ol class="steps">
          <li>
            <span class="steps__no">01</span>
            <h3>Elige por terreno</h3>
            <p>
              Río, sendero, ciclorruta o acampada. El filtro del índice separa lo que se camina de
              lo que se pedalea.
            </p>
          </li>
          <li>
            <span class="steps__no">02</span>
            <h3>Lee el perfil</h3>
            <p>
              Antes que la distancia, mira el desnivel: dice más del esfuerzo real que cualquier
              kilómetro suelto.
            </p>
          </li>
          <li>
            <span class="steps__no">03</span>
            <h3>Sal y registra</h3>
            <p>
              Descarga la traza, avisa tu hora de regreso y vuelve con una nota nueva para el
              cuaderno.
            </p>
          </li>
        </ol>
      </section>

      <!-- Invitación al mapa -->
      <section class="wrap invite-wrap">
        <div class="invite">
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

          <div class="invite__copy">
            <p class="eyebrow">Mapa colaborativo</p>
            <h2>Los catorce puntos,<br /><em>en una sola carta.</em></h2>
            <p>
              Filtra por río, sendero, ciclismo o acampada. Cada punto guarda coordenadas, acceso y
              señales de campo.
            </p>
            <RouterLink to="/mapa" class="btn btn--light">
              Abrir el mapa general
              <ArrowRight aria-hidden="true" />
            </RouterLink>
          </div>

          <ul class="invite__facts">
            <li>
              <strong>14</strong>
              <span>puntos cartografiados</span>
            </li>
            <li>
              <strong>04</strong>
              <span>terrenos distintos</span>
            </li>
            <li>
              <strong>{{ totals.km }}</strong>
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
}

.wrap {
  width: min(1320px, 100% - 48px);
  margin: 0 auto;
}

/* ------------------------------------------------------------------
   Portada
------------------------------------------------------------------ */
.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.06fr) minmax(0, 0.78fr);
  align-items: center;
  gap: clamp(32px, 5vw, 84px);
  padding: clamp(44px, 6vw, 92px) 0 clamp(44px, 6vw, 84px);
}

.hero__copy {
  position: relative;
  padding-top: 6px;
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 9px;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.17em;
  text-transform: uppercase;
  color: var(--color-moss);
}

.eyebrow::before {
  content: '';
  width: 26px;
  height: 1px;
  background: currentColor;
}

.hero h1 {
  margin-top: 18px;
  font-size: clamp(46px, 6.1vw, 92px);
  line-height: 0.9;
  letter-spacing: -0.045em;
  text-wrap: balance;
}

.hero h1 em {
  font-style: italic;
  color: var(--color-moss);
}

.hero__lede {
  max-width: 44ch;
  margin-top: 22px;
  font-size: clamp(14px, 1.15vw, 16px);
  line-height: 1.55;
  color: var(--color-ink-soft);
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 28px;
}

.hero__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, auto));
  justify-content: start;
  gap: clamp(18px, 3vw, 40px);
  margin-top: 38px;
  padding-top: 20px;
  border-top: 1px solid var(--color-line);
}

.hero__stats dt {
  font-family: var(--font-mono);
  font-size: 8.5px;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.hero__stats dd {
  margin: 5px 0 0;
  font-family: var(--font-display);
  font-size: clamp(24px, 2.4vw, 32px);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.035em;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.hero__stats dd small {
  margin-left: 2px;
  font-size: 0.55em;
  font-weight: 500;
  color: var(--color-ink-mute);
}

/* Pieza de portada, como una foto pegada al cuaderno */
.cover {
  position: relative;
  transform: rotate(-1.3deg);
  padding-bottom: 20px;
}

.cover__frame {
  position: relative;
  overflow: hidden;
  aspect-ratio: 4 / 4.6;
  border: 9px solid #fffdf7;
  border-radius: 4px;
  background: #fffdf7;
  box-shadow:
    0 34px 60px -44px rgba(20, 38, 28, 0.95),
    0 2px 4px rgba(20, 38, 28, 0.06);
}

.cover__tape {
  position: absolute;
  top: -13px;
  left: 50%;
  z-index: 2;
  width: 112px;
  height: 26px;
  background: rgba(201, 123, 46, 0.28);
  border-left: 1px dashed rgba(201, 123, 46, 0.32);
  border-right: 1px dashed rgba(201, 123, 46, 0.32);
  transform: translateX(-50%) rotate(-2.4deg);
  backdrop-filter: blur(1px);
}

.cover__chip {
  position: absolute;
  left: clamp(-26px, -2vw, -16px);
  bottom: 44px;
  z-index: 3;
  width: 216px;
  padding: 10px 12px 8px;
  border: 1px solid var(--color-line);
  border-radius: 12px;
  background: var(--color-card);
  transform: rotate(2.2deg);
  box-shadow: 0 18px 34px -26px rgba(20, 38, 28, 0.9);
}

.cover__chip-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.cover__chip-head strong {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--color-moss);
  font-variant-numeric: tabular-nums;
}

.cover__caption {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  padding: 0 4px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.04em;
  color: var(--color-ink-mute);
}

.cover__caption span:first-child {
  color: var(--color-ink-soft);
}

/* ------------------------------------------------------------------
   Índice
------------------------------------------------------------------ */
.index {
  padding: clamp(44px, 6vw, 82px) 0 clamp(40px, 5vw, 64px);
  border-top: 1px solid var(--color-line);
}

.index__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 32px;
  margin-bottom: 26px;
}

.index__head h2,
.how__head h2 {
  margin-top: 12px;
  font-size: clamp(34px, 4.4vw, 60px);
  line-height: 0.94;
  letter-spacing: -0.042em;
}

.index__head h2 em,
.how__head h2 em {
  font-style: italic;
  color: var(--color-moss);
}

.index__note {
  max-width: 34ch;
  padding-bottom: 6px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--color-ink-mute);
  text-align: right;
  border-right: 1px solid var(--color-line);
  padding-right: 18px;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 22px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--color-line);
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
  border-color: var(--color-line-strong);
  background: var(--color-paper-2);
}

.chip__dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--chip);
}

.chip__dot--all {
  background: linear-gradient(135deg, #1f6f43 0 50%, #0e7490 50% 100%);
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
  color: rgba(244, 241, 232, 0.62);
}

.route-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.index__empty {
  margin-top: 22px;
  font-size: 13px;
  color: var(--color-ink-mute);
}

/* ------------------------------------------------------------------
   Cómo funciona
------------------------------------------------------------------ */
.how {
  display: grid;
  grid-template-columns: minmax(0, 0.72fr) minmax(0, 1fr);
  gap: clamp(28px, 5vw, 72px);
  padding: clamp(46px, 6vw, 84px) 0;
  border-top: 1px solid var(--color-line);
}

.how__head p:last-child {
  max-width: 36ch;
  margin-top: 16px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--color-ink-mute);
}

.steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.steps li {
  padding: 4px 18px 4px 22px;
  border-left: 1px solid var(--color-line);
}

.steps li:first-child {
  border-left: 0;
  padding-left: 0;
}

.steps__no {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--color-amber);
}

.steps h3 {
  margin-top: 14px;
  font-size: 20px;
  line-height: 1.1;
  letter-spacing: -0.025em;
}

.steps p {
  margin-top: 8px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--color-ink-mute);
}

/* ------------------------------------------------------------------
   Invitación al mapa
------------------------------------------------------------------ */
.invite-wrap {
  padding-bottom: clamp(52px, 7vw, 96px);
}

.invite {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 36px;
  overflow: hidden;
  padding: clamp(30px, 4.6vw, 60px);
  border-radius: 24px;
  color: var(--color-paper);
  background: linear-gradient(150deg, #1b3325 0%, #14261c 58%, #0f2017 100%);
}

.invite__topo {
  position: absolute;
  top: -30px;
  right: -60px;
  width: 62%;
  height: auto;
  color: #9fc7ac;
  opacity: 0.22;
  pointer-events: none;
}

.invite__copy {
  position: relative;
  z-index: 1;
}

.invite__copy .eyebrow {
  color: #9fc7ac;
}

.invite__copy h2 {
  margin-top: 14px;
  font-size: clamp(30px, 4vw, 56px);
  line-height: 0.96;
  letter-spacing: -0.04em;
}

.invite__copy h2 em {
  font-style: italic;
  color: #e8b877;
}

.invite__copy p {
  max-width: 42ch;
  margin-top: 16px;
  font-size: 13.5px;
  line-height: 1.55;
  color: rgba(244, 241, 232, 0.72);
}

.invite__copy .btn {
  margin-top: 24px;
}

.invite__facts {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 16px;
  min-width: 190px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.invite__facts li {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid rgba(244, 241, 232, 0.18);
}

.invite__facts strong {
  font-family: var(--font-display);
  font-size: 26px;
  font-weight: 600;
  letter-spacing: -0.03em;
  color: #e8b877;
  font-variant-numeric: tabular-nums;
}

.invite__facts span {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(244, 241, 232, 0.6);
}

/* ------------------------------------------------------------------
   Responsive
------------------------------------------------------------------ */
@media (max-width: 1023px) {
  .wrap {
    width: calc(100% - 40px);
  }

  .hero {
    grid-template-columns: 1fr;
    gap: 40px;
  }

  .cover {
    width: min(420px, 100%);
    margin: 0 auto;
    transform: rotate(-1.1deg);
  }

  .cover__frame {
    aspect-ratio: 4 / 3.6;
  }

  .cover__chip {
    left: 8px;
    bottom: 26px;
    width: 190px;
  }

  .how {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 820px) {
  .index__head {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }

  .index__note {
    max-width: 46ch;
    padding: 0 0 0 14px;
    border-right: 0;
    border-left: 1px solid var(--color-line);
    text-align: left;
  }

  .steps {
    grid-template-columns: 1fr;
    gap: 0;
  }

  .steps li {
    padding: 16px 0;
    border-left: 0;
    border-top: 1px solid var(--color-line);
  }

  .steps li:first-child {
    border-top: 0;
    padding-top: 0;
  }

  .invite {
    grid-template-columns: 1fr;
    align-items: start;
  }

  .invite__facts {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    min-width: 0;
  }

  .invite__facts li {
    flex-direction: column;
    gap: 2px;
  }
}

@media (max-width: 560px) {
  .wrap {
    width: calc(100% - 32px);
  }

  .hero {
    padding-top: 30px;
  }

  .hero h1 {
    font-size: clamp(38px, 11vw, 54px);
  }

  .hero__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 22px;
  }

  .hero__actions .btn {
    flex: 1;
  }

  .cover__chip {
    display: none;
  }

  .invite {
    padding: 26px 22px;
    border-radius: 18px;
  }

  .invite__facts strong {
    font-size: 22px;
  }
}
</style>
