<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { Compass, LoaderCircle, LocateFixed, PanelLeft, PanelLeftClose, X } from '@lucide/vue'
import BrandLockup from '@/components/ui/BrandLockup.vue'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'
import ToastStack from '@/components/ui/ToastStack.vue'
import CategoryFilters from '@/components/explore/CategoryFilters.vue'
import FilterSheet from '@/components/explore/FilterSheet.vue'
import MapCanvas from '@/components/explore/MapCanvas.vue'
import PlaceList from '@/components/explore/PlaceList.vue'
import SearchBar from '@/components/explore/SearchBar.vue'
import SelectedPlaceCard from '@/components/explore/SelectedPlaceCard.vue'
import { useGeolocation, type GeoWatchError } from '@/composables/useGeolocation'
import { usePageMeta } from '@/composables/usePageMeta'
import { useToast } from '@/composables/useToast'
import { useExploreStore } from '@/stores/explore'
import { useSocialStore } from '@/stores/social'
import { ROUTES } from '@/data/routes'
import type { MapReadout } from '@/types'
import { haversineKm, type LatLng } from '@/utils/geo'

usePageMeta(() => ({
  title: 'Mapa general',
  description:
    'Explora el mapa de Santa Rosa de Cabal: senderos, ríos, ciclorrutas y zonas de acampada con filtros por dificultad, distancia y señal.',
}))

const explore = useExploreStore()
const social = useSocialStore()
const route = useRoute()
const router = useRouter()
const {
  filtered,
  selected,
  selectedId,
  hoveredId,
  indexById,
  query,
  category,
  categoryCounts,
  savedIds,
  userLocation,
} = storeToRefs(explore)

const { push } = useToast()
const {
  status: geoStatus,
  watching: geoWatching,
  startWatch: startLiveWatch,
} = useGeolocation()

/* Seguimiento en vivo («estás aquí»): el permiso solo se pide al tocar
   «Cerca de mí», nunca al montar la vista. `liveLocation` mueve el punto
   en cada tick; el store solo se sincroniza en el primer fix y después
   cada ≥50 m, para que la lista no se reordene con cada señal de GPS. */
const liveLocation = ref<LatLng | null>(null)
const liveFixReady = ref(false)
/* Cada incremento pide a MapCanvas un único flyTo (primer fix). */
const centerUserSignal = ref(0)
const LIVE_STORE_SYNC_KM = 0.05
let stopLiveWatch: (() => void) | null = null
let liveErrorNoticeShown = false
let lastStoreLocation: LatLng | null = null

const locateLabel = computed(() => {
  if (geoStatus.value === 'loading') return 'Buscando…'
  if (geoWatching.value) return liveFixReady.value ? 'En vivo · Detener' : 'Buscando señal…'
  return 'Cerca de mí'
})

const panelOpen = ref(true)
const filterOpen = ref(false)
const sheetExpanded = ref(false)
/** Hoja arrastrable: referencia al panel para mover su alto con el dedo. */
const panelEl = ref<HTMLElement | null>(null)

function togglePanel() {
  panelOpen.value = !panelOpen.value
}
const isMobile = ref(
  typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches,
)
const readout = ref<MapReadout>({ lat: 4.868, lng: -75.621, zoom: 12.3 })
let mobileQuery: MediaQueryList | null = null

const latLabel = computed(() => formatCoord(readout.value.lat, 'lat'))
const lngLabel = computed(() => formatCoord(readout.value.lng, 'lng'))

/** Ruta completa a la que pertenece el lugar seleccionado, si existe. */
const selectedRoute = computed(() => {
  const place = selected.value
  if (!place) return undefined
  const match = ROUTES.find((item) => item.stops.some((stop) => stop.placeId === place.id))
  if (!match) return undefined
  return { slug: match.slug, name: match.name, stops: match.stops.length }
})

function formatCoord(value: number, axis: 'lat' | 'lng'): string {
  const hemisphere =
    axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'O'
  const abs = Math.abs(value)
  const degrees = Math.floor(abs)
  const minutesFloat = (abs - degrees) * 60
  const minutes = Math.floor(minutesFloat)
  const seconds = Math.round((minutesFloat - minutes) * 60)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${degrees}°${pad(minutes)}′${pad(seconds)}″ ${hemisphere}`
}

function detenerSeguimiento(sincronizarStore: boolean) {
  /* clearWatch(): cuelga el stop devuelto por startWatch. Sin fuga al
     salir de /mapa ni al detenerlo a mano. */
  stopLiveWatch?.()
  stopLiveWatch = null
  liveFixReady.value = false
  liveErrorNoticeShown = false
  if (sincronizarStore && liveLocation.value) {
    userLocation.value = liveLocation.value
    lastStoreLocation = liveLocation.value
  }
}

function handleLivePosition(coords: LatLng) {
  /* El marcador se mueve con cada tick (vía liveLocation), sin flyTo. */
  liveLocation.value = coords
  liveErrorNoticeShown = false

  if (!liveFixReady.value) {
    liveFixReady.value = true
    lastStoreLocation = coords
    /* Único momento que fuerza sort='cercania' (dentro de setUserLocation). */
    explore.setUserLocation(coords)
    /* Único flyTo de la sesión en vivo: centrar en el primer fix. */
    centerUserSignal.value += 1
    push(
      'Ubicación lista: lugares ordenados por cercanía. Seguimiento en vivo activado: el punto se mueve solo, sin centrar el mapa.',
      'success',
    )
    return
  }

  /* Ticks siguientes: sincronizar el store (distancias/lista) solo tras
     moverse ≥50 m desde la última sincronización, y asignando
     userLocation directamente para no forzar sort='cercania' en cada tick
     ni pisar un orden elegido luego por la persona. */
  if (!lastStoreLocation || haversineKm(coords, lastStoreLocation) >= LIVE_STORE_SYNC_KM) {
    userLocation.value = coords
    lastStoreLocation = coords
  }
}

function handleLiveError(errorInfo: GeoWatchError) {
  if (errorInfo.denied) {
    /* Terminal: un solo aviso, con pista de cómo habilitar el permiso. */
    detenerSeguimiento(true)
    push(errorInfo.message, 'error')
    return
  }
  /* Sin señal/tiempo agotado: el watch sigue intentándolo; avisamos una
     sola vez hasta que llegue una posición válida (sin bucle de toasts). */
  if (liveErrorNoticeShown) return
  liveErrorNoticeShown = true
  push(errorInfo.message, 'error')
}

function handleLocate() {
  if (geoStatus.value === 'loading') return

  if (geoWatching.value) {
    detenerSeguimiento(true)
    push('Seguimiento en vivo detenido. Tu última ubicación queda como referencia.', 'info')
    return
  }

  liveErrorNoticeShown = false
  stopLiveWatch = startLiveWatch({
    onPosition: handleLivePosition,
    onError: handleLiveError,
  })
}

function handleSave(id: string) {
  explore.toggleSaved(id)
  push(
    explore.savedIds.has(id) ? 'Guardado en tu cuaderno de campo.' : 'Quitado de tus guardados.',
    explore.savedIds.has(id) ? 'success' : 'info',
  )
}

/* «Entrar»: abre el perfil local editable. Es el registro local de la fase;
   la cuenta real (con backend) llega después. */
function openSignIn() {
  void router.push({ path: '/perfil', query: { editar: '1' } })
}

/* «Proponer un lugar»: abre el compositor en modo hallazgo, que es la
   entrada para sugerir algo nuevo en el mapa. */
function openPropose() {
  void router.push({ path: '/publicar', query: { proponer: '1' } })
}

/* «Ver detalle»: lleva a la ficha completa de la ruta que contiene el lugar.
   Si el lugar no pertenece a ninguna ruta, lo decimos con honestidad en vez
   de prometer una ficha que no existe. */
function openDetail(id: string) {
  const match = ROUTES.find((item) => item.stops.some((stop) => stop.placeId === id))
  if (match) {
    void router.push(`/rutas/${match.slug}`)
    return
  }
  const place = explore.places.find((item) => item.id === id)
  push(
    `${place?.name ?? 'Este lugar'} es una parada del mapa: aún no tiene ficha propia.`,
    'info',
  )
}

/* «Compartir lugar»: enlace profundo a la ficha en el mapa (?lugar=). */
async function sharePlace(id: string) {
  const place = explore.places.find((item) => item.id === id)
  const url = `${window.location.origin}/mapa?lugar=${id}`
  const title = place?.name ?? 'Lugar NATIVE'

  if (navigator.share) {
    try {
      await navigator.share({ title, url })
      push('Enlace compartido.', 'success')
    } catch (error) {
      /* Cancelar el diálogo nativo no es un error. */
      if ((error as Error).name !== 'AbortError') {
        push('No pudimos abrir el compartir.', 'error')
      }
    }
    return
  }

  try {
    await navigator.clipboard.writeText(url)
    push('Enlace copiado al portapapeles.', 'success')
  } catch {
    push('No pudimos copiar el enlace.', 'error')
  }
}

/**
 * Arrastre de la hoja con el dedo: la hoja sigue al dedo mientras se mueve
 * y, al soltar, encaja en la posición más cercana (cerrada · normal ·
 * expandida). El clic sin movimiento sigue alternando como antes.
 */
const HOJA_CERRADA = 48

function hojaNormal() {
  return Math.round(window.innerHeight * 0.4)
}

function hojaAbierta() {
  return Math.round(window.innerHeight * 0.88)
}

function encajarHoja(alto: number) {
  const opciones: Array<{ alto: number; cerrada: boolean; abierta: boolean }> = [
    { alto: HOJA_CERRADA, cerrada: true, abierta: false },
    { alto: hojaNormal(), cerrada: false, abierta: false },
    { alto: hojaAbierta(), cerrada: false, abierta: true },
  ]
  const mejor = opciones.reduce((a, b) =>
    Math.abs(b.alto - alto) < Math.abs(a.alto - alto) ? b : a,
  )
  sheetExpanded.value = mejor.abierta
  panelOpen.value = !mejor.cerrada
}

let gripStartY = 0
let gripStartH = 0
let gripDragging = false
let gripMoved = false

function onGripDown(event: PointerEvent) {
  if (!isMobile.value) return
  gripDragging = true
  gripMoved = false
  gripStartY = event.clientY
  gripStartH = panelEl.value?.offsetHeight ?? hojaNormal()
  // La captura hace que el dedo siga moviéndose fuera del tirador; si el
  // puntero ya se soltó, el navegador lo ignora y el arrastre sigue igual.
  try {
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
  } catch {
    /* sin captura */
  }
}

function onGripMove(event: PointerEvent) {
  if (!gripDragging || !panelEl.value) return
  const delta = gripStartY - event.clientY // subir, en positivo
  if (Math.abs(delta) < 6) return
  gripMoved = true
  const el = panelEl.value
  const alto = Math.min(hojaAbierta(), Math.max(HOJA_CERRADA, gripStartH + delta))
  el.classList.add('is-dragging')
  el.style.height = `${alto}px`
}

function onGripUp() {
  if (!gripDragging) return
  gripDragging = false
  const el = panelEl.value
  if (!el) return
  if (gripMoved) encajarHoja(el.offsetHeight)
  el.classList.remove('is-dragging')
  el.style.height = ''
}

function onGripClick() {
  if (gripMoved) {
    gripMoved = false
    return
  }
  sheetExpanded.value = !sheetExpanded.value
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  if (filterOpen.value) {
    filterOpen.value = false
  } else if (selectedId.value) {
    explore.select(null)
  }
}

watch(filtered, (list) => {
  if (selectedId.value && !list.some((place) => place.id === selectedId.value)) {
    explore.select(null)
  }
})

/* Enlaces compartibles: /?lugar=termales-santa-rosa */
watch(selectedId, (id) => {
  const current = typeof route.query.lugar === 'string' ? route.query.lugar : null
  if (id === current) return

  const nextQuery = { ...route.query }
  if (id) nextQuery.lugar = id
  else delete nextQuery.lugar

  router.replace({ query: nextQuery })
})

function applyDeepLink() {
  const id = route.query.lugar
  if (typeof id === 'string' && explore.places.some((place) => place.id === id)) {
    explore.select(id)
  }
}

onMounted(() => {
  mobileQuery = window.matchMedia('(max-width: 1023px)')
  isMobile.value = mobileQuery.matches
  mobileQuery.addEventListener('change', onViewportChange)
  window.addEventListener('keydown', onKeydown)
  applyDeepLink()
})

onBeforeUnmount(() => {
  /* Cero fugas: el watchPosition muere con la vista. */
  detenerSeguimiento(false)
  mobileQuery?.removeEventListener('change', onViewportChange)
  window.removeEventListener('keydown', onKeydown)
})

function onViewportChange(event: MediaQueryListEvent) {
  isMobile.value = event.matches
}
</script>

<template>
  <div
    class="app"
    :class="{
      'has-selection': !!selected,
      'is-expanded': sheetExpanded,
      'panel-closed': !panelOpen,
    }"
  >
    <aside
      ref="panelEl"
      class="panel"
      :class="{ 'is-expanded': sheetExpanded, 'panel--closed': !panelOpen }"
    >
      <button
        type="button"
        class="panel__close"
        v-if="isMobile && !panelOpen"
        aria-label="Ver lista de lugares"
        @click="togglePanel"
      >
        <span class="close__bars" aria-hidden="true" />
        <span class="close__label">Ver lugares</span>
      </button>

      <button
        type="button"
        class="panel__grip"
        aria-label="Mostrar u ocultar la lista de lugares"
        :aria-expanded="sheetExpanded"
        @pointerdown="onGripDown"
        @pointermove="onGripMove"
        @pointerup="onGripUp"
        @pointercancel="onGripUp"
        @click="onGripClick"
      >
        <span class="panel__grip-bar" aria-hidden="true" />
      </button>

      <div id="sheet-selection" class="panel__selection"></div>

      <div class="panel__top">
        <header class="panel__head">
          <BrandLockup />
          <div class="head__actions">
            <button
              type="button"
              class="head__collapse"
              aria-label="Ocultar la lista de lugares"
              title="Ocultar la lista"
              @click="togglePanel"
            >
              <PanelLeftClose aria-hidden="true" />
            </button>
            <ThemeToggle />
          </div>
        </header>

        <nav class="head__nav" aria-label="Navegación principal">
          <RouterLink to="/" class="head__link">Rutas</RouterLink>
          <RouterLink to="/cuaderno" class="head__link head__link--saved">
            Cuaderno
            <span v-if="savedIds.size" class="head__count">{{ savedIds.size }}</span>
          </RouterLink>
          <button type="button" class="head__cta" @click="openSignIn">Entrar</button>
        </nav>
      </div>

      <div class="panel__intro">
        <svg class="hero__topo" viewBox="0 0 320 190" fill="none" aria-hidden="true">
          <g stroke="currentColor" stroke-width="1" stroke-linecap="round">
            <path d="M-8 34c46-14 62 18 104 12s56-34 104-26 64 30 128 16" opacity="0.5" />
            <path d="M-8 52c44-12 60 16 102 10s58-30 106-22 62 26 128 14" opacity="0.44" />
            <path d="M-8 70c42-10 58 14 100 8s60-26 108-18 60 22 128 12" opacity="0.38" />
            <path d="M-8 88c40-8 56 12 98 6s62-22 110-14 58 18 128 10" opacity="0.32" />
            <path d="M-8 106c38-6 54 10 96 4s64-18 112-10 56 14 128 8" opacity="0.26" />
            <path d="M-8 124c36-4 52 8 94 2s66-14 114-6 54 10 128 6" opacity="0.2" />
          </g>
        </svg>

        <p class="eyebrow">Guía de campo · Eje Cafetero</p>
        <h1>Tu próxima <em>salida</em> empieza aquí</h1>
        <p class="panel__lede">
          Senderos, ríos, ciclorrutas y acampadas verificadas en Santa Rosa de Cabal.
        </p>

        <div class="profile" aria-hidden="true">
          <span class="profile__mark">2.100 m</span>
          <svg class="profile__line" viewBox="0 0 300 40" fill="none" preserveAspectRatio="none">
            <path
              d="M0 34 22 34 40 18 52 26 68 9 86 24 102 15 120 31 142 31 160 13 180 25 198 17 218 33 244 33 262 21 280 27 296 11 300 15"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          </svg>
          <span class="profile__mark">900 m</span>
        </div>
      </div>

      <div class="panel__tools">
        <div class="tools__top">
          <BrandLockup class="brand-mobile" compact />
          <div class="tools__actions">
            <button
              type="button"
              class="tools__close"
              aria-label="Cerrar la lista y ver el mapa completo"
              title="Cerrar la lista"
              @click="togglePanel"
            >
              <X aria-hidden="true" />
            </button>
            <ThemeToggle />
          </div>
        </div>
        <SearchBar v-model="query" />
        <CategoryFilters v-model="category" :counts="categoryCounts" />
      </div>

      <PlaceList :filters-open="filterOpen" @open-filters="filterOpen = true" @propose="openPropose" />

      <footer class="panel__foot">
        <span class="panel__foot-dot" aria-hidden="true" />
        <span>OpenStreetMap</span>
        <span class="panel__foot-sep" aria-hidden="true">·</span>
        <span>{{ explore.places.length }} lugares de muestra</span>
      </footer>
    </aside>

    <main id="contenido" tabindex="-1" class="map-area">
      <button
        v-if="!isMobile && !panelOpen"
        type="button"
        class="reopen-panel"
        @click="togglePanel"
      >
        <PanelLeft aria-hidden="true" />
        Ver lugares
      </button>

      <MapCanvas
        :places="filtered"
        :selected-id="selectedId"
        :hovered-id="hoveredId"
        :user-location="liveLocation ?? userLocation"
        :center-user-signal="centerUserSignal"
        :index-by-id="indexById"
        @select="explore.select"
        @deselect="explore.select(null)"
        @center-change="readout = $event"
      />

      <div class="map-readout" aria-hidden="true">
        <Compass class="map-readout__rose" />
        <span>{{ latLabel }}</span>
        <span class="map-readout__sep">·</span>
        <span>{{ lngLabel }}</span>
        <span class="map-readout__zoom">z{{ readout.zoom.toFixed(1) }}</span>
      </div>

      <div class="compass" aria-hidden="true">
        <svg viewBox="0 0 60 60" fill="none">
          <circle cx="30" cy="30" r="20.5" stroke="currentColor" stroke-opacity="0.22" />
          <circle
            cx="30"
            cy="30"
            r="13.5"
            stroke="currentColor"
            stroke-opacity="0.16"
            stroke-dasharray="1.5 3"
          />
          <path d="M30 11.5 33.4 26.6 30 24.2 26.6 26.6Z" fill="var(--color-clay)" />
          <path d="M30 48.5 33.4 33.4 30 35.8 26.6 33.4Z" fill="currentColor" opacity="0.3" />
          <circle cx="30" cy="30" r="2" fill="currentColor" />
          <path
            d="M30 3.5v3M30 53.5v3M3.5 30h3M53.5 30h3"
            stroke="currentColor"
            stroke-opacity="0.4"
          />
        </svg>
        <span class="compass__n">N</span>
      </div>

      <button
        type="button"
        class="locate"
        :class="{ 'is-loading': geoStatus === 'loading', 'is-live': geoWatching }"
        :disabled="geoStatus === 'loading'"
        :aria-pressed="geoWatching"
        :aria-label="geoWatching ? 'Detener ubicación en vivo' : 'Cerca de mí: activar ubicación en vivo'"
        :title="geoWatching ? 'En vivo: toca para detener el seguimiento' : 'Ver lugares cerca de mí'"
        @click="handleLocate"
      >
        <LoaderCircle v-if="geoStatus === 'loading'" aria-hidden="true" />
        <LocateFixed v-else aria-hidden="true" />
        <span
          v-if="geoWatching && geoStatus !== 'loading'"
          class="locate__live-dot"
          aria-hidden="true"
        />
        <span class="locate__label">{{ locateLabel }}</span>
      </button>

      <Teleport to="#sheet-selection" :disabled="!isMobile" defer>
        <Transition name="card">
          <SelectedPlaceCard
            v-if="selected"
            class="selection"
            :place="selected"
            :index="indexById[selected.id] ?? 0"
            :saved="savedIds.has(selected.id)"
            :distance-km="explore.distanceOf(selected)"
            :route="selectedRoute"
            :entries="social.visiblePostsForPlace(selected.id)"
            @close="explore.select(null)"
            @save="handleSave"
            @share="sharePlace"
            @open="openDetail"
          />
        </Transition>
      </Teleport>

      <ToastStack />
    </main>

    <FilterSheet :open="filterOpen" @close="filterOpen = false" />
  </div>
</template>

<style scoped>
.app {
  position: relative;
  display: grid;
  grid-template-columns: minmax(360px, 420px) minmax(0, 1fr);
  height: 100dvh;
  overflow: hidden;
  background: var(--color-paper);
}

/* ------------------------------ Panel ------------------------------ */
.panel {
  position: relative;
  z-index: 10;
  display: grid;
  grid-template-rows: auto auto auto minmax(0, 1fr) auto;
  min-height: 0;
  background: linear-gradient(180deg, var(--color-paper) 0%, var(--color-paper) 100%);
  border-right: 1px solid var(--color-line);
}

.panel::after {
  content: '';
  position: absolute;
  top: 0;
  right: -7px;
  bottom: 0;
  width: 7px;
  background: linear-gradient(90deg, rgba(35, 35, 35, 0.05), transparent);
  pointer-events: none;
  z-index: 2;
}

/* Botón de abrir/cerrar lista (solo móvil) */
.panel__close {
  position: absolute;
  top: 12px;
  left: 50%;
  z-index: 50;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-card);
  color: var(--color-ink);
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  transform: translateX(-50%);
  box-shadow: 0 12px 26px -22px rgba(35, 35, 35, 0.9);
  backdrop-filter: blur(8px);
}

.panel__close:hover {
  border-color: var(--color-moss);
  color: var(--color-moss);
}

.panel__close svg {
  width: 14px;
  height: 14px;
}

.panel__close--open {
  left: auto;
  right: 12px;
  transform: none;
  padding: 0 10px;
  height: 36px;
}

.panel__close--open .close__label {
  display: none;
}

/* Panel cerrado: en móvil se reduce a una barra; en escritorio desaparece. */
@media (max-width: 1023px) {
  .panel--closed {
    height: 48px !important;
    min-height: 48px;
    grid-template-rows: 48px !important;
    overflow: hidden;
    border: 0;
    box-shadow: 0 -10px 30px -14px rgba(35, 35, 35, 0.5);
  }

  .panel--closed .panel__top,
  .panel--closed .panel__head,
  .panel--closed .panel__intro,
  .panel--closed .panel__tools,
  .panel--closed .panel__foot,
  .panel--closed .list,
  .panel--closed .panel__selection {
    display: none !important;
  }

  .panel--closed .panel__grip {
    display: none !important;
  }

  .panel--closed .panel__close--open {
    display: block !important;
  }
}

@media (min-width: 1024px) {
  .app.panel-closed {
    grid-template-columns: minmax(0, 1fr);
  }

  .app.panel-closed .panel {
    display: none;
  }
}

.panel__grip {
  display: none;
}

.panel__selection {
  display: none;
}

.panel__top {
  min-width: 0;
}

.panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding: 16px 20px 4px;
}

.head__nav {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
  padding: 0 20px 14px;
}

.head__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.head__link {
  padding: 5px 2px;
  border-bottom: 1px solid transparent;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-ink-mute);
  text-decoration: none;
  transition:
    color 0.15s ease,
    border-color 0.15s ease;
}

.head__link:hover {
  color: var(--color-ink);
  border-color: var(--color-ink);
}

.head__link--saved {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.head__count {
  display: inline-grid;
  place-items: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--color-moss-soft);
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 600;
  line-height: 1;
  color: var(--color-moss-dark);
  font-variant-numeric: tabular-nums;
}

.head__cta {
  height: 32px;
  padding: 0 13px;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink-soft);
  font-size: 12px;
  font-weight: 600;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.head__cta:hover {
  background: var(--color-ink);
  border-color: var(--color-ink);
  color: var(--color-paper);
}

.head__collapse {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink-mute);
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    background 0.15s ease;
}

.head__collapse:hover {
  border-color: var(--color-moss);
  color: var(--color-moss);
}

.head__collapse svg {
  width: 15px;
  height: 15px;
}

.reopen-panel {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 16;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 13px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-card);
  color: var(--color-ink);
  font-size: 11.5px;
  font-weight: 600;
  box-shadow: 0 12px 26px -22px rgba(35, 35, 35, 0.9);
  backdrop-filter: blur(8px);
}

.reopen-panel:hover {
  border-color: var(--color-moss);
  color: var(--color-moss);
}

.reopen-panel svg {
  width: 15px;
  height: 15px;
  color: var(--color-moss);
}

@media (min-width: 1024px) {
  .app.panel-closed :deep(.map-park) {
    left: 148px;
  }

  .app.panel-closed .map-readout {
    display: none;
  }
}

.panel__intro {
  position: relative;
  padding: 4px 20px 14px;
  overflow: hidden;
}

.hero__topo {
  position: absolute;
  top: -18px;
  right: -46px;
  width: 300px;
  height: auto;
  color: var(--color-moss);
  opacity: 0.16;
  pointer-events: none;
  -webkit-mask-image: radial-gradient(120% 100% at 70% 20%, #000 30%, transparent 78%);
  mask-image: radial-gradient(120% 100% at 70% 20%, #000 30%, transparent 78%);
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 500;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--color-moss-ink);
}

.eyebrow::before {
  content: '';
  width: 22px;
  height: 1px;
  background: currentColor;
}

.panel__intro h1 {
  position: relative;
  margin-top: 10px;
  font-size: clamp(26px, 2.35vw, 32px);
  line-height: 1.02;
  letter-spacing: -0.032em;
  text-wrap: balance;
}

.panel__intro h1 em {
  font-style: italic;
  color: var(--color-moss-ink);
}

.panel__lede {
  position: relative;
  margin-top: 9px;
  max-width: 34ch;
  font-size: 13px;
  line-height: 1.45;
  color: var(--color-ink-mute);
}

/* Perfil topográfico decorativo: remate editorial del encabezado */
.profile {
  position: relative;
  display: flex;
  align-items: flex-end;
  gap: 8px;
  margin-top: 14px;
  padding-top: 4px;
  border-top: 1px dashed color-mix(in srgb, var(--color-line-strong) 80%, transparent);
}

.profile__mark {
  flex: none;
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--color-ink-mute);
  padding-bottom: 1px;
}

.profile__line {
  flex: 1;
  height: 26px;
  color: var(--color-moss);
  opacity: 0.55;
}

.panel__tools {
  display: grid;
  gap: 9px;
  padding: 0 20px 14px;
}

.tools__top {
  display: none;
}

.tools__actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tools__close {
  display: none;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-card);
  color: var(--color-ink-mute);
}

.tools__close:hover {
  border-color: var(--color-moss);
  color: var(--color-moss);
}

.tools__close svg {
  width: 15px;
  height: 15px;
}

.brand-mobile {
  display: none;
}

.panel__foot {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 18px calc(9px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--color-line);
  background: var(--color-paper-2);
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.02em;
  color: var(--color-ink-mute);
}

.panel__foot-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--color-moss);
  box-shadow: 0 0 0 3px rgba(31, 111, 67, 0.14);
}

.panel__foot-sep {
  opacity: 0.5;
}

/* ------------------------------ Mapa ------------------------------ */
.map-area {
  position: relative;
  min-width: 0;
  overflow: hidden;
  background: var(--color-paper-3);
}

.map-readout {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 12;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 12px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-card) 86%, transparent);
  backdrop-filter: blur(8px);
  box-shadow: 0 12px 26px -22px rgba(35, 35, 35, 0.9);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums;
  color: var(--color-ink-soft);
}

.map-readout__rose {
  width: 13px;
  height: 13px;
  color: var(--color-moss);
}

.map-readout__sep {
  opacity: 0.45;
}

.map-readout__zoom {
  margin-left: 3px;
  padding-left: 8px;
  border-left: 1px solid var(--color-line);
  font-weight: 700;
  color: var(--color-moss-ink);
}

/* Brújula de instrumento: remate cartográfico de la esquina */
.compass {
  position: absolute;
  right: 16px;
  bottom: 58px;
  z-index: 12;
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-card) 88%, transparent);
  backdrop-filter: blur(8px);
  color: var(--color-ink-soft);
  box-shadow: 0 14px 28px -22px rgba(35, 35, 35, 0.95);
  pointer-events: none;
}

.compass svg {
  width: 46px;
  height: 46px;
}

.compass__n {
  position: absolute;
  top: 3px;
  left: 50%;
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--color-clay);
  transform: translateX(-50%);
}

.locate {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 14;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 42px;
  padding: 0 15px 0 12px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-card);
  color: var(--color-ink);
  font-size: 12.5px;
  font-weight: 600;
  box-shadow:
    0 14px 28px -20px rgba(35, 35, 35, 0.9),
    0 1px 2px rgba(35, 35, 35, 0.06);
  transition:
    border-color 0.16s ease,
    color 0.16s ease,
    opacity 0.2s ease,
    transform 0.2s ease;
}

.locate:hover:not(:disabled) {
  border-color: var(--color-moss);
  color: var(--color-moss);
}

.locate:disabled {
  cursor: progress;
}

.locate svg {
  width: 17px;
  height: 17px;
  color: var(--color-moss);
}

.locate.is-loading svg {
  animation: spin 1s linear infinite;
}

/* En vivo: el botón se tiñe y el punto late; tocarlo detiene el seguimiento. */
.locate.is-live {
  border-color: color-mix(in srgb, var(--color-moss) 55%, var(--color-line));
  background: var(--color-moss-soft);
  color: var(--color-moss-dark);
}

.locate__live-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--color-moss);
  animation: locate-pulse 1.6s ease-out infinite;
}

@keyframes locate-pulse {
  0% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--color-moss) 45%, transparent);
  }
  70% {
    box-shadow: 0 0 0 7px transparent;
  }
  100% {
    box-shadow: 0 0 0 0 transparent;
  }
}

@media (prefers-reduced-motion: reduce) {
  .locate__live-dot {
    animation: none;
  }
}

.selection {
  position: absolute;
  left: 16px;
  bottom: 16px;
  z-index: 20;
  width: min(378px, calc(100% - 32px));
}

/* --------------------------- Responsive --------------------------- */
@media (max-width: 1023px) {
  .app {
    display: block;
  }

  .map-area {
    position: absolute;
    inset: 0;
  }

  .panel {
    position: fixed;
    left: 0;
    right: 0;
    bottom: var(--snav-space);
    z-index: 30;
    display: grid;
    grid-template-rows: auto auto minmax(0, 1fr);
    height: var(--sheet-h);
    border: 0;
    border-top: 1px solid var(--color-line-strong);
    border-radius: 24px 24px 0 0;
    box-shadow: 0 -26px 60px -34px rgba(35, 35, 35, 0.75);
    transition: height 0.34s cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  .panel.is-expanded {
    height: 88dvh;
  }

  /* Mientras se arrastra, la hoja sigue al dedo sin animación intermedia;
     al soltar vuelve a la transición para encajar en la posición final. */
  .panel.is-dragging {
    transition: none;
  }

  .panel.is-dragging .panel__grip {
    cursor: grabbing;
  }

  .panel::after {
    display: none;
  }

  .panel__grip {
    display: grid;
    place-items: center;
    width: 100%;
    height: auto;
    min-height: 44px;
    padding: 10px 0;
    border: 0;
    background: transparent;
    touch-action: none;
    cursor: grab;
  }

  /* Hoja expandida: los controles del mapa sobran bajo la lámina. */
  .app.is-expanded :deep(.maplibregl-ctrl-bottom-right) {
    opacity: 0;
    pointer-events: none;
  }

  .panel__grip-bar {
    width: 42px;
    height: 4px;
    border-radius: 999px;
    background: var(--color-line-strong);
    transition: background 0.15s ease;
  }

  .panel__grip:hover .panel__grip-bar {
    background: var(--color-ink-mute);
  }

  .panel__top,
  .panel__intro,
  .panel__foot {
    display: none;
  }

  .panel__selection {
    display: block;
    min-height: 0;
    padding: 0 12px;
  }

  .panel__tools {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 40;
    gap: 8px;
    padding: calc(9px + env(safe-area-inset-top)) 12px 16px;
    background: linear-gradient(
      180deg,
      color-mix(in srgb, var(--color-paper) 98%, transparent) 0%,
      color-mix(in srgb, var(--color-paper) 94%, transparent) 58%,
      transparent 100%
    );
    transition:
      opacity 0.22s ease,
      transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  /* Con la hoja desplegada el buscador estorba: la lista toma la pantalla. */
  .app.is-expanded .panel__tools {
    opacity: 0;
    transform: translateY(-12px);
    pointer-events: none;
  }

  .brand-mobile {
    display: flex;
  }

  .tools__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .tools__close {
    display: grid;
  }

  .head__collapse {
    display: none;
  }

  .map-readout {
    display: none;
  }

  .compass {
    display: none;
  }

  .locate {
    top: auto;
    right: 12px;
    bottom: calc(var(--sheet-h) + 14px + var(--snav-space));
    width: 46px;
    height: 46px;
    padding: 0;
    justify-content: center;
    border-radius: 15px;
    box-shadow:
      0 16px 30px -18px rgba(35, 35, 35, 0.9),
      0 1px 2px rgba(35, 35, 35, 0.08);
  }

  .locate__label {
    display: none;
  }

  .app.is-expanded .locate {
    opacity: 0;
    transform: scale(0.92);
    pointer-events: none;
  }

  /* Con la lista cerrada el mapa ocupa toda la pantalla: el botón baja. */
  .app.panel-closed .locate {
    bottom: calc(48px + 16px + var(--snav-space));
  }

  .selection {
    position: static;
    width: 100%;
  }
}

@media (min-width: 900px) and (max-width: 1023px) {
  /* SocialNav ya está oculto aquí, pero --snav-space sigue sumando 62px. */
  .panel {
    bottom: 0;
  }

  .locate {
    bottom: calc(var(--sheet-h) + 14px);
  }

  .app :deep(.toasts) {
    bottom: calc(var(--sheet-h) + 12px);
  }
}

@media (min-width: 1600px) {
  .app {
    grid-template-columns: minmax(360px, 420px) minmax(0, 1fr);
  }
}
</style>
