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
import { Maximize2 } from '@lucide/vue'
import { CATEGORY_META } from '@/data/categories'
import { PLACES } from '@/data/places'
import { protectedAreaById } from '@/data/protected-areas'
import type { TrailRoute } from '@/data/routes'
import { MAP_STYLE, SANTA_ROSA, addRouteArrow, createRouteEndpoint } from '@/lib/maplibre'
import { formatDecimal } from '@/utils/format'

const props = defineProps<{
  route: TrailRoute
  hoveredStop: number | null
}>()

const emit = defineEmits<{
  'select-stop': [index: number]
}>()

const container = ref<HTMLDivElement | null>(null)
const failed = ref(false)

let map: MapLibreMap | null = null
let resizeObserver: ResizeObserver | null = null
const stopMarkers: Array<{ marker: Marker; el: HTMLButtonElement; index: number }> = []
const parkMarkers: Marker[] = []
const endpointMarkers: Marker[] = []

const color = () => CATEGORY_META[props.route.category].color
const area = computed(() => protectedAreaById(props.route.protectedAreaId))

function addProtectedArea() {
  if (!map) return
  const protectedArea = area.value
  if (!protectedArea) return

  const data = {
    type: 'Feature' as const,
    properties: { name: protectedArea.name },
    geometry: {
      type: 'Polygon' as const,
      coordinates: [protectedArea.boundary],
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
    paint: {
      'fill-color': '#078080',
      'fill-opacity': 0.08,
    },
  })

  map.addLayer({
    id: 'protected-area-line',
    type: 'line',
    source: 'protected-area',
    paint: {
      'line-color': '#056464',
      'line-width': 1.8,
      'line-dasharray': [2, 2],
      'line-opacity': 0.72,
    },
  })
}

function addParkEntries() {
  if (!map) return
  const protectedArea = area.value
  if (!protectedArea) return

  for (const marker of parkMarkers) marker.remove()
  parkMarkers.length = 0

  for (const entry of protectedArea.entryPoints) {
    const el = document.createElement('div')
    el.className = `park-entry${entry.authorized ? '' : ' is-closed'}`
    el.setAttribute('role', 'img')
    el.setAttribute(
      'aria-label',
      `${entry.name}: ${entry.authorized ? 'entrada autorizada' : 'entrada no autorizada'}. ${entry.note}`,
    )
    el.title = `${entry.name} · ${entry.authorized ? 'Entrada autorizada' : 'No autorizada'}`
    el.innerHTML = `<span class="park-entry__dot"></span><span class="park-entry__label">${entry.name}</span>`

    const marker = new Marker({ element: el, anchor: 'left' })
      .setLngLat(entry.coordinates)
      .addTo(map as MapLibreMap)

    parkMarkers.push(marker)
  }
}

function placeOf(placeId: string) {
  return PLACES.find((place) => place.id === placeId)
}

function addTrail() {
  if (!map) return

  const data = {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'LineString' as const,
      coordinates: props.route.path,
    },
  }

  const source = map.getSource('trail')
  if (source) {
    ;(source as GeoJSONSource).setData(data)
    map.setPaintProperty('trail-line', 'line-color', color())
  } else {
    map.addSource('trail', { type: 'geojson', data })

    map.addLayer({
      id: 'trail-casing',
      type: 'line',
      source: 'trail',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#f8f5f2',
        'line-width': 11,
        'line-opacity': 0.9,
      },
    })

    map.addLayer({
      id: 'trail-line',
      type: 'line',
      source: 'trail',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': color(),
        'line-width': 5.4,
      },
    })

    map.addLayer({
      id: 'trail-dash',
      type: 'line',
      source: 'trail',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#f8f5f2',
        'line-width': 2.1,
        'line-dasharray': [0.2, 2.4],
        'line-opacity': 0.75,
      },
    })

    /* Íconos y flechas de sentido sobre la traza: se lee el recorrido de
       un vistazo, con extremos marcados por separado (addEndpoints). */
    addRouteArrow(map)
    map.addLayer({
      id: 'trail-arrows',
      type: 'symbol',
      source: 'trail',
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 76,
        'icon-image': 'route-arrow',
        'icon-size': 0.7,
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-rotation-alignment': 'map',
      },
    })
  }
}

function stopElement(index: number, label: string): HTMLButtonElement {
  const el = document.createElement('button')
  el.type = 'button'
  el.className = 'trail-pin'
  el.style.setProperty('--pin', color())
  el.dataset.cat = props.route.category
  el.setAttribute('aria-label', `Parada ${index + 1}: ${label}`)
  el.title = `${index + 1} · ${label}`
  el.innerHTML = `<span class="trail-pin__dot">${String(index + 1).padStart(2, '0')}</span>`
  el.addEventListener('click', (event) => {
    event.stopPropagation()
    emit('select-stop', index)
  })
  return el
}

function addStops() {
  if (!map) return

  for (const entry of stopMarkers) entry.marker.remove()
  stopMarkers.length = 0

  const seen = new Set<string>()

  props.route.stops.forEach((stop, index) => {
    const place = placeOf(stop.placeId)
    if (!place) return

    const key = `${place.lat},${place.lng}`
    if (seen.has(key)) return
    seen.add(key)

    const el = stopElement(index, place.name)
    if (index === props.hoveredStop) el.classList.add('is-active')

    const marker = new Marker({ element: el, anchor: 'center' })
      .setLngLat([place.lng, place.lat])
      .addTo(map as MapLibreMap)

    stopMarkers.push({ marker, el, index })
  })
}

function padding() {
  const mobile = window.matchMedia('(max-width: 767px)').matches
  return mobile
    ? { top: 54, bottom: 66, left: 30, right: 44 }
    : { top: 56, bottom: 64, left: 64, right: 64 }
}

function fit() {
  if (!map) return
  const bounds = new LngLatBounds()
  for (const [lng, lat] of props.route.path) bounds.extend([lng, lat])
  if (bounds.isEmpty()) return
  /* Encuadra la traza, no el perímetro completo del parque: la ruta debe
     ocupar el mapa y leerse de un vistazo. */
  map.fitBounds(bounds, { padding: padding(), maxZoom: 14.8, duration: 700 })
}

function syncStates() {
  for (const entry of stopMarkers) {
    entry.el.classList.toggle('is-active', entry.index === props.hoveredStop)
  }
}

function focusOnStop(index: number) {
  if (!map) return
  const stop = props.route.stops[index]
  if (!stop) return
  const place = placeOf(stop.placeId)
  if (!place) return

  map.flyTo({
    center: [place.lng, place.lat],
    zoom: Math.max(map.getZoom(), 14.2),
    duration: 900,
    essential: true,
    padding: padding(),
  })
}

function render() {
  if (!map) return
  addProtectedArea()
  addTrail()
  addParkEntries()
  addStops()
  addEndpoints()
  fit()
}

/** Extremos de la traza: punto de inicio (teal) y punto final (coral). */
function addEndpoints() {
  if (!map) return

  for (const marker of endpointMarkers) marker.remove()
  endpointMarkers.length = 0

  const path = props.route.path
  if (path.length < 2) return

  endpointMarkers.push(createRouteEndpoint('start', path[0]).addTo(map))
  endpointMarkers.push(createRouteEndpoint('finish', path[path.length - 1]).addTo(map))
}

onMounted(() => {
  if (!container.value) return

  try {
    const instance = new MapLibreMap({
      container: container.value,
      style: MAP_STYLE,
      center: SANTA_ROSA,
      zoom: 12.6,
      minZoom: 9.5,
      maxZoom: 17,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: { compact: true },
    })

    map = instance

    instance.on('load', () => {
      instance.addControl(new NavigationControl({ showCompass: false }), 'top-right')
      instance.addControl(new ScaleControl({ maxWidth: 80, unit: 'metric' }), 'bottom-left')

      if (window.matchMedia('(max-width: 1023px)').matches) {
        const attrib = container.value?.querySelector('.maplibregl-ctrl-attrib')
        if (attrib instanceof HTMLDetailsElement) {
          attrib.open = false
          attrib.classList.remove('maplibregl-compact-show')
        }
      }

      render()
    })
  } catch {
    failed.value = true
  }

  resizeObserver = new ResizeObserver(() => map?.resize())
  if (container.value) resizeObserver.observe(container.value)
})

watch(
  () => props.route.slug,
  () => render(),
)

watch(
  () => props.hoveredStop,
  () => syncStates(),
)

defineExpose({ focus: focusOnStop, fit })

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  stopMarkers.length = 0
  parkMarkers.length = 0
  endpointMarkers.length = 0
  map?.remove()
  map = null
})
</script>

<template>
  <div class="route-map">
    <div ref="container" class="route-map__canvas"></div>

    <div class="route-map__legend" aria-hidden="true">
      <span class="route-map__swatch" :style="{ background: color() }" />
      <span class="route-map__legend-text">Traza verificada</span>
      <span class="route-map__legend-km">{{ formatDecimal(route.distanceKm) }} km</span>
    </div>

    <div v-if="area" class="route-map__park" aria-hidden="true">
      <span class="route-map__park-line" />
      {{ area.name.replace('Parque Nacional Natural ', 'PNN ') }} · perímetro demostrativo
    </div>

    <button type="button" class="route-map__fit" aria-label="Ajustar la ruta" @click="fit">
      <Maximize2 aria-hidden="true" />
    </button>

    <div v-if="failed" class="route-map__fallback">
      <h2>No pudimos cargar el mapa</h2>
      <p>Revisa la conexión: la traza y el perfil de elevación siguen disponibles abajo.</p>
    </div>
  </div>
</template>

<style scoped>
.route-map {
  position: absolute;
  inset: 0;
}

.route-map__canvas {
  position: absolute;
  inset: 0;
}

.route-map__legend {
  position: absolute;
  top: 14px;
  left: 14px;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-card) 88%, transparent);
  backdrop-filter: blur(8px);
  box-shadow: 0 12px 26px -22px rgba(35, 35, 35, 0.9);
  font-family: var(--font-mono);
  font-size: var(--fs-9);
  color: var(--color-ink-soft);
  pointer-events: none;
}

.route-map__swatch {
  width: 16px;
  height: 3px;
  border-radius: 999px;
}

.route-map__legend-text {
  letter-spacing: 0.05em;
}

.route-map__legend-km {
  padding-left: 7px;
  border-left: 1px solid var(--color-line);
  font-weight: 600;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.route-map__park {
  position: absolute;
  top: 46px;
  left: 14px;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  border: 1px dashed color-mix(in srgb, var(--color-moss) 45%, var(--color-line));
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-moss-soft) 80%, transparent);
  backdrop-filter: blur(8px);
  font-family: var(--font-mono);
  font-size: var(--fs-9);
  letter-spacing: 0.03em;
  color: var(--color-moss-dark);
  pointer-events: none;
}

.route-map__park-line {
  width: 16px;
  height: 0;
  border-top: 2px dashed var(--color-moss);
}

.route-map__fit {
  position: absolute;
  right: 14px;
  bottom: 36px;
  z-index: 10;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 1px solid var(--color-line);
  border-radius: 11px;
  background: color-mix(in srgb, var(--color-card) 92%, transparent);
  backdrop-filter: blur(8px);
  color: var(--color-ink-soft);
  box-shadow: 0 10px 22px -18px rgba(35, 35, 35, 0.9);
  transition:
    background 0.16s ease,
    color 0.16s ease;
}

.route-map__fit:hover {
  background: var(--color-card);
  color: var(--color-ink);
}

.route-map__fit svg {
  width: 16px;
  height: 16px;
}

.route-map__fallback {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 24px;
  background: var(--color-paper-2);
  text-align: center;
}

.route-map__fallback h2 {
  font-size: var(--fs-18);
}

.route-map__fallback p {
  max-width: 36ch;
  font-size: var(--fs-13);
  color: var(--color-ink-mute);
}

@media (max-width: 767px) {
  .route-map__legend {
    top: 10px;
    left: 10px;
    font-size: var(--fs-9);
  }

  .route-map__park {
    top: 42px;
    left: 10px;
    max-width: calc(100% - 70px);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .route-map__fit {
    right: 10px;
    bottom: 30px;
    width: 34px;
    height: 34px;
  }
}
</style>
