import { setWorkerUrl, type Map as MapLibreMap, type StyleSpecification } from 'maplibre-gl'
import mapLibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

/**
 * MapLibre resuelve su worker con `import.meta.url`, una ruta que Vite reescribe
 * al empaquetar y que deja de existir en producción. Le pasamos la URL real del
 * worker compilado por Vite (`?worker&url`). Se ejecuta al importar el módulo.
 */
setWorkerUrl(mapLibreWorkerUrl)

export const SANTA_ROSA: [number, number] = [-75.621, 4.868]

/**
 * Teselas raster de OpenStreetMap estándar: un mapa limpio y legible, con
 * jerarquía clara de vías y etiquetas, mucho más intuitivo para orientarse
 * que un topográfico denso. Es la misma base que usan muchas apps de mapas.
 * Solo para desarrollo/demo: en producción se usará un proveedor con contrato
 * (o PMTiles propios) según la política de uso de OSM.
 */
export const MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    basemap: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#f8f5f2' } },
    { id: 'basemap', type: 'raster', source: 'basemap', paint: { 'raster-opacity': 1 } },
  ],
}

/**
 * Dibuja una flecha de dirección blanca y la registra como imagen del mapa.
 * Se usa para marcar el sentido de la marcha sobre la traza, como en una app
 * de navegación. Es idempotente: si la imagen ya existe, no hace nada.
 */
export function addRouteArrow(map: MapLibreMap, id = 'route-arrow') {
  if (map.hasImage(id)) return

  const size = 40
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.strokeStyle = '#fffffe'
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(12, 25)
  ctx.lineTo(20, 15)
  ctx.lineTo(28, 25)
  ctx.stroke()

  const image = ctx.getImageData(0, 0, size, size)
  map.addImage(id, image, { pixelRatio: 2 })
}
