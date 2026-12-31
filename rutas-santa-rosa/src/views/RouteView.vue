<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowLeft,
  Bookmark,
  CalendarClock,
  Clock,
  Download,
  Droplets,
  Footprints,
  MapPin,
  Mountain,
  Plus,
  ShieldCheck,
  Share2,
  Star,
  WifiOff,
} from '@lucide/vue'
import ElevationProfile from '@/components/routes/ElevationProfile.vue'
import GuiaParaEstaRuta from '@/components/routes/GuiaParaEstaRuta.vue'
import RouteArt from '@/components/routes/RouteArt.vue'
import RouteFoto from '@/components/routes/RouteFoto.vue'
import ProtectedAreaBadge from '@/components/parks/ProtectedAreaBadge.vue'
import PostCard from '@/components/social/PostCard.vue'
import RouteCard from '@/components/routes/RouteCard.vue'
import type RouteMapComponent from '@/components/routes/RouteMap.vue'

/* El mapa (y con él el motor MapLibre, ~1 MB) no se pide hasta que el
   bloque «board» entra en el margen del observador (ver mapReady): en
   rutas donde queda lejos bajo el pliegue, la ficha abre sin descargarlo.
   La altura fija de .board__map reserva el hueco, así no hay salto. */
const RouteMap = defineAsyncComponent(() => import('@/components/routes/RouteMap.vue'))
import SiteFooter from '@/components/ui/SiteFooter.vue'
import SiteHeader from '@/components/ui/SiteHeader.vue'
import StarRating from '@/components/ui/StarRating.vue'
import { CATEGORY_META } from '@/data/categories'
import { PLACES } from '@/data/places'
import { GUIDE_REQUIREMENTS, protectedAreaById } from '@/data/protected-areas'
import { ROUTES, getRoute, routeIndex, routeElevation } from '@/data/routes'
import { usePageMeta } from '@/composables/usePageMeta'
import { nombreTransicionRuta } from '@/anim/transiciones'
import { useCuadernoStore } from '@/stores/cuaderno'
import { useGuidesStore } from '@/stores/guides'
import { useSocialStore } from '@/stores/social'
import { DIFFICULTY_LABEL, formatDecimal, formatDuration, formatNumber } from '@/utils/format'

const current = useRoute()

const trail = computed(() => getRoute(String(current.params.slug ?? '')))
const index = computed(() => (trail.value ? routeIndex(trail.value) : 0))
const meta = computed(() => (trail.value ? CATEGORY_META[trail.value.category] : null))
const elevation = computed(() => (trail.value ? routeElevation(trail.value) : { min: 0, max: 0 }))
const area = computed(() => protectedAreaById(trail.value?.protectedAreaId))
const guides = useGuidesStore()
const guideApproved = computed(() =>
  area.value ? guides.canPublishFor(area.value.id) : false,
)

const stops = computed(() =>
  (trail.value?.stops ?? []).map((stop) => ({
    ...stop,
    place: PLACES.find((place) => place.id === stop.placeId),
  })),
)

const others = computed(() =>
  ROUTES.filter((route) => route.id !== trail.value?.id).slice(0, 3),
)

/* Bitácora de la ruta: el enlace inverso ruta → entrada que cierra el
   circuito territorio → comunidad → territorio. */
const social = useSocialStore()
const allRoutePosts = computed(() =>
  trail.value ? social.visiblePostsForRoute(trail.value.id) : [],
)
const routePosts = computed(() => allRoutePosts.value.slice(0, 3))

const hoveredStop = ref<number | null>(null)
const mapBlock = ref<HTMLElement | null>(null)
const mapRef = ref<InstanceType<typeof RouteMapComponent> | null>(null)
const mapReady = ref(false)
let mapObserver: IntersectionObserver | null = null
const cuaderno = useCuadernoStore()
const saved = computed(() => (trail.value ? cuaderno.isRouteSaved(trail.value.id) : false))
const memo = computed({
  get: () => (trail.value ? cuaderno.noteFor('route', trail.value.id) : ''),
  set: (value: string) => {
    if (trail.value) cuaderno.setNote('route', trail.value.id, value)
  },
})
const notice = ref('')
let noticeTimer = 0

const KIND_LABEL: Record<string, string> = {
  inicio: 'Inicio',
  parada: 'Parada',
  mirador: 'Mirador',
  agua: 'Agua',
  acampada: 'Acampada',
  fin: 'Fin',
}

const duration = computed(() =>
  trail.value ? (trail.value.durationLabel ?? formatDuration(trail.value.durationMin)) : '',
)

function flash(message: string) {
  notice.value = message
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => {
    notice.value = ''
  }, 3600)
}

function focusStop(position: number) {
  hoveredStop.value = position
  /* Si el mapa aún no se ha montado, se pide ahora: al montar lee
     hoveredStop y marca la parada activa en addStops(). */
  mapReady.value = true
  mapRef.value?.focus(position)

  if (window.matchMedia('(max-width: 1023px)').matches) {
    mapBlock.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

function toggleSave() {
  if (!trail.value) return
  const nowSaved = cuaderno.toggleRoute(trail.value.id)
  flash(nowSaved ? 'Ruta guardada en tu cuaderno.' : 'Ruta quitada de tus guardados.')
}

function downloadGpx() {
  if (!trail.value) return
  const { path, profile, name, slug } = trail.value
  const points = path
    .map(([lng, lat], position) => {
      const sample = profile[Math.round((position / Math.max(1, path.length - 1)) * (profile.length - 1))]
      return `      <trkpt lat="${lat.toFixed(6)}" lon="${lng.toFixed(6)}"><ele>${sample}</ele></trkpt>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Rutas Santa Rosa" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${name}</name></metadata>
  <trk>
    <name>${name}</name>
    <trkseg>
${points}
    </trkseg>
  </trk>
</gpx>
`

  const blob = new Blob([xml], { type: 'application/gpx+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${slug}.gpx`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
  flash('Traza GPX descargada. Ya puedes abrirla en tu reloj o teléfono.')
}

async function share() {
  const url = window.location.href
  try {
    if (navigator.share) {
      await navigator.share({ title: trail.value?.name, url })
      return
    }
    await navigator.clipboard.writeText(url)
    flash('Enlace copiado al portapapeles.')
  } catch {
    flash('No pudimos compartir el enlace en este navegador.')
  }
}

usePageMeta(() => ({
  title: trail.value ? trail.value.name : 'Ruta no encontrada',
  description:
    trail.value?.summary ??
    'La ruta que buscas no está en el cuaderno. Vuelve al índice de NATIVE para elegir un recorrido disponible.',
  type: 'article',
  noindex: !trail.value,
  jsonLd: trail.value
    ? {
        '@type': 'TouristTrip',
        name: trail.value.name,
        description: trail.value.summary,
        touristType: 'Senderismo',
        provider: { '@type': 'Organization', name: 'NATIVE' },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: trail.value.path[0][1],
          longitude: trail.value.path[0][0],
        },
        itinerary: {
          '@type': 'ItemList',
          numberOfItems: trail.value.stops.length,
          itemListElement: trail.value.stops.map((stop, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: stop.note,
          })),
        },
      }
    : null,
}))

onMounted(() => {
  const block = mapBlock.value
  if (!block || typeof IntersectionObserver === 'undefined') {
    mapReady.value = true
    return
  }
  /* 700 px de margen: el chunk de MapLibre se descarga mientras el bloque
     aún se acerca, y el mapa está listo al llegar. */
  mapObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        mapReady.value = true
        mapObserver?.disconnect()
        mapObserver = null
      }
    },
    { rootMargin: '700px 0px' },
  )
  mapObserver.observe(block)
})

onBeforeUnmount(() => {
  window.clearTimeout(noticeTimer)
  mapObserver?.disconnect()
  mapObserver = null
})

watch(
  () => current.params.slug,
  () => {
    hoveredStop.value = null
  },
)

/* Métrica de uso: vista de la ficha de ruta (remota, sin PII, en segundo plano). */
watch(
  () => trail.value?.id,
  (id) => {
    if (id) social.registrarVistaRuta(id)
  },
  { immediate: true },
)
</script>

<template>
  <div class="site">
    <SiteHeader />

    <main v-if="trail && meta" id="contenido" tabindex="-1" class="wrap page">
      <RouterLink to="/" class="back">
        <ArrowLeft aria-hidden="true" />
        Volver al índice
      </RouterLink>

      <header class="rhead">
        <div class="rhead__main" v-reveal="{ y: 24, duration: 0.7 }">
          <div class="rhead__kicker">
            <span class="rhead__index">{{ String(index).padStart(2, '0') }}</span>
            <span class="rhead__sep" aria-hidden="true">/</span>
            <span>{{ trail.kicker }}</span>
          </div>

          <h1>{{ trail.name }}</h1>
          <p class="rhead__summary">{{ trail.summary }}</p>

          <div class="rhead__meta">
            <StarRating :value="trail.rating" :count="trail.reviews" />
            <span class="rhead__meta-sep" aria-hidden="true" />
            <span class="rhead__verified">
              <Star aria-hidden="true" />
              Verificada por la comunidad
            </span>
            <span class="rhead__meta-sep" aria-hidden="true" />
            <span class="rhead__stops">
              <MapPin aria-hidden="true" />
              {{ trail.stops.length }} paradas
            </span>
          </div>
        </div>

        <dl class="quick" v-reveal="{ delay: 0.15, y: 24, duration: 0.7 }">
          <div>
            <dt>Distancia</dt>
            <dd>{{ formatDecimal(trail.distanceKm) }}<small>km</small></dd>
          </div>
          <div>
            <dt>Desnivel +</dt>
            <dd>{{ trail.elevationGainM }}<small>m</small></dd>
          </div>
          <div>
            <dt>Duración</dt>
            <dd>{{ duration }}</dd>
          </div>
          <div>
            <dt>Dificultad</dt>
            <dd>{{ DIFFICULTY_LABEL[trail.difficulty] }}</dd>
          </div>
        </dl>
      </header>

      <!-- Cabecera visual: mismo arte que la tarjeta del índice; es el
           destino del elemento compartido tarjeta → ficha. -->
      <figure
        class="rhead__art"
        data-vt-destino
        :style="`view-transition-name: ${nombreTransicionRuta(trail.slug)}`"
      >
        <RouteFoto v-if="trail.fotos?.[0]?.src" :foto="trail.fotos[0]" />
        <RouteArt v-else :route="trail" quiet />
      </figure>

      <p v-if="trail.fotos?.[0]?.src" class="rhead__credito">
        <a
          v-if="trail.fotos?.[0]?.pagina"
          :href="trail.fotos?.[0]?.pagina ?? ''"
          target="_blank"
          rel="noopener"
          class="rhead__credito-enlace"
        >
          Foto: {{ trail.fotos?.[0]?.autor }} · {{ trail.fotos?.[0]?.licencia }} · {{ trail.fotos?.[0]?.fuente }}
        </a>
        <span v-else class="rhead__credito-texto">
          Foto: {{ trail.fotos?.[0]?.autor }} · {{ trail.fotos?.[0]?.licencia }} · {{ trail.fotos?.[0]?.fuente }}
        </span>
      </p>

      <section v-if="area" class="park" aria-labelledby="park-title" v-reveal="{ y: 24 }">
        <div class="park__head">
          <span class="park__icon" aria-hidden="true"><ShieldCheck /></span>
          <div class="park__id">
            <p class="park__kicker">Área protegida · Ingreso regulado</p>
            <h2 id="park-title">{{ area.name }}</h2>
            <p class="park__lede">
              Esta ruta está dentro del área protegida. El ingreso exige guía u operador con
              aval vigente, registro previo y cupo. El perímetro del mapa es demostrativo:
              la autorización real se tramita con {{ area.authority }}.
            </p>
          </div>
          <ProtectedAreaBadge :area-id="area.id" />
        </div>

        <dl class="park__facts">
          <div>
            <dt>Guía</dt>
            <dd>{{ area.requiresAuthorizedGuide ? 'Obligatorio y avalado' : 'Recomendado' }}</dd>
          </div>
          <div>
            <dt>Registro previo</dt>
            <dd>{{ area.bookingLeadDays }} días</dd>
          </div>
          <div>
            <dt>Cupo máximo</dt>
            <dd>{{ area.maxGroupSize }} personas</dd>
          </div>
          <div>
            <dt>Permiso</dt>
            <dd>{{ trail.permitRequired ? 'Sí, del parque' : 'Consultar' }}</dd>
          </div>
        </dl>

        <div class="park__grid">
          <div class="park__entries">
            <h3>Puntos de entrada</h3>
            <ul>
              <li v-for="entry in area.entryPoints" :key="entry.id">
                <span
                  class="park__dot"
                  :class="{ 'is-closed': !entry.authorized }"
                  aria-hidden="true"
                />
                <span>
                  <strong>{{ entry.name }}</strong>
                  <small>{{ entry.authorized ? 'Entrada autorizada' : 'No autorizada' }} · {{ entry.note }}</small>
                </span>
              </li>
            </ul>
          </div>

          <details class="park__req">
            <summary>Qué debe tener quien guía</summary>
            <div v-for="group in GUIDE_REQUIREMENTS" :key="group.title" class="park__req-group">
              <h3>{{ group.title }}</h3>
              <p>{{ group.lead }}</p>
              <ul>
                <li v-for="item in group.items" :key="item">{{ item }}</li>
              </ul>
            </div>
            <p class="park__source">
              Requisitos de referencia. Cada convocatoria y cada área pueden cambiarlos.
              <a :href="area.officialUrl" target="_blank" rel="noopener">Consultar la fuente oficial</a>.
            </p>
          </details>
        </div>

        <div class="park__foot">
          <RouterLink to="/aval" class="btn btn--primary btn--sm">
            <ShieldCheck aria-hidden="true" />
            {{ guideApproved ? 'Revisar mi aval' : 'Solicitar aval de guía' }}
          </RouterLink>
          <span v-if="guideApproved" class="park__ok">
            Tu aval está vigente para este parque en este dispositivo.
          </span>
          <span v-else class="park__pending">
            Publicar una salida aquí exige un aval aprobado.
          </span>
          <span class="park__updated">
            <CalendarClock aria-hidden="true" />
            {{ area.boundaryNote }} Actualizado {{ area.updatedAt }}.
          </span>
        </div>
      </section>

      <!-- Acompañamiento aconsejado: solo en nivel medio / medio alto.
           Va tras la cabecera de datos (y tras el aviso de parque si aplica,
           para no duplicar dos bloques de guías) y antes del mapa. -->
      <GuiaParaEstaRuta :dificultad="trail.difficulty" :ruta-slug="trail.slug" />

      <section class="board">
        <div ref="mapBlock" class="board__map">
          <RouteMap
            v-if="mapReady"
            ref="mapRef"
            :route="trail"
            :hovered-stop="hoveredStop"
            @select-stop="focusStop"
          />
        </div>

        <div class="board__profile" v-reveal="{ y: 24 }">
          <div class="board__profile-head">
            <h2>Perfil de elevación</h2>
            <span>
              {{ formatNumber(elevation.min) }} m → {{ formatNumber(elevation.max) }} m
              · +{{ formatNumber(trail.elevationGainM) }} m
            </span>
          </div>

          <ElevationProfile
            :samples="trail.profile"
            :distance-km="trail.distanceKm"
            :color="meta.ink"
          />

          <div class="board__scale" aria-hidden="true">
            <span>0 km</span>
            <span>{{ formatDecimal(trail.distanceKm) }} km</span>
          </div>
        </div>
      </section>

      <div class="grid">
        <article class="story" v-reveal="{ y: 24 }">
          <p class="story__lead">{{ trail.intro[0] }}</p>
          <p class="story__text">{{ trail.intro[1] }}</p>

          <h2 class="body-title">Paso a paso</h2>
          <ol class="stops">
            <li
              v-for="(stop, position) in stops"
              :key="`${stop.placeId}-${position}`"
              v-reveal="{ delay: Math.min(position * 0.07, 0.5), y: 16 }"
              class="stop"
              :class="{ 'is-active': hoveredStop === position }"
            >
              <button
                type="button"
                class="stop__button"
                :aria-label="`Centrar la parada ${stop.place?.name ?? position + 1} en el mapa`"
                @mouseenter="hoveredStop = position"
                @mouseleave="hoveredStop = null"
                @focus="hoveredStop = position"
                @blur="hoveredStop = null"
                @click="focusStop(position)"
              >
                <span class="stop__no">{{ String(position + 1).padStart(2, '0') }}</span>
                <span class="stop__connector" aria-hidden="true" />
                <span class="stop__body">
                  <span class="stop__top">
                    <span class="stop__kind">{{ KIND_LABEL[stop.kind] }}</span>
                    <span class="stop__km">km {{ formatDecimal(stop.km) }}</span>
                  </span>
                  <span class="stop__name">{{ stop.place?.name ?? 'Parada de la ruta' }}</span>
                  <span class="stop__note">{{ stop.note }}</span>
                  <span v-if="stop.place" class="stop__traits">
                    <span v-if="stop.place.kidFriendly" class="stop__trait">
                      <Footprints aria-hidden="true" /> Familiar
                    </span>
                    <span v-if="stop.place.petFriendly" class="stop__trait">
                      <Mountain aria-hidden="true" /> Mascotas
                    </span>
                    <span v-if="stop.place.noSignal" class="stop__trait">
                      <WifiOff aria-hidden="true" /> Sin señal
                    </span>
                  </span>
                </span>
              </button>
            </li>
          </ol>

          <h2 class="body-title">Antes de salir</h2>
          <ul class="tips">
            <li v-for="tip in trail.tips" :key="tip">{{ tip }}</li>
          </ul>
        </article>

        <aside class="side" v-reveal="{ delay: 0.12, y: 24 }">
          <div class="side__card">
            <h2>Ficha técnica</h2>
            <dl class="facts">
              <div>
                <dt><Footprints aria-hidden="true" /> Recorrido</dt>
                <dd>{{ trail.terrain }}</dd>
              </div>
              <div>
                <dt><Mountain aria-hidden="true" /> Desnivel acumulado</dt>
                <dd>+{{ trail.elevationGainM }} m / −{{ trail.elevationLossM }} m</dd>
              </div>
              <div>
                <dt><Clock aria-hidden="true" /> Tiempo estimado</dt>
                <dd>{{ duration }}</dd>
              </div>
              <div>
                <dt><MapPin aria-hidden="true" /> Acceso</dt>
                <dd>{{ trail.access }}</dd>
              </div>
              <div>
                <dt><Droplets aria-hidden="true" /> Agua</dt>
                <dd>{{ trail.water }}</dd>
              </div>
              <div>
                <dt><WifiOff aria-hidden="true" /> Señal</dt>
                <dd>{{ trail.signal }}</dd>
              </div>
              <div>
                <dt><Star aria-hidden="true" /> Temporada</dt>
                <dd>{{ trail.season }}</dd>
              </div>
            </dl>
          </div>

          <div class="side__actions">
            <button type="button" class="btn btn--primary" :aria-pressed="saved" @click="toggleSave">
              <Bookmark aria-hidden="true" :fill="saved ? 'currentColor' : 'none'" />
              {{ saved ? 'Guardada' : 'Guardar ruta' }}
            </button>
            <button type="button" class="btn btn--ghost" @click="downloadGpx">
              <Download aria-hidden="true" />
              Descargar GPX
            </button>
            <button type="button" class="btn btn--ghost" @click="share">
              <Share2 aria-hidden="true" />
              Compartir
            </button>
          </div>

          <div class="side__note">
            <span class="side__note-label">Mejor momento</span>
            <p>{{ trail.bestTime }}</p>
          </div>

          <div class="side__memo">
            <label class="side__note-label" for="route-memo">Nota de campo</label>
            <textarea
              id="route-memo"
              v-model="memo"
              rows="3"
              maxlength="600"
              placeholder="Qué viste, con quién fuiste, qué dejar para la próxima…"
            />
            <p class="side__memo-hint">Se guarda solo en este dispositivo.</p>
          </div>
        </aside>
      </div>

      <section v-if="trail" class="bitacora" aria-labelledby="bitacora-title" v-reveal="{ y: 24 }">
        <div class="bitacora__head">
          <div>
            <h2 id="bitacora-title">Bitácora de la ruta</h2>
          </div>
          <div class="bitacora__actions">
            <RouterLink :to="`/publicar?ruta=${trail.slug}`" class="btn btn--primary btn--sm">
              <Plus aria-hidden="true" />
              Publicar sobre esta ruta
            </RouterLink>
            <RouterLink
              v-if="allRoutePosts.length > 3"
              :to="`/comunidad?ruta=${trail.slug}`"
              class="bitacora__link"
            >
              Ver todas ({{ allRoutePosts.length }})
            </RouterLink>
          </div>
        </div>

        <div v-if="routePosts.length" class="bitacora__feed">
          <PostCard v-for="post in routePosts" :key="post.id" :post="post" />
        </div>

        <div v-else class="bitacora__empty">
          <p>
            Nadie ha contado todavía cómo está este recorrido. Si lo caminaste, la próxima
            persona agradece el aviso.
          </p>
          <RouterLink :to="`/publicar?ruta=${trail.slug}`" class="btn btn--ghost btn--sm">
            Publicar la primera
          </RouterLink>
        </div>
      </section>

      <section class="more">
        <div class="more__head" v-reveal>
          <div>
            <h2>Otras rutas del índice</h2>
          </div>
          <RouterLink to="/" class="more__link">Ver todas</RouterLink>
        </div>

        <div class="more__grid">
          <RouteCard
            v-for="(route, i) in others"
            :key="route.id"
            v-reveal="{ delay: i * 0.08, y: 20 }"
            :route="route"
            :index="routeIndex(route)"
            variant="mini"
          />
        </div>
      </section>

      <p class="notice" role="status" aria-live="polite">{{ notice }}</p>
    </main>

    <main v-else id="contenido" tabindex="-1" class="wrap missing">
      <p class="eyebrow">Ruta no encontrada</p>
      <h1>Ese sendero no está en el cuaderno.</h1>
      <p>Vuelve al índice para elegir uno de los recorridos disponibles.</p>
      <RouterLink to="/" class="btn btn--primary">
        <ArrowLeft aria-hidden="true" />
        Volver a las rutas
      </RouterLink>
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

.page {
  padding-bottom: clamp(50px, 7vw, 90px);
}

.back {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding-block: 6px;
  margin-top: 16px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
  text-decoration: none;
  transition: color 0.16s ease;
}

.back svg {
  width: 14px;
  height: 14px;
}

.back:hover {
  color: var(--color-ink);
}

/* ------------------------------------------------------------------
   Cabecera
------------------------------------------------------------------ */
.rhead {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(280px, 0.42fr);
  align-items: end;
  gap: clamp(28px, 5vw, 72px);
  padding: clamp(26px, 4vw, 48px) 0 clamp(26px, 3.4vw, 42px);
}

.rhead__kicker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-ink);
}

.rhead__main,
.quick {
  animation: head-rise 0.75s cubic-bezier(0.16, 0.84, 0.3, 1) both;
}

.quick {
  animation-delay: 0.08s;
}

.board {
  animation: head-fade 0.8s ease 0.16s both;
}

@keyframes head-rise {
  from {
    opacity: 0;
    transform: translate3d(0, 16px, 0);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes head-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.rhead__index {
  padding: 2px 6px;
  border-radius: 5px;
  background: var(--color-moss-soft);
  font-weight: 600;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}

.rhead__sep {
  color: var(--color-ink-mute);
}

.rhead h1 {
  margin-top: 14px;
  font-size: clamp(38px, 5.6vw, 78px);
  line-height: 1.05;
  letter-spacing: -0.02em;
  text-wrap: balance;
}

.rhead__summary {
  max-width: 52ch;
  margin-top: 18px;
  font-size: clamp(var(--fs-13), 1.15vw, var(--fs-16));
  line-height: 1.55;
  color: var(--color-ink-soft);
}

.rhead__art {
  margin: 0 0 clamp(20px, 3vw, 34px);
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 20px;
  background: var(--color-paper-2);
  aspect-ratio: 21 / 9;
  max-height: 380px;
}

.rhead__art :deep(.art) {
  height: 100%;
}

.rhead__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  margin-top: 18px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.rhead__meta-sep {
  width: 1px;
  height: 12px;
  background: var(--color-line);
}

.rhead__verified,
.rhead__stops {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  letter-spacing: 0.02em;
}

.rhead__verified svg,
.rhead__stops svg {
  width: 12px;
  height: 12px;
  color: var(--color-moss);
}

.quick {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0;
  margin: 0;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: color-mix(in srgb, var(--color-card) 80%, transparent);
}

.quick > div {
  padding: 13px 15px;
  border-bottom: 1px solid var(--color-line);
}

.quick > div:nth-child(odd) {
  border-right: 1px solid var(--color-line);
}

.quick > div:nth-last-child(-n + 2) {
  border-bottom: 0;
}

.quick dt {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.quick dd {
  margin: 4px 0 0;
  font-family: var(--font-mono);
  font-size: var(--fs-18);
  font-weight: 600;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: var(--color-ink);
}

.quick dd small {
  font-size: 0.7em;
  font-weight: 500;
  color: var(--color-ink-mute);
}

/* ------------------------------------------------------------------
   Mapa + perfil
------------------------------------------------------------------ */
.board {
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 20px;
  background: var(--color-card);
  box-shadow: 0 30px 60px -50px rgba(35, 35, 35, 0.85);
}

.board__map {
  position: relative;
  height: clamp(460px, 62vh, 680px);
  overflow: hidden;
  background: var(--color-paper-2);
}

.board__profile {
  padding: 16px 20px 12px;
  border-top: 1px solid var(--color-line);
}

.board__profile-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 2px;
}

.board__profile-head h2 {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.board__profile-head span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-soft);
  font-variant-numeric: tabular-nums;
}

.board__scale {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
  font-variant-numeric: tabular-nums;
}

/* ------------------------------------------------------------------
   Cuerpo
------------------------------------------------------------------ */
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
  gap: clamp(28px, 5vw, 64px);
  padding-top: clamp(30px, 4.4vw, 56px);
}

.story__lead {
  font-family: var(--font-display);
  font-size: clamp(var(--fs-18), 1.9vw, var(--fs-22));
  line-height: 1.4;
  letter-spacing: -0.01em;
  color: var(--color-ink);
}

.story__lead::first-letter {
  float: left;
  margin: 4px 7px 0 0;
  font-size: 2.5em;
  line-height: 1;
  color: var(--color-moss-ink);
}

.story__text {
  margin-top: 16px;
  font-size: var(--fs-13);
  line-height: 1.68;
  color: var(--color-ink-soft);
}

.body-title {
  margin-top: clamp(34px, 4vw, 52px);
  padding-bottom: 12px;
  border-bottom: 1px solid var(--color-line);
  font-size: clamp(var(--fs-22), 2.2vw, var(--fs-28));
  letter-spacing: -0.02em;
}

/* Paradas */
.stops {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.stop {
  position: relative;
}

.stop__button {
  display: grid;
  grid-template-columns: 34px 18px minmax(0, 1fr);
  gap: 0 12px;
  width: 100%;
  padding: 16px 10px 16px 6px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  text-align: left;
  transition: background 0.16s ease;
}

.stop__button:hover,
.stop.is-active .stop__button {
  background: color-mix(in srgb, var(--color-card) 80%, transparent);
}

.stop__no {
  padding-top: 2px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--color-moss-ink);
  font-variant-numeric: tabular-nums;
}

.stop__connector {
  position: relative;
  display: block;
  width: 100%;
}

.stop__connector::before {
  content: '';
  position: absolute;
  top: 6px;
  left: 50%;
  width: 9px;
  height: 9px;
  border: 2px solid var(--color-moss);
  border-radius: 999px;
  background: var(--color-paper);
  transform: translateX(-50%);
}

.stop__connector::after {
  content: '';
  position: absolute;
  top: 20px;
  bottom: -22px;
  left: 50%;
  width: 1px;
  background: var(--color-line);
  transform: translateX(-50%);
}

.stop:last-child .stop__connector::after {
  display: none;
}

.stop.is-active .stop__connector::before {
  background: var(--color-moss);
  box-shadow: 0 0 0 4px var(--color-moss-soft);
}

.stop__body {
  display: block;
  min-width: 0;
}

.stop__top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 3px;
}

.stop__kind {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-amber-ink);
}

.stop__km {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
  font-variant-numeric: tabular-nums;
}

.stop__name {
  display: block;
  font-family: var(--font-display);
  font-size: var(--fs-18);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.01em;
  color: var(--color-ink);
}

.stop__note {
  display: block;
  margin-top: 5px;
  font-size: var(--fs-13);
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.stop__traits {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 8px;
}

.stop__trait {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.02em;
  color: var(--color-ink-soft);
}

.stop__trait svg {
  width: 10px;
  height: 10px;
}

.tips {
  display: grid;
  gap: 10px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}

.tips li {
  position: relative;
  padding-left: 20px;
  font-size: var(--fs-13);
  line-height: 1.55;
  color: var(--color-ink-soft);
}

.tips li::before {
  content: '';
  position: absolute;
  top: 7px;
  left: 0;
  width: 7px;
  height: 7px;
  border: 1.5px solid var(--color-amber);
  border-radius: 999px;
}

/* ------------------------------------------------------------------
   Barra lateral
------------------------------------------------------------------ */
.side {
  align-self: start;
  display: flex;
  flex-direction: column;
  gap: 14px;
  position: sticky;
  top: 92px;
}

.side__card {
  padding: 18px 18px 8px;
  border: 1px solid var(--color-line);
  border-radius: 16px;
  background: var(--color-card);
}

.side__card h2 {
  padding-bottom: 10px;
  border-bottom: 1px solid var(--color-line);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.facts {
  margin: 0;
}

.facts > div {
  padding: 10px 0;
  border-bottom: 1px solid color-mix(in srgb, var(--color-line) 66%, transparent);
}

.facts > div:last-child {
  border-bottom: 0;
}

.facts dt {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.facts dt svg {
  width: 10px;
  height: 10px;
  color: var(--color-moss);
}

.facts dd {
  margin: 4px 0 0;
  font-size: var(--fs-13);
  line-height: 1.45;
  color: var(--color-ink-soft);
}

.side__actions {
  display: grid;
  gap: 8px;
}

.side__actions .btn {
  width: 100%;
}

.side__note {
  padding: 14px 16px;
  border: 1px solid color-mix(in srgb, var(--color-amber) 30%, var(--color-line));
  border-radius: 14px;
  background: var(--color-amber-soft);
}

.side__note-label {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-amber-ink);
}

.side__note p:last-child {
  margin-top: 5px;
  font-family: var(--font-display);
  font-size: var(--fs-16);
  line-height: 1.25;
  letter-spacing: -0.02em;
  color: var(--color-ink);
}

.side__memo {
  display: grid;
  gap: 7px;
  padding: 14px 16px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
}

.side__memo textarea {
  width: 100%;
  min-height: 76px;
  padding: 0;
  border: 0;
  outline: none;
  resize: vertical;
  background: transparent;
  font-family: var(--font-sans);
  font-size: var(--fs-13);
  line-height: 1.5;
  color: var(--color-ink);
}

@media (max-width: 899px) {
  .side__memo textarea {
    font-size: var(--fs-16);
  }
}

.side__memo textarea::placeholder {
  color: var(--color-ink-mute);
}

.side__memo textarea:focus-visible {
  outline: 2px solid var(--color-moss);
  outline-offset: 4px;
  border-radius: 4px;
}

.side__memo-hint {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.04em;
  color: var(--color-ink-mute);
}

/* ------------------------------------------------------------------
   Bitácora de la ruta (comunidad)
------------------------------------------------------------------ */
.bitacora {
  margin-top: clamp(44px, 6vw, 80px);
  padding-top: clamp(28px, 4vw, 44px);
  border-top: 1px solid var(--color-line);
}

.bitacora__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.bitacora__head h2 {
  margin-top: 10px;
  font-size: clamp(var(--fs-22), 2.8vw, var(--fs-40));
  line-height: 1.15;
  letter-spacing: -0.02em;
}

.bitacora__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.bitacora__actions .btn svg {
  width: 15px;
  height: 15px;
}

.bitacora__link {
  padding-bottom: 3px;
  border-bottom: 1px solid var(--color-line-strong);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-soft);
  text-decoration: none;
}

.bitacora__link:hover {
  border-color: var(--color-ink);
  color: var(--color-ink);
}

.bitacora__feed {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.bitacora__empty {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: clamp(18px, 2.6vw, 26px);
  border: 1px dashed var(--color-line-strong);
  border-radius: 16px;
  background: color-mix(in srgb, var(--color-card) 70%, transparent);
}

.bitacora__empty p {
  max-width: 56ch;
  margin: 0;
  font-size: var(--fs-13);
  line-height: 1.6;
  color: var(--color-ink-mute);
}

/* ------------------------------------------------------------------
   Otras rutas
------------------------------------------------------------------ */
.more {
  margin-top: clamp(44px, 6vw, 80px);
  padding-top: clamp(28px, 4vw, 44px);
  border-top: 1px solid var(--color-line);
}

.more__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 18px;
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 9px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-ink);
}

.eyebrow::before {
  content: '';
  width: 22px;
  height: 1px;
  background: currentColor;
}

.more__head h2 {
  margin-top: 10px;
  font-size: clamp(var(--fs-22), 2.8vw, var(--fs-40));
  line-height: 1.15;
  letter-spacing: -0.02em;
}

.more__link {
  padding-bottom: 4px;
  border-bottom: 1px solid var(--color-line-strong);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-soft);
  text-decoration: none;
}

.more__link:hover {
  border-color: var(--color-ink);
  color: var(--color-ink);
}

.more__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.notice {
  min-height: 18px;
  margin-top: 26px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.03em;
  color: var(--color-moss-ink);
}

/* ------------------------------------------------------------------
   404
------------------------------------------------------------------ */
.missing {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
  padding: clamp(60px, 9vw, 120px) 0;
}

.missing h1 {
  font-size: clamp(var(--fs-28), 4vw, var(--fs-56));
  line-height: 1.05;
  letter-spacing: -0.02em;
}

.missing p {
  max-width: 42ch;
  font-size: var(--fs-13);
  color: var(--color-ink-mute);
}

.missing .btn {
  margin-top: 10px;
}

/* ------------------------------------------------------------------
   Responsive
------------------------------------------------------------------ */
@media (max-width: 1023px) {
  .wrap {
    width: calc(100% - 40px);
  }

  .rhead {
    grid-template-columns: 1fr;
    align-items: start;
  }

  .quick {
    max-width: 420px;
  }

  .grid {
    grid-template-columns: 1fr;
  }

  .side {
    position: static;
  }

  .more__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .wrap {
    width: calc(100% - 32px);
  }

  .board {
    border-radius: 16px;
  }

  .board__map {
    height: 340px;
  }

  .rhead__art {
    aspect-ratio: 16 / 10;
    border-radius: 16px;
  }

  .rhead__meta-sep {
    display: none;
  }

  .board__profile {
    padding: 14px 14px 10px;
  }

  .board__profile-head {
    flex-direction: column;
    gap: 2px;
  }

  .stop__button {
    grid-template-columns: 28px 16px minmax(0, 1fr);
    gap: 0 9px;
    padding: 14px 6px 14px 2px;
  }

  .stop__name {
    font-size: var(--fs-18);
  }

  .more__head {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .more__grid {
    grid-template-columns: 1fr;
  }
}

/* --- Aviso de área protegida --- */
.park {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 18px;
  padding: clamp(16px, 2.4vw, 24px);
  border: 1px solid color-mix(in srgb, var(--color-moss) 30%, var(--color-line));
  border-radius: 18px;
  background:
    radial-gradient(90% 120% at 96% 0%, color-mix(in srgb, var(--color-moss-soft) 72%, transparent), transparent 58%),
    var(--color-card);
}

.park__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.park__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border: 1px solid color-mix(in srgb, var(--color-moss) 35%, var(--color-line));
  border-radius: 999px;
  background: var(--color-moss-soft);
  color: var(--color-moss-dark);
}

.park__icon svg {
  width: 19px;
  height: 19px;
}

.park__id {
  flex: 1;
  min-width: 0;
}

.park__kicker {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.park__head h2 {
  margin-top: 2px;
  font-size: clamp(var(--fs-22), 2.6vw, var(--fs-28));
  line-height: 1.1;
  letter-spacing: -0.01em;
}

.park__lede {
  max-width: 78ch;
  margin-top: 5px;
  font-size: var(--fs-13);
  line-height: 1.6;
  color: var(--color-ink-soft);
}

.park__facts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
  padding: 10px 12px;
  border: 1px dashed color-mix(in srgb, var(--color-moss) 26%, var(--color-line));
  border-radius: 12px;
  background: color-mix(in srgb, var(--color-paper) 55%, transparent);
}

.park__facts dt {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.park__facts dd {
  margin: 2px 0 0;
  font-size: var(--fs-13);
  font-weight: 600;
  line-height: 1.35;
  color: var(--color-ink);
}

.park__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.park__entries h3,
.park__req-group h3 {
  font-family: var(--font-sans);
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--color-ink);
}

.park__entries ul {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.park__entries li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.park__dot {
  width: 8px;
  height: 8px;
  flex: none;
  margin-top: 4px;
  border-radius: 999px;
  background: var(--color-moss);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-moss) 18%, transparent);
}

.park__dot.is-closed {
  background: var(--color-clay);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-clay) 16%, transparent);
}

.park__entries li span:last-child {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.park__entries strong {
  font-size: var(--fs-11);
  color: var(--color-ink);
}

.park__entries small {
  font-size: var(--fs-11);
  line-height: 1.45;
  color: var(--color-ink-mute);
}

.park__req summary {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--color-paper);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
  cursor: pointer;
}

.park__req summary:hover {
  border-color: var(--color-line-strong);
  color: var(--color-ink);
}

.park__req summary:focus-visible {
  outline: 2px solid var(--color-moss);
  outline-offset: 2px;
}

.park__req-group {
  margin-top: 12px;
}

.park__req-group p {
  margin: 2px 0 6px;
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.park__req-group ul {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding-left: 16px;
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-ink-soft);
}

.park__source {
  margin-top: 10px;
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.park__source a {
  color: var(--color-moss-ink);
  text-underline-offset: 3px;
}

.park__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px dashed color-mix(in srgb, var(--color-line) 80%, transparent);
}

.park__ok,
.park__pending {
  font-size: var(--fs-11);
  line-height: 1.45;
}

.park__ok {
  color: var(--color-moss-dark);
}

.park__pending {
  color: var(--color-clay-ink);
}

.park__updated {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.park__updated svg {
  width: 11px;
  height: 11px;
  flex: none;
}

@media (max-width: 860px) {
  .park__facts {
    grid-template-columns: 1fr 1fr;
  }

  .park__grid {
    grid-template-columns: 1fr;
  }

  .park__updated {
    width: 100%;
    margin-left: 0;
  }
}

@media (max-width: 520px) {
  .park__head {
    flex-wrap: wrap;
  }

  .park__head > :last-child {
    margin-left: 52px;
  }
}

.rhead__credito {
  margin-top: 10px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.03em;
  color: var(--color-ink-mute);
}

.rhead__credito-enlace {
  color: var(--color-ink-mute);
  text-decoration: underline;
  text-underline-offset: 3px;
  transition: color 0.16s ease;
}

.rhead__credito-enlace:hover {
  color: var(--color-ink);
}

.rhead__credito-texto {
  color: var(--color-ink-mute);
}
</style>
