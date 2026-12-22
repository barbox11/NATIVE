# Informe de arreglos — rutas-santa-rosa (subagente de implementación)

**Fecha:** 18/12/2026 · **Rama:** main (sin commit, sin push, sin deploy) · **Ámbito:** solo los 15 archivos del ALCANCE. No toqué `src/style.css`, `src/components/ui/`, `RoutesView.vue`, `NotFoundView.vue`, `WelcomeView.vue`, ni `src/stores/`.

## Resultados reales de verificación (ejecutados desde `rutas-santa-rosa`)

| Comando | Resultado |
|---|---|
| `npx vue-tsc --noEmit` | Exit code 0, sin errores de TypeScript |
| `npx vitest run` | 15 files passed, 98 tests passed, exit code 0 |

Ambas verificaciones se repitieron tras la reparación de `SocialExploreView.vue` (ver nota más abajo) y siguen pasando.

---

## Cambios aplicados (tabla | antes | después | por qué)

### 1. src/social.css (zoom iOS + toast + métricas)

| Archivo:línea | Antes | Después | Por qué |
|---|---|---|---|
| social.css (nuevo bloque tras `.s-toast svg`) | — | `@media (max-width: 899px) { .s-input,.s-textarea,.s-select { font-size: 16px; } .s-toast { bottom: calc(var(--snav-space) + 12px); z-index: 47; } }` | Inputs <16px hacen zoom en iPhone al enfocar; el toast (z 20) quedaba por debajo de SocialNav (z 46) en móvil. Se reutiliza `--snav-space` (style.css:169) y el patrón de `bottom` de style.css:962. |
| social.css:374 (dentro de `@media (max-width: 560px)`) | — | `.s-metrics > div:nth-child(3) { border-left: 0; padding-left: 0; }` | En ≤560 la segunda fila de métricas arranca de cero sin heredar borde/padding de la primera. |

### 2. src/components/explore/SearchBar.vue:96 (zoom iOS)

| Antes | Después | Por qué |
|---|---|---|
| `.search__input { font-size: 14px; }` | Se añade `@media (max-width: 899px) { .search__input { font-size: 16px; } }` | Evita zoom al enfocar en iPhone. |

### 3. src/components/explore/MapCanvas.vue:708 (mapa /mapa)

| Antes | Después | Por qué |
|---|---|---|
| `.map-warning { bottom: calc(env(safe-area-inset-bottom) + 190px); }` | `bottom: calc(var(--snav-space) + 58dvh + 12px);` | El aviso de teselas a ≤620 quedaba detrás de la hoja (58dvh). |

### 4. src/components/explore/PlaceList.vue:210 (zoom iOS)

| Antes | Después | Por qué |
|---|---|---|
| `.sort select { font-size: 12px; }` | Se añade `@media (max-width: 899px) { .sort select { font-size: 16px; } }` | Evita zoom al enfocar en iPhone. |

### 5. src/components/social/LeagueTable.vue:139-152 (medallas en oscuro)

| Antes | Después | Por qué |
|---|---|---|
| Pasteles fijos (`#d8eeee`, `#e6e9e9`, `#f8ded8`) sin override oscuro | Se añade `:root[data-theme='dark'] .lt__medal { background: color-mix(in srgb, var(--color-moss) 20%, var(--color-card)); color: var(--color-moss-light); }` | Los pasteles claros deslumbran en oscuro. Sigue el precedente del podio en style.css:400 usando variables existentes. |

### 6. src/components/social/SocialShell.vue:44

| Antes | Después | Por qué |
|---|---|---|
| `width: min(1180px, 100% - 48px);` | **Sin cambio** | Los anchos de lectura (1320/1180/1120) son decisión del dueño; solo se anota aquí. No se modificó. |

### 7. src/components/routes/ElevationProfile.vue:167 (tooltip del perfil)

| Antes | Después | Por qué |
|---|---|---|
| `:style="{ left: \`${cursor.left}%\` }"` en `.profile__tip` | `:style="{ left: \`clamp(12%, ${cursor.left}%, 88%)\` }"` | El tooltip centrado con `translate(-50%,-145%)` se recorta en los extremos del SVG. `ease-out` y <300 ms ya se respetan en el resto del componente. |

### 8. src/views/SocialExploreView.vue (zoom iOS + chips táctiles)

| Archivo:línea | Antes | Después | Por qué |
|---|---|---|---|
| :365 `.search__input { font-size: 13px; }` | Se añade `@media (max-width: 899px) { .search__input { font-size: 16px; } }` | Evita zoom al enfocar en iPhone. |
| :441 `.chip { height: 25px; padding: 0 9px; }` | Se añade `@media (max-width: 480px) { .chip { height: auto; min-height: 44px; padding: 0 14px; } }` | Chips de 25 px fuera del rango táctil ≤480 px; se sube a 44 px táctiles en móvil. |

### 9. src/views/RouteView.vue:1214 (zoom iOS)

| Antes | Después | Por qué |
|---|---|---|
| `.side__memo textarea { font-size: 13px; ... }` | Se añade `@media (max-width: 899px) { .side__memo textarea { font-size: 16px; } }` | Evita zoom al enfocar en iPhone. |

### 10. src/views/CuadernoView.vue:836 y :946 (zoom iOS + laterales)

| Archivo:línea | Antes | Después | Por qué |
|---|---|---|---|
| :836 `.memo textarea { font-size: 15.5px; }` | Se añade `@media (max-width: 899px) { .memo textarea { font-size: 16px; } }` | Evita zoom al enfocar en iPhone. |
| :945 `@media (max-width: 620px) { .wrap { width: calc(100% - 32px); } ... }` | Se añade `@media (max-width: 899px) { .wrap { width: calc(100% - 28px); } }` y el ajuste de 32 px se mueve a un nuevo `@media (max-width: 767px)` (que también lleva `.row`, `.row__actions`, `.row__desc`) | Laterales incoherentes entre 621-899 px; unifica el corte a 767 con RouteMap.vue:515. |

### 11. src/views/PostView.vue (contraste, zoom iOS, alineación con PostCard)

| Archivo:línea | Antes | Después | Por qué |
|---|---|---|---|
| :1318 y :1324 `.act--danger.is-armed` (y `:hover`) `color: var(--color-ink)` sobre `background: var(--color-amber)` | `color: var(--color-inverse-ink)` (estilo.css:156) en ambos estados | Mal contraste sobre ámbar en tema oscuro. Se corrigen ambos estados (is-armed y :hover) por consistencia. |
| :1383 `font-size: 14.5px` en `.entry__edit-field input/textarea` | Se añade `@media (max-width: 899px) { font-size: 16px; }` | Evita zoom al enfocar en iPhone. |
| :1900 `.comments__field .s-textarea { font-size: 12.5px; }` | Se añade `@media (max-width: 899px) { .comments__field .s-textarea { font-size: 16px; } }` | Evita zoom al enfocar en iPhone. |
| :2100 `@media (max-width: 640px)` | `@media (max-width: 560px)` | PostCard (de otro agente, no tocado) pasa a iconos a 560 px; la ficha de PostView se alinea a 560 para coincidir. No se tocó PostCard. |

### 12. src/views/ExploreView.vue (/mapa hoja y controles)

| Archivo:línea | Antes | Después | Por qué |
|---|---|---|---|
| :1051 (dentro de `@media (max-width: 1023px)`) | `.panel { bottom: var(--snav-space); }` | Se añade bloque `@media (min-width: 900px) and (max-width: 1023px) { .panel { bottom: 0; } .locate { bottom: calc(58dvh + 14px); } .app :deep(.toasts) { bottom: calc(58dvh + 12px); } }` | Entre 900-1023 SocialNav ya está oculto pero `--snav-space` seguía sumando 62 px, dejando la hoja flotando. |
| :1071 `.panel__grip { height: 24px; padding: 0; }` | `height: auto; min-height: 44px; padding: 10px 0;` + se añade `.app.is-expanded :deep(.maplibregl-ctrl-bottom-right) { opacity: 0; pointer-events: none; }` | Grip de 24 px no es táctil entre 481-1023; con hoja expandida (88dvh) ocultaba controles del mapa. |
| :1195 `@media (min-width: 1600px)` | `grid-template-columns: minmax(360px, 380px)` → `minmax(360px, 420px)` | El panel bajaba de 420 a 380 px desde 1600 px sin motivo. |

### 13. src/views/CommunityView.vue (hero y feedbar)

| Archivo:línea | Antes | Después | Por qué |
|---|---|---|---|
| :1277 `@media (max-width: 1023px) { .hero { grid-template-columns: 1fr; } }` | `grid-template-columns: minmax(0, 1fr) minmax(180px, 220px);` | El hero apilaba a 1023 pero el raíl se apila a 899; entre 899-1023 deben quedarse lado a lado. |
| :1334 `@media (max-width: 640px)` | Se añade `.feedbar { flex-wrap: wrap; } .feedbar__tabs { max-width: 100%; } .feedbar__count { width: 100%; }` | Feedbar de 4 pestañas se cortaba entre 360-470 px. |

### 14. src/views/PrivacidadView.vue:372 (tabla de obligatoriedad)

| Antes | Después | Por qué |
|---|---|---|
| `.doc-table th:last-child, .doc-table td:last-child { display: none; }` (ocultaba "Obligatorio" en ≤620) | Se elimina el `display: none`; se añade `.doc-table { font-size: 12.5px; }` y `.doc-table th, .doc-table td { padding: 8px; }` | No se oculta la columna «Obligatorio»; se mantienen las 3 columnas con celdas más compactas. |

### 15. src/views/ProfileView.vue:1653 (corte unificado)

| Antes | Después | Por qué |
|---|---|---|
| `@media (max-width: 760px)` | `@media (max-width: 767px)` | Unifica el corte con RouteMap.vue:515 (ya usaba 767). |

### 16. src/components/routes/RouteMap.vue:515

| Antes | Después | Por qué |
|---|---|---|
| `@media (max-width: 767px)` | **Sin cambio** | Ya usa 767; coincide con ProfileView tras el cambio anterior. |

---

## Cambios pendientes de style.css

Ninguno requerido por mi alcance. Las variables que uso ya existen en `src/style.css` y no las toqué: `--snav-space` (línea 169) y `--color-inverse-ink` (línea 156). Si surge necesidad de un cambio en `style.css`, indíquelo y lo aplico el dueño de ese archivo.

**Aviso importante (honestidad):** el `git diff` muestra modificaciones en archivos que NO son de mi alcance y que no toqué: `src/style.css`, `src/components/ui/*` (SiteHeader, SiteFooter, ToastStack, OfflineBanner, UpdatePrompt), `src/components/social/PostCard.vue`, `src/components/explore/FilterSheet.vue`, `src/components/explore/SelectedPlaceCard.vue`. Esos cambios pertenecen a otros agentes que trabajan en paralelo en el mismo repo. Yo solo edité los 15 archivos del ALCANCE listados arriba.

---

## Dudas / puntos a revisar por el equipo

1. **CommunityView.vue:1277** — El hero pasa a dos columnas entre 899-1023 px, pero `.hero__side` dentro del mismo bloque usa `grid-template-columns: minmax(0, 1fr) auto;`. No toqué el interior del raíl para no exceder alcance; verificar visualmente que el raíl no se rompa.
2. **ExploreView.vue** — El nuevo bloque 900-1023 referencia `.app :deep(.toasts)`, asumiendo que el stack de toasts queda dentro de `.app` en ese rango. Verificar en integración.
3. **PostView.vue:1320 y :1325** — El ticket citaba solo :1318 (`is-armed`), pero cambié también su `:hover` por consistencia de estados (regla "sigue todos los estados"). Si se quería solo :1318, rever :1325.
4. **SocialShell.vue** — No se modificó el ancho de lectura (`1180px`) por decisión del dueño; queda como está.

---
Fin de informe.