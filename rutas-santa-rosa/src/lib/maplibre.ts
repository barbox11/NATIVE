import { setWorkerUrl, type StyleSpecification } from 'maplibre-gl'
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
 * Teselas raster de OpenTopoMap (mapa topográfico libre).
 * Solo para desarrollo: en producción se usará un proveedor con contrato
 * (o PMTiles propios) según la política de uso de OSM.
 */
export const MAP_STYLE: StyleSpecification = {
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
