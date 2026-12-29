<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  ScaleControl,
  type GeoJSONSource,
} from 'maplibre-gl'
import { MAP_STYLE, SANTA_ROSA, addRouteArrow, createRouteEndpoint } from '@/lib/maplibre'
import { CATEGORY_META } from '@/data/categories'
import { LOS_NEVADOS } from '@/data/protected-areas'
import { ROUTES } from '@/data/routes'
import { CircleAlert, LoaderCircle, ShieldCheck, TriangleAlert } from '@lucide/vue'
import type { MapReadout, Place } from '@/types'
import type { LatLng } from '@/utils/geo'

const props = withDefaults(
  defineProps<{
    places: Place[]
    selectedId: string | null
    hoveredId: string | null
    userLocation: LatLng | null
    /* Señal incremental: cada incremento pide centrar una sola vez en el
       usuario (primer fix en vivo o demanda explícita). Sin incremento,
       los cambios de userLocation solo mueven el punto, nunca la cámara. */
    centerUserSignal?: number
    indexById: Record<string, number>
  }>(),
  { centerUserSignal: 0 },
)

const emit = defineEmits<{
  select: [id: string]
  deselect: []
  'center-change': [payload: MapReadout]
}>()

const container = ref<HTMLDivElement | null>(null)
const failed = ref(false)
const loading = ref(true)
const tilesFailed = ref(false)

let map: MapLibreMap | null = null
let styleReady = false
let userMarker: Marker | null = null
let resizeObserver: ResizeObserver | null = null
let frame = 0
let tileErrors = 0

const markers = new Map<string, { marker: Marker; el: HTMLButtonElement }>()
const parkMarkers: Marker[] = []
const endpointMarkers: Marker[] = []

/** Ruta a la que pertenece el lugar seleccionado, si existe. */
const activeRoute = computed(() => {
  if (!props.selectedId) return undefined
  return ROUTES.find((route) => route.stops.some((stop) => stop.placeId === props.selectedId))
})

function pinElement(place: Place): HTMLButtonElement {
  const meta = CATEGORY_META[place.category]
  const num = String(props.indexById[place.id] ?? 0).padStart(2, '0')
  const el = document.createElement('button')
  el.type = 'button'
  el.className = 'pin'
  el.style.setProperty('--pin', meta.color)
  el.dataset.pattern = meta.pattern
  el.dataset.cat = meta.id
  el.setAttribute('aria-label', `${num}. ${place.name} · ${meta.short}`)
  el.title = `${num} · ${place.name}`
  el.innerHTML = `
    <span class="pin__inner">
      <span class="pin__halo"></span>
      <span class="pin__stem"></span>
      <span class="pin__badge"><span class="pin__pattern"></span><span class="pin__num">${num}</span></span>
    </span>
  `
  el.addEventListener('click', (event) => {
    event.stopPropagation()
    emit('select', place.id)
  })
  return el
}

function syncMarkers(list: Place[]) {
  if (!map) return

  const alive = new Set(list.map((place) => place.id))
  for (const [id, entry] of markers) {
    if (!alive.has(id)) {
      entry.marker.remove()
      markers.delete(id)
    }
  }

  for (const place of list) {
    const existing = markers.get(place.id)
    if (existing) {
      existing.el.classList.toggle('is-selected', place.id === props.selectedId)
      existing.el.classList.toggle('is-hovered', place.id === props.hoveredId)
      continue
    }

    const el = pinElement(place)
    if (place.id === props.selectedId) el.classList.add('is-selected')
    if (place.id === props.hoveredId) el.classList.add('is-hovered')

    const marker = new Marker({ element: el, anchor: 'bottom' })
      .setLngLat([place.lng, place.lat])
      .addTo(map)

    markers.set(place.id, { marker, el })
  }
}

function syncHover() {
  for (const [id, entry] of markers) {
    entry.el.classList.toggle('is-hovered', id === props.hoveredId)
  }
}

function addProtectedArea() {
  if (!map) return

  const data = {
    type: 'Feature' as const,
    properties: { name: LOS_NEVADOS.name },
    geometry: {
      type: 'Polygon' as const,
      coordinates: [LOS_NEVADOS.boundary],
    },
  }

  const source = map.getSource('protected-area')
  if (source) {
    ;(source as GeoJSONSource).setData(data)
    return
  }

  map.addSource('protected-area', { type: 'geojson', data })

  map.addLayer({
    id: 'protected-area-fill',
    type: 'fill',
    source: 'protected-area',
    paint: { 'fill-color': '#078080', 'fill-opacity': 0.1 },
  })

  map.addLayer({
    id: 'protected-area-line',
    type: 'line',
    source: 'protected-area',
    paint: {
      'line-color': '#056464',
      'line-width': 2.2,
      'line-dasharray': [2, 1.6],
      'line-opacity': 0.85,
    },
  })
}

function addParkEntries() {
  if (!map) return

  for (const marker of parkMarkers) marker.remove()
  parkMarkers.length = 0

  for (const entry of LOS_NEVADOS.entryPoints) {
    const el = document.createElement('div')
    el.className = `park-entry${entry.authorized ? '' : ' is-closed'}`
    el.setAttribute('role', 'img')
    el.setAttribute(
      'aria-label',
      `${entry.name}: ${entry.authorized ? 'entrada autorizada' : 'entrada no autorizada'}. ${entry.note}`,
    )
    el.title = `${entry.name} · ${entry.authorized ? 'Entrada autorizada' : 'No autorizada'}`
    el.innerHTML = `<span class="park-entry__dot"></span><span class="park-entry__label">${entry.name}</span>`

    parkMarkers.push(
      new Marker({ element: el, anchor: 'left' })
        .setLngLat(entry.coordinates)
        .addTo(map as MapLibreMap),
    )
  }

  const label = document.createElement('div')
  label.className = 'park-area-label'
  label.setAttribute('role', 'img')
  label.setAttribute(
    'aria-label',
    `${LOS_NEVADOS.name}. Perímetro demostrativo, no es la delimitación oficial.`,
  )
  label.innerHTML = '<span aria-hidden="true"></span>PNN Los Nevados · perímetro demostrativo'
  parkMarkers.push(
    new Marker({ element: label, anchor: 'center' })
      .setLngLat([-75.43, 4.862])
      .addTo(map as MapLibreMap),
  )
}

function focusPark() {
  if (!map) return
  const bounds = new LngLatBounds()
  for (const [lng, lat] of LOS_NEVADOS.boundary) bounds.extend([lng, lat])
  map.fitBounds(bounds, { padding: mapPadding(), maxZoom: 11.4, duration: 1100 })
}

function syncTrail() {
  /* MapLibre lanza si se añaden fuentes/capas antes de que cargue el estilo.
     Un enlace ?lugar= selecciona en el mount, todavía sin estilo, y la
     excepción abortaba el render de la ficha entera. El handler de 'load'
     vuelve a sincronizar con el estado ya elegido. */
  if (!map || !styleReady) return

  for (const marker of endpointMarkers) marker.remove()
  endpointMarkers.length = 0

  const route = activeRoute.value
  const source = map.getSource('selected-trail') as GeoJSONSource | undefined

  if (!route) {
    if (source) {
      source.setData({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: [] },
      })
    }
    return
  }

  const data = {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'LineString' as const,
      coordinates: route.path,
    },
  }

  if (source) {
    source.setData(data)
    map.setPaintProperty('selected-trail-line', 'line-color', CATEGORY_META[route.category].color)
  } else {
    map.addSource('selected-trail', { type: 'geojson', data })

    map.addLayer({
      id: 'selected-trail-casing',
      type: 'line',
      source: 'selected-trail',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#f8f5f2',
        'line-width': 10,
        'line-opacity': 0.9,
      },
    })

    map.addLayer({
      id: 'selected-trail-line',
      type: 'line',
      source: 'selected-trail',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': CATEGORY_META[route.category].color,
        'line-width': 5,
      },
    })

    addRouteArrow(map)
    map.addLayer({
      id: 'selected-trail-arrows',
      type: 'symbol',
      source: 'selected-trail',
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 58,
        'icon-image': 'route-arrow',
        'icon-size': 0.55,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-rotation-alignment': 'map',
      },
    })
  }

  /* Extremos marcados: punto de inicio (teal) y punto final (coral). */
  if (route.path.length >= 2) {
    endpointMarkers.push(createRouteEndpoint('start', route.path[0]).addTo(map))
    endpointMarkers.push(createRouteEndpoint('finish', route.path[route.path.length - 1]).addTo(map))
  }
}

function syncSelected() {
  const routeStops = activeRoute.value
    ? new Set(activeRoute.value.stops.map((stop) => stop.placeId))
    : null

  for (const [id, entry] of markers) {
    entry.el.classList.toggle('is-selected', id === props.selectedId)
    entry.el.classList.toggle('is-dimmed', Boolean(routeStops) && !routeStops?.has(id))
  }

  if (!map) return

  syncTrail()

  const route = activeRoute.value
  if (route) {
    const bounds = new LngLatBounds()
    for (const [lng, lat] of route.path) bounds.extend([lng, lat])
    map.fitBounds(bounds, { padding: mapPadding(), maxZoom: 14, duration: 950 })
    return
  }

  if (!props.selectedId) return
  const place = props.places.find((item) => item.id === props.selectedId)
  if (!place) return

  map.flyTo({
    center: [place.lng, place.lat],
    zoom: Math.max(map.getZoom(), 13.4),
    duration: 950,
    essential: true,
    padding: mapPadding(),
  })
}

/* Mover el punto es lo habitual (ticks en vivo); centrar con flyTo solo
   cuando center=true: primer fix o demanda explícita vía centerUserSignal.
   Antes del 'load' no se toca el mapa: en ese handler se repintará el
   marcador y, si la señal ya estaba pedida, se centrará una vez. */
function syncUserMarker(center = false) {
  if (!map || !styleReady) return

  if (!props.userLocation) {
    userMarker?.remove()
    userMarker = null
    return
  }

  const { lat, lng } = props.userLocation

  if (userMarker) {
    userMarker.setLngLat([lng, lat])
  } else {
    const el = document.createElement('div')
    el.className = 'user-dot'
    el.setAttribute('aria-hidden', 'true')
    userMarker = new Marker({ element: el }).setLngLat([lng, lat]).addTo(map)
  }

  if (!center) return

  map.flyTo({
    center: [lng, lat],
    zoom: 13.8,
    duration: 1200,
    essential: true,
    padding: mapPadding(),
  })
}

function mapPadding() {
  if (typeof window === 'undefined') return { top: 0, bottom: 0, left: 0, right: 0 }
  if (window.matchMedia('(max-width: 1023px)').matches) {
    // Hueco libre real: buscador arriba + hoja (--sheet-h) y barra abajo.
    return {
      top: 170,
      bottom: Math.round(window.innerHeight * 0.48),
      left: 24,
      right: 24,
    }
  }
  return { top: 40, bottom: 130, left: 0, right: 0 }
}

function fitAll() {  if (!map) return
  const bounds = new LngLatBounds()
  for (const place of props.places) bounds.extend([place.lng, place.lat])
  if (bounds.isEmpty()) return

  // El pin mide 52 px de alto y se ancla por su punta: damos aire arriba.
  const mobile = window.matchMedia('(max-width: 1023px)').matches
  const padding = mobile
    ? mapPadding()
    : { top: 96, bottom: 128, left: 60, right: 60 }

  map.fitBounds(bounds, { padding, maxZoom: 13.2, duration: 0 })
}

function emitReadout() {
  if (!map || frame) return
  frame = window.requestAnimationFrame(() => {
    frame = 0
    if (!map) return
    const center = map.getCenter()
    emit('center-change', { lat: center.lat, lng: center.lng, zoom: map.getZoom() })
  })
}

function reload() {
  window.location.reload()
}

onMounted(() => {
  if (!container.value) return

  try {
    const instance = new MapLibreMap({
      container: container.value,
      style: MAP_STYLE,
      center: SANTA_ROSA,
      zoom: 12.3,
      minZoom: 10,
      maxZoom: 17,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: { compact: true },
    })

    map = instance
    if (import.meta.env.DEV) {
      ;(window as unknown as { __nativeMap?: MapLibreMap }).__nativeMap = instance
    }

    instance.on('load', () => {
      loading.value = false
      styleReady = true
      instance.addControl(new NavigationControl({ showCompass: false }), 'top-right')
      instance.addControl(new ScaleControl({ maxWidth: 82, unit: 'metric' }), 'bottom-left')

      // En móvil la atribución arranca plegada: el botón ⓘ sigue disponible.
      if (window.matchMedia('(max-width: 1023px)').matches) {
        const attrib = container.value?.querySelector('.maplibregl-ctrl-attrib')
        if (attrib instanceof HTMLDetailsElement) {
          attrib.open = false
          attrib.classList.remove('maplibregl-compact-show')
        }
      }

      if (props.selectedId) {
        syncSelected()
        syncUserMarker()
      } else {
        fitAll()
        /* Si el primer fix llegó antes del load y pidió centrar
           (centerUserSignal > 0), se centra aquí una sola vez. */
        syncUserMarker(props.centerUserSignal > 0)
      }
      addProtectedArea()
      addParkEntries()
      syncMarkers(props.places)
      emitReadout()
    })

    instance.on('move', emitReadout)
    instance.on('click', () => emit('deselect'))

    // Las teselas pueden fallar aunque el mapa exista (sin red, proxy o
    // proveedor caído). Tras varios errores avisamos sin tapar la lista.
    instance.on('error', (event) => {
      if (failed.value || tilesFailed.value) return
      const sourceId = 'sourceId' in event ? event.sourceId : undefined
      const message = String(event.error?.message ?? '')
      if (sourceId !== 'basemap' && !/tile|fetch|network/i.test(message)) return
      tileErrors += 1
      if (tileErrors >= 8) tilesFailed.value = true
    })

    instance.on('sourcedata', (event) => {
      if (event.sourceId === 'basemap' && event.isSourceLoaded) {
        tileErrors = 0
        tilesFailed.value = false
      }
    })
  } catch {
    failed.value = true
    loading.value = false
  }

  resizeObserver = new ResizeObserver(() => map?.resize())
  if (container.value) resizeObserver.observe(container.value)
})

watch(
  () => props.places,
  (list) => syncMarkers(list),
)

watch(
  () => props.selectedId,
  () => syncSelected(),
)

watch(
  () => props.hoveredId,
  () => syncHover(),
)

/* Cada tick en vivo solo mueve el punto: nunca secuestra la cámara. */
watch(
  () => props.userLocation,
  () => syncUserMarker(),
)

/* Solo un incremento explícito de la señal centra, una vez. */
watch(
  () => props.centerUserSignal,
  () => syncUserMarker(true),
)

onBeforeUnmount(() => {
  if (frame) window.cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  resizeObserver = null
  markers.clear()
  parkMarkers.length = 0
  endpointMarkers.length = 0
  userMarker = null
  map?.remove()
  map = null
  styleReady = false
})
</script>

<template>
  <div class="map-shell">
    <div ref="container" class="map-shell__canvas"></div>

    <button
      type="button"
      class="map-park"
      :aria-label="`Ver el perímetro de ${LOS_NEVADOS.name}`"
      :title="`${LOS_NEVADOS.name} · perímetro demostrativo`"
      @click="focusPark"
    >
      <ShieldCheck aria-hidden="true" />
      PNN Los Nevados
    </button>

    <p v-if="loading && !failed" class="map-loading" role="status">
      <LoaderCircle aria-hidden="true" />
      Cargando el mapa…
    </p>

    <div v-if="tilesFailed && !failed" class="map-warning" role="status">
      <TriangleAlert aria-hidden="true" />
      <span>Las teselas no cargan. Revisa tu conexión.</span>
      <button type="button" @click="reload">Reintentar</button>
    </div>

    <div v-if="failed" class="map-fallback">
      <CircleAlert aria-hidden="true" />
      <h2>No pudimos cargar el mapa</h2>
      <p>Tu navegador no permite mapas interactivos. Aun así puedes revisar la lista de lugares.</p>
    </div>
  </div>
</template>

<style scoped>
.map-shell {
  position: absolute;
  inset: 0;
}

.map-shell__canvas {
  position: absolute;
  inset: 0;
}

.map-park {
  position: absolute;
  top: 56px;
  left: 16px;
  z-index: 15;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-card);
  box-shadow: 0 12px 26px -22px rgba(35, 35, 35, 0.9);
  backdrop-filter: blur(8px);
  font-family: var(--font-mono);
  font-size: var(--fs-9);
  letter-spacing: 0.04em;
  color: var(--color-ink-soft);
  white-space: nowrap;
}

.map-park svg {
  width: 13px;
  height: 13px;
}

.map-park:hover {
  border-color: var(--color-moss);
  background: var(--color-card);
  color: var(--color-ink);
}

.map-park:focus-visible {
  outline: 2px solid var(--color-moss);
  outline-offset: 2px;
}

.map-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  background: var(--color-paper-2);
  text-align: center;
}

.map-fallback svg {
  width: 26px;
  height: 26px;
  color: var(--color-clay);
}

.map-fallback h2 {
  font-size: var(--fs-18);
}

.map-fallback p {
  max-width: 34ch;
  font-size: var(--fs-13);
  color: var(--color-ink-mute);
}

.map-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-card) 94%, transparent);
  box-shadow: 0 18px 40px -26px rgba(35, 35, 35, 0.8);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.06em;
  color: var(--color-ink-soft);
  transform: translate(-50%, -50%);
  backdrop-filter: blur(8px);
}

.map-loading svg {
  width: 14px;
  height: 14px;
  color: var(--color-moss);
  animation: map-spin 0.9s linear infinite;
}

.map-warning {
  position: absolute;
  top: 12px;
  left: 50%;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 28px);
  padding: 8px 10px 8px 12px;
  border: 1px solid color-mix(in srgb, var(--color-amber) 42%, var(--color-line));
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-card) 96%, transparent);
  box-shadow: 0 18px 40px -26px rgba(35, 35, 35, 0.8);
  font-size: var(--fs-11);
  line-height: 1.3;
  color: var(--color-ink-soft);
  transform: translateX(-50%);
  backdrop-filter: blur(8px);
}

.map-warning svg {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--color-amber-ink);
}

.map-warning button {
  flex: none;
  height: 26px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: var(--color-ink);
  font-size: var(--fs-11);
  font-weight: 700;
  color: var(--color-paper);
}

.map-warning button:hover {
  background: var(--color-moss-dark);
}

@keyframes map-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .map-loading svg {
    animation: none;
  }
}

@media (max-width: 620px) {
  .map-park {
    top: 152px;
    left: 10px;
  }

  .map-warning {
    top: auto;
    bottom: calc(var(--snav-space) + var(--sheet-h) + 12px);
    width: calc(100% - 28px);
    justify-content: center;
    border-radius: 14px;
  }
}
</style>
