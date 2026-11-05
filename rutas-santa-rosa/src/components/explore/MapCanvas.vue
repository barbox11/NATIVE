<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  ScaleControl,
  setWorkerUrl,
  type StyleSpecification,
} from 'maplibre-gl'
import mapLibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { CATEGORY_META } from '@/data/categories'
import { CircleAlert } from '@lucide/vue'
import type { MapReadout, Place } from '@/types'
import type { LatLng } from '@/utils/geo'

/**
 * MapLibre resuelve su worker con `import.meta.url`, una ruta que Vite reescribe
 * al empaquetar y que deja de existir en producción. Le pasamos la URL real del
 * worker compilado por Vite (`?worker&url`).
 */
setWorkerUrl(mapLibreWorkerUrl)

const props = defineProps<{
  places: Place[]
  selectedId: string | null
  hoveredId: string | null
  userLocation: LatLng | null
  indexById: Record<string, number>
}>()

const emit = defineEmits<{
  select: [id: string]
  deselect: []
  'center-change': [payload: MapReadout]
}>()

const SANTA_ROSA: [number, number] = [-75.621, 4.868]

/**
 * Teselas raster de OpenTopoMap (mapa topográfico libre).
 * Solo para desarrollo: en producción se usará un proveedor con contrato
 * (o PMTiles propios) según la política de uso de OSM.
 */
const BASEMAP: StyleSpecification = {
  version: 8,
  sources: {
    basemap: {
      type: 'raster',
      tiles: [
        'https://a.tile.opentopomap.org/{z}/{x}/{y}.png',
        'https://b.tile.opentopomap.org/{z}/{x}/{y}.png',
        'https://c.tile.opentopomap.org/{z}/{x}/{y}.png',
      ],
      tileSize: 256,
      maxzoom: 17,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · SRTM · © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
    },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#f2eee3' } },
    { id: 'basemap', type: 'raster', source: 'basemap', paint: { 'raster-opacity': 0.94 } },
  ],
}

const container = ref<HTMLDivElement | null>(null)
const failed = ref(false)

let map: MapLibreMap | null = null
let userMarker: Marker | null = null
let resizeObserver: ResizeObserver | null = null
let frame = 0

const markers = new Map<string, { marker: Marker; el: HTMLButtonElement }>()

function pinElement(place: Place): HTMLButtonElement {
  const meta = CATEGORY_META[place.category]
  const num = String(props.indexById[place.id] ?? 0).padStart(2, '0')
  const el = document.createElement('button')
  el.type = 'button'
  el.className = 'pin'
  el.style.setProperty('--pin', meta.color)
  el.setAttribute('aria-label', `${num}. ${place.name} · ${meta.short}`)
  el.title = `${num} · ${place.name}`
  el.innerHTML = `
    <span class="pin__inner">
      <span class="pin__halo"></span>
      <span class="pin__stem"></span>
      <span class="pin__badge"><span class="pin__num">${num}</span></span>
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

function syncSelected() {
  for (const [id, entry] of markers) {
    entry.el.classList.toggle('is-selected', id === props.selectedId)
  }

  if (!map || !props.selectedId) return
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

function syncUserMarker() {
  if (!map) return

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
    return {
      top: 150,
      bottom: Math.round(window.innerHeight * 0.42),
      left: 24,
      right: 24,
    }
  }
  return { top: 40, bottom: 130, left: 0, right: 0 }
}

function fitAll() {
  if (!map) return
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

onMounted(() => {
  if (!container.value) return

  try {
    const instance = new MapLibreMap({
      container: container.value,
      style: BASEMAP,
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

    instance.on('load', () => {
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
      } else {
        fitAll()
        syncUserMarker()
      }
      syncMarkers(props.places)
      emitReadout()
    })

    instance.on('move', emitReadout)
    instance.on('click', () => emit('deselect'))
  } catch {
    failed.value = true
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

watch(
  () => props.userLocation,
  () => syncUserMarker(),
)

onBeforeUnmount(() => {
  if (frame) window.cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  resizeObserver = null
  markers.clear()
  userMarker = null
  map?.remove()
  map = null
})
</script>

<template>
  <div class="map-shell">
    <div ref="container" class="map-shell__canvas"></div>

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
  font-size: 19px;
}

.map-fallback p {
  max-width: 34ch;
  font-size: 13px;
  color: var(--color-ink-mute);
}
</style>
