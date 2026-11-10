# NATIVE

Guía de campo digital de Santa Rosa de Cabal: senderos, ríos, ciclorrutas y
zonas de acampada, con ficha de elevación y mapa interactivo.

## Stack

- Vue 3 + TypeScript + Vite
- Pinia (estado de exploración)
- Vue Router
- MapLibre GL + tiles de OpenTopoMap
- Tailwind CSS v4 (tokens propios en `src/style.css`)

## Scripts

```bash
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # vue-tsc + build de producción
npm run preview
```

## Estructura

```
src/
  components/
    explore/   mapa, búsqueda, filtros y tarjetas de lugares
    routes/    portada, arte generado, perfil y ficha de ruta
    ui/        cabecera, marca, pie, toasts
  composables/ geolocalización, scroll y notificaciones
  data/        rutas, lugares y metadatos de categoría
  directives/  v-reveal (revelado al hacer scroll)
  lib/         configuración compartida de MapLibre
  stores/      estado de exploración
  views/       Rutas, ficha de ruta y mapa
```

## Identidad

- Papel casi blanco `#fffefe`, tarjeta cálida `#f8f5f2`, tinta `#232323`,
  turquesa `#078080` y coral `#f45d48`.
- Las variantes `ink` y `light` de cada categoría existen para garantizar
  contraste en texto sobre papel y sobre las secciones nocturnas.
- El arte de las rutas y el paisaje del hero son SVG generados: no dependen de
  imágenes externas.

## Pendiente antes de publicar

- PWA: manifest, service worker, íconos e instalación.
- Persistencia de guardados y página de cuaderno.
- Proveedor de tiles para producción (OpenTopoMap es solo para desarrollo).
- Metadatos por ruta, sitemap y prerender.
- Lazy-load del mapa y división del bundle.
- Tests y lint.
