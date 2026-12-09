# Informe de color — NATIVE (`rutas-santa-rosa`)

**Fecha:** 9 de diciembre de 2026  
**Alcance:** paleta claro/oscuro, inventario, contraste WCAG 2.2 AA, coherencia de marca, comparativa externa y propuesta mínima.  
**Rutas medidas:** `/`, `/comunidad`, `/mapa`, `/rutas/aguas-termales-y-cascadas`, `/publicar`, `/bienvenida`, en `data-theme="light"` y `data-theme="dark"`. Comprobaciones adicionales en `/comunidad/p01`, `/rangos`, `/moderacion`.  
**No se editó ningún archivo de `src/`.** No se hizo commit.  
**Snapshot vivo:** otro agente estaba modificando `src/`, incluido `src/style.css`; las medidas son de la fotografía actual de trabajo, no de una versión congelada. Los hallazgos marcados «en marcha» no se repiten como novedad.

---

## 0. Método, evidencia y límites

### 0.1 Qué se midió

1. **Inventario estático** de todas las variables `--color-*` definidas en `src/style.css`: bloque `@theme` claro (`src/style.css:10-93`) y overrides `:root[data-theme='dark']` (`src/style.css:100-155`). También se escanearon hex, `rgb[a]`, `color-mix`, `oklab`, `oklch`, `hsl`, custom properties dinámicas y hex sueltos en `src/**/*.{vue,css,ts}`. El escaneo revisó 413 literales hexadecimales (145 únicos) en la foto actual, excluyendo `node_modules`, `dist`, comentarios falsos positivos y patrones internos de SVG cuando no son color renderizado.
2. **Contraste WCAG 2.2 numérico** con un script Node propio. Fórmula WCAG: `L = 0.2126·R + 0.7152·G + 0.0722·B`, canales sRGB linealizados; `ratio = (L1 + 0.05) / (L2 + 0.05)`, `L1 = max`, `L2 = min`. Umbrales: **4.5:1 texto normal**, **3.0:1 texto grande** (≥24 px, o ≥18.66 px con peso ≥700) y gráficos, **3.0:1** contraste no textual cuando aplica; **AAA** se informa como referencia (7:1 normal, 4.5:1 grande). `AA/AAA` en tablas se refiere normalmente a AA/AAA de texto normal; la columna `AA-3`/gráfico se indica aparte. Los pares se evaluaron sobre los hex/`color-mix` resueltos por Chrome; los fondos con imagen/foto, `::before`, sibling scrims, degradados y `opacity` se contrastaron por píxel o se marcan como no concluyente.
3. **Rendered pixels.** Chrome `158.0.8127.108`, viewport `1440×900`, puppeteer-core + sharp. Páginas navegadas en claro/oscuro. Se capturaron screenshots. Se analizaron píxeles de elementos (`rendered-pixels-accurate`, `rendered-pixels`, `renderedPixels`, `chip-count`, `ph-pixels`, `comments-danger`, `disabled-pixels`, `dimmed-pins`, `known-list-check`, `more-pages`, etc. en `C:\Users\57320\AppData\Local\Temp\opencode\qa-native\color-scan\`). Los checks por píxel determinan colores dominantes, píxeles casi-coincidentes con la tinta, contraste renderizado vs fondo y hover. **No hay inspección visual de imágenes** en este entorno; las screenshots quedan como artefacto temporal, pero no se usan como evidencia visual de píxel a píxel salvo los análisis numéricos con sharp. Algunos checks tightly-cropped de SVG no son concluyentes y se marcan así.
4. **Computed-style scan.** Se recorrieron todos los elementos visibles con texto, enlaces, botones, chips, badges, placeholders, disabled, SVG, focus. **Caveat importante:** el escaneo computado no puede ver por sí solo `::placeholder` en `oklab`, pseudo-elementos `::before/::after`, `<sibling>` scrims, `filter`, `backdrop-filter`, mapas/fotos ni `opacity` acumulada; varios fallos iniciales fueron **falsos positivos** y se descartaron tras checks renderizados/source. Condicionalmente, el placeholder de Tailwind usa `color-mix(currentcolor, transparent)` + `opacity:1`; Chrome expone `::placeholder`.color como `oklab(... / 0.5)`, por lo que se midió con píxeles además de computed style.
5. **Focus.** Navegación real con teclado (`Tab`) en `/`, `/comunidad`, `/mapa`, `/publicar`, además checks `:focus-visible`. Reglas `:focus-visible`, `:focus-within`, `:focus`, `outline`, `box-shadow`, `border-color`, `outline-offset`. No se probó lector de pantalla, Windows High Contrast / `forced-colors`, `prefers-contrast`, `prefers-reduced-motion`, ni OS zoom.
6. **Estados.** Botones, chips, categoría, badges, enlaces, foco, placeholders, disabled, hover (`.btn--light`, etc.), pines `.pin`, `.trail-pin`, `.route-endpoint`, `.park-entry`, atribución MapLibre; por categoría `sendero`, `rio`, `ciclismo`, `acampada`. `.pin.is-dimmed` se localizó y se intentó medir en condición activa; el screenshot de `.pin__badge` hijo dentro de transformación no fue concluyente, por lo que su impacto condicional se informa como no medido, no como fallo AA confirmado.
7. **Comparativa externa.** Se consultó la skill `ui-ux-pro-max` (`color`, `product`, `style`, `--design-system`) con `outdoor`, `hiking`, `trails`, `nature`, `community`, `social`, `mountain`, `camping`, `adventure`. Se consultó web oficial + referencias verificadas de **Strava**, **AllTrails**, **Komoot**; PDFs oficiales de Strava, AllTrails y Komoot fueron descargados y su texto extraído. Se separan colores oficiales de inferencias de terceros. No se presentan paletas externas como recomendación de cambio si contradicen las restricciones de NATIVE.

### 0.2 Restricciones aplicadas

**Ocho valores obligatorios no se tocan sin aprobación del dueño:**

| Requisito | Valor | Token actual | Dónde vive |
|---|---:|---|---|
| Background | `#f8f5f2` | `--color-paper` claro | `src/style.css:18` |
| Headline | `#232323` | `--color-ink` claro / `--color-inverse-ink` / `--color-night-2` claro | `src/style.css:22`, `src/style.css:69`, `src/style.css:79` |
| Paragraph | `#222525` | `--color-ink-soft` claro | `src/style.css:23` |
| Button | `#078080` | `--color-moss`, `--color-moss-dark`, `--color-moss-ink`, `--color-moss-hover` base claro, `CATEGORY_META.sendero.color`, etc. derivados no idénticos no cuentan como cambio del valor obligatorio | `src/style.css:29`, `src/data/categories.ts:25-40` |
| Button text | `#fffffe` | `--color-on-moss`, `--color-card` claro, `--color-inverse-surface` | `src/style.css:21`, `src/style.css:38`, `src/style.css:78` |
| Main | `#fffffe` | `--color-card` claro / `--color-on-moss` / `--color-inverse-surface` | `src/style.css:21`, `src/style.css:38`, `src/style.css:78` |
| Highlight | `#078080` | `--color-moss`, `--color-moss-dark`, `--color-moss-ink` claro, `--color-moss-hover` valor claro/heredado, `CATEGORY_META.sendero` | `src/style.css:29-39`, `src/data/categories.ts:25-40` |
| Secondary | `#f45d48` | `--color-amber`, `--color-reward`, `CATEGORY_META.ciclismo.color`, `CATEGORY_META.ciclismo` accent, pines coral, `RANKS` rango `#f45d48` derivado pero no token obligatorio | `src/style.css:43`, `src/style.css:61`, `src/data/categories.ts:53-70`, `src/data/ranks.ts:137-143` |

**Ninguna propuesta de este informe altera esos ocho valores.** Las propuestas sólo mueven usos a tokens derivados existentes o corrigen tokens derivados/categorías no obligatorios. Cualquier cambio de `--color-paper`, `--color-ink`, `--color-ink-soft`, `--color-moss`, `--color-on-moss`, `--color-card`, `--color-amber`, `--color-reward`, `--color-card` claro `#fffffe`, `#f8f5f2`, `#232323`, `#222525`, `#078080`, `#fffffe`, `#f45d48` marcaría **«requiere aprobación del dueño»**.

**Lista concreta ya en marcha (no se atribuye como hallazgo nuevo):** chips `.post__cat`, `.report__*`, `.wz-banner`, `.np-item`, `.wz-steps`, `.route-endpoint`, `.rhead__sep`, pines `.pin` / `.trail-pin`, `.pin__badge`, `.pin__num`, `.trail-pin__dot`, `.park-*`, `.route-endpoint`, atribución MapLibre `.maplibregl-ctrl-attrib`, `.maplibregl-ctrl-attrib-inner`, `.maplibregl-ctrl-attrib a`. Se verificó su estado en el snapshot cuando fue posible, pero no se duplican en «hallazgos fuera de lista». Hallazgos `rendered scan` de este informe se eligen entre lo que **no** aparece en esa lista.

---

## 1. Inventario

### 1.1 Variables de color `@theme` (claro) y overrides oscuros

Ruta común: `src/style.css`. `«sin cambio»` significa que no hay override `data-theme="dark"`; hereda el valor claro. `rgba(...)` no es hex; se incluye literal y clasificación. Valores `rgba(255,254,254,...)`, `rgba(34,37,37,...)`, etc. no son paletas independientes de tema si no aparecen en overrides.

#### 1.1.1 Fondos / superficies

| Variable | Claro | Oscuro | Línea claro / oscuro |
|---|---|---|---|
| `--color-paper` | `#f8f5f2` | `#121212` | `src/style.css:18` / `src/style.css:103` |
| `--color-paper-2` | `#f1ece7` | `#191919` | `src/style.css:19` / `src/style.css:104` |
| `--color-paper-3` | `#e7e0da` | `#212121` | `src/style.css:20` / `src/style.css:105` |
| `--color-card` | `#fffffe` | `#1b1b1b` | `src/style.css:21` / `src/style.css:106` |
| `--color-mist` | `#f5f7f7` | `#1c2323` | `src/style.css:65` / `src/style.css:141` |
| `--color-night` | `#1b1b1b` | `#0c0c0c` | `src/style.css:68` / `src/style.css:143` |
| `--color-night-2` | `#232323` | `#131313` | `src/style.css:69` / `src/style.css:144` |
| `--color-night-3` | `#2c2c2c` | `#1b1b1b` | `src/style.css:70` / `src/style.css:145` |
| `--color-inverse-surface` | `#fffffe` | sin cambio | `src/style.css:78` |
| `--color-amber-soft` | `#fde3df` | `#3a211d` | `src/style.css:44` / `src/style.css:122` |
| `--color-reward-soft` | `#fde3df` | `#3a211d` | `src/style.css:62` / `src/style.css:138` |
| `--color-clay-soft` | `#f8ded8` | `#35201b` | `src/style.css:48` / `src/style.css:126` |
| `--color-earth-soft` | `#ece4de` | `#2a2420` | `src/style.css:54` / `src/style.css:130` |
| `--color-alert-soft` | `#fbe1dd` | `#3a1d19` | `src/style.css:58` / `src/style.css:134` |
| `--color-moss-soft` | `#d8eeee` | `#113b3b` | `src/style.css:33` / `src/style.css:116` |
| `--color-river-soft` | `#dcebee` | `#15323a` | `src/style.css:41` / `src/style.css:119` |

#### 1.1.2 Texto

| Variable | Claro | Oscuro | Línea claro / oscuro |
|---|---|---|---|
| `--color-ink` | `#232323` | `#f6f4f1` | `src/style.css:22` / `src/style.css:107` |
| `--color-ink-soft` | `#222525` | `#cfcdc8` | `src/style.css:23` / `src/style.css:108` |
| `--color-ink-mute` | `#666a6a` | `#9b9b97` | `src/style.css:25` / `src/style.css:109` |
| `--color-on-moss` | `#fffffe` | sin cambio | `src/style.css:38` |
| `--color-moss-ink` | `#056464` | `#6fd4d1` | `src/style.css:32` / `src/style.css:115` |
| `--color-moss-dark` | `#056464` | `#6fd4d1` | `src/style.css:30` / `src/style.css:114` |
| `--color-river-ink` | `#24596a` | `#8fd0de` | `src/style.css:42` / `src/style.css:120` |
| `--color-amber-ink` | `#b93b2c` | `#ff9d8c` | `src/style.css:45` / `src/style.css:123` |
| `--color-clay-ink` | `#9c3423` | `#ffa590` | `src/style.css:49` / `src/style.css:127` |
| `--color-earth-ink` | `#4c3c30` | `#d8c3b2` | `src/style.css:55` / `src/style.css:131` |
| `--color-alert-ink` | `#a02216` | `#ffa294` | `src/style.css:59` / `src/style.css:135` |
| `--color-reward-ink` | `#b93b2c` | `#ff9d8c` | `src/style.css:63` / `src/style.css:139` |
| `--color-on-dark` | `#fffefe` | sin cambio | `src/style.css:77` |
| `--color-inverse-ink` | `#232323` | sin cambio | `src/style.css:79` |
| `--color-overlay-ink` | `#232323` | `#fffefe` | `src/style.css:83` / `src/style.css:150` |
| `--color-night-soft` | `rgba(255,254,254,0.72)` | `rgba(255,254,254,0.72)` sin cambio | `src/style.css:72` / `src/style.css:148` |
| `--color-night-mute` | `rgba(255,254,254,0.62)` | `rgba(255,254,254,0.62)` sin cambio | `src/style.css:73` / `src/style.css:149` |
| `--color-overlay-soft` | `rgba(34,37,37,0.72)` | `rgba(255,254,254,0.72)` | `src/style.css:84` / `src/style.css:151` |
| `--color-overlay-mute` | `rgba(34,37,37,0.56)` | `rgba(255,254,254,0.62)` | `src/style.css:85` / `src/style.css:152` |

#### 1.1.3 Acentos

| Variable | Claro | Oscuro | Línea claro / oscuro |
|---|---|---|---|
| `--color-moss` | `#078080` | `#078080` sin cambio | `src/style.css:29` / `src/style.css:113` |
| `--color-moss-hover` | `#067a7a` | sin cambio | `src/style.css:39` |
| `--color-moss-light` | `#7cc4c2` | `#9fe4e1` | `src/style.css:34` / `src/style.css:117` |
| `--color-river` | `#2f6f7f` | `#2f6f7f` sin cambio | `src/style.css:40` / `src/style.css:118` |
| `--color-amber` | `#f45d48` | `#f45d48` sin cambio | `src/style.css:43` / `src/style.css:121` |
| `--color-amber-light` | `#f7a89b` | `#ffb3a8` | `src/style.css:46` / `src/style.css:124` |
| `--color-clay` | `#c2492f` | `#c2492f` sin cambio | `src/style.css:47` / `src/style.css:125` |
| `--color-earth` | `#6b5547` | `#9c8676` | `src/style.css:53` / `src/style.css:129` |
| `--color-earth-light` | `#b9a595` | `#cbb5a4` | `src/style.css:56` / `src/style.css:132` |
| `--color-alert` | `#d13a2c` | `#d13a2c` sin cambio | `src/style.css:57` / `src/style.css:133` |
| `--color-alert-light` | `#ee9c92` | `#ffb0a5` | `src/style.css:60` / `src/style.css:136` |
| `--color-reward` | `#f45d48` | `#f45d48` sin cambio | `src/style.css:61` / `src/style.css:137` |
| `--color-reward-light` | `#f7a89b` | `#ffb3a8` | `src/style.css:64` / `src/style.css:140` |

#### 1.1.4 Líneas, overlays, estados y tokens fijos

| Variable | Claro | Oscuro | Clasificación |
|---|---|---|---|
| `--color-line` | `#e2dbd5` | `#2c2c2c` | línea sutil; `src/style.css:26` / `src/style.css:110` |
| `--color-line-strong` | `#cec6bf` | `#3d3d3d` | línea fuerte; `src/style.css:27` / `src/style.css:111` |
| `--color-night-line` | `rgba(255,254,254,0.15)` | `rgba(255,254,254,0.14)` | línea nocturna; `src/style.css:71` / `src/style.css:146` |
| `--color-overlay-line` | `rgba(35,35,35,0.2)` | `rgba(255,254,254,0.22)` | línea overlay; `src/style.css:86` / `src/style.css:153` |
| `--color-overlay-wash` | `rgba(255,254,254,0.5)` | `rgba(255,254,254,0.1)` | wash hover; `src/style.css:87` / `src/style.css:154` |
| `--color-alert` | `#d13a2c` | `#d13a2c` | estado peligro, no texto pequeño sin `*-ink`; `src/style.css:57` / `src/style.css:133` |
| `--color-alert-soft` / `--color-alert-ink` | `#fbe1dd` / `#a02216` | `#3a1d19` / `#ffa294` | estado peligro; `src/style.css:58-59` / `src/style.css:134-135` |
| `--color-reward` / `--color-reward-soft` / `--color-reward-ink` | `#f45d48` / `#fde3df` / `#b93b2c` | `#f45d48` / `#3a211d` / `#ff9d8c` | premio; `src/style.css:61-63` / `src/style.css:137-139` |
| `--color-amber` / `--color-amber-soft` / `--color-amber-ink` | `#f45d48` / `#fde3df` / `#b93b2c` | `#f45d48` / `#3a211d` / `#ff9d8c` | coral semántico legacy `amber`; `src/style.css:43-45` / `src/style.css:121-123` |
| `--color-clay` / `--color-clay-soft` / `--color-clay-ink` | `#c2492f` / `#f8ded8` / `#9c3423` | `#c2492f` / `#35201b` / `#ffa590` | coral terracota; `src/style.css:47-49` / `src/style.css:125-127` |
| `--color-earth` / `--color-earth-soft` / `--color-earth-ink` | `#6b5547` / `#ece4de` / `#4c3c30` | `#9c8676` / `#2a2420` / `#d8c3b2` | acampada/tierra; `src/style.css:53-55` / `src/style.css:129-131` |
| `--snav-space` | no es color | no es color | `calc(62px + env(...))`; `src/style.css:92`, excluido de inventario color |

### 1.2 Variables inyectadas por componentes (no siempre `@theme`)

| Variable | Fuente | Claro / oscuro | Uso |
|---|---|---|---|
| `--pin` | `MapCanvas.pinElement`, `RouteMap` | `CATEGORY_META[cat].color`; en `RouteMap`, `CATEGORY_META[route.category].color` | fondo de `.pin__badge`, `.pin__stem`, `.pin__halo`, `.trail-pin__dot`, `.route-endpoint`; `src/components/explore/MapCanvas.vue:55-72`, `src/components/routes/RouteMap.vue:37`, `src/components/routes/RouteMap.vue:194-195`, `src/style.css:495`, `src/style.css:508`, `src/style.css:523`, `src/style.css:1166` |
| `--cat`, `--cat-ink` | `PlaceCard`, `RouteCard`, `RoutesView`, `PostCard`, `CommunityView`, `MapCanvas`, `RouteView`, `CATEGORY_META` | claro `CATEGORY_META.color/ink`; oscuro `.card/.spot/.rcard --cat-ink: color-mix(in srgb, var(--cat) 58%, var(--color-ink)) !important`; `.chip` análogo | categoría en tarjetas/chips; `src/components/explore/PlaceCard.vue:21`, `src/components/routes/RouteCard.vue`, `src/views/RoutesView.vue`, `src/style.css:288-301` |
| `--chip`, `--chip-ink` | `CategoryFilters`, `RoutesView` | claro `CATEGORY_META.color/ink`; `.chip-ink` oscuro `color-mix(in srgb, var(--chip) 58%, var(--color-ink)) !important` | chips; `src/components/explore/CategoryFilters.vue:59`, `src/components/explore/CategoryFilters.vue:74`, `src/style.css:294-301` |
| `--rep` | `ComposeView`, `PostCard`, `PostView`, `REPORT_STATUSES[].color` | peligro `#d13a2c`, precaución `#b8462f`, info `#078080`, acentos soft/ink asociados | panel reporte; `src/data/reports.ts`, `src/views/ComposeView.vue`, `src/components/social/PostCard.vue`, `src/views/PostView.vue` |
| `--rank`, `--rank-ink`, `--rank-soft`, `--rank-light` | `RankBadge`, `RANKS` | por rango, ver §1.4 | insignias; `src/components/social/RankBadge.vue`, `src/data/ranks.ts`; oscuro `src/style.css:273-296` |
| `--pc`, `--art`, `--star-size`, `--endpoint`, `--hero-*`, `--rp-*`, `--rank-*`, `--pin-k`, `--snav-space` | componentes | derivados | no son variables `@theme`; no se reclasifican como paleta base, pero son color si reciben hex/rgb/var. `--pin-k`, `--snav-space`, `--star-size`, `--pin-k` no son color. |

### 1.3 Categorías (`src/data/categories.ts`)

Tipo `CategoryId = sendero | rio | ciclismo | acampada`. Patrón no-color adicional `solid | wave | dash | dot` evita depender sólo del color. No es «cambio de acento»; es escala de categoría.

| Categoría | `color` | `ink` | `light` | `soft` | `scene` extra hex | Líneas |
|---|---:|---:|---:|---:|---|---|
| `sendero` / Sendero | `#078080` | `#078080` | `#7cc4c2` | `#d8eeee` | `#2fb3ae`, `#078080`, `#045a5a` | `src/data/categories.ts:25-42` |
| `rio` / Río | `#2f6f7f` | `#24596a` | `#8ecdd8` | `#dcebee` | `#6fb0bf`, `#2f6f7f`, `#1d4a57` | `src/data/categories.ts:44-61` |
| `ciclismo` / Ciclismo / Ciclorruta | `#f45d48` | `#b8462f` | `#f7a89b` | `#fde3df` | `#f79a8c`, `#f45d48`, `#a32d1c` | `src/data/categories.ts:53-76` |
| `acampada` / Acampada | `#6b5547` | `#4c3c30` | `#b9a595` | `#ece4de` | `#a08a78`, `#6b5547`, `#3f3228` | `src/data/categories.ts:66-80` |

### 1.4 Rangos (`src/data/ranks.ts`)

Cada `RANKS[i]` define `color`, `ink`, `soft`, `light`. Son paletas internas de estado/categoría, no los tokens base. No se propone recolorear rangos sin revisar `RankBadge`, `RankProgress`, `LeagueView`, `RankUpModal`, `RanksView`, `docs/DISENO` y rendered contrast por rango.

| Rango | `color` | `ink` | `soft` | `light` | Línea |
|---|---:|---:|---:|---:|---|
| Semilla | `#8a7a68` | `#5f5648` | `#efe9e2` | `#cbbfae` | `src/data/ranks.ts:52-64` |
| Caminante | `#6d7171` | `#4c5151` | `#e6e9e9` | `#b8c2c2` | `src/data/ranks.ts:76-83` |
| Explorador | `#078080` | `#056464` | `#d8eeee` | `#7cc4c2` | `src/data/ranks.ts:95-101` |
| Rastreador | `#2f6f7f` | `#24596a` | `#dcebee` | `#8ecdd8` | `src/data/ranks.ts:114-120` |
| Guía | `#f45d48` | `#b93b2c` | `#fde3df` | `#f7a89b` | `src/data/ranks.ts:137-143` |
| Guardián del Bosque | `#14514f` | `#0f3d3b` | `#d6e9e7` | `#85bdb8` | `src/data/ranks.ts:159-165` |
| Baquiano | `#b8462f` | `#8f2f1e` | `#f7ddd6` | `#e2a090` | `src/data/ranks.ts:178-184` |
| Leyenda de Santa Rosa | `#232323` | `#141414` | `#e8e6e4` | `#cfcbc7` | `src/data/ranks.ts:195-203` |

### 1.5 Otros colores fuera de `@theme`

| Área | Colores / valores | Clasificación |
|---|---|---|
| `src/components/social/UserAvatar.vue` | `avatarColor` por usuario; `color-mix(in srgb, avatarColor 62%, #1b1b1b)`; `#ffffff` shadow; `#fffefe` ring; `#1b1b1b`; `rgba(255,255,255,.24)` | avatar generado; requiere check per usuario. Datos reales `avatarColor` en `src/data/social.ts`, p. ej. `#078080`, `#3d5c66`, `#f45d48`, `#056464`, `#2f6f7f`, `#6b5547`, `#2f444d`, `#b93b2c`, `#6d7171`, `#f45d48`, etc. |
| `src/data/reports.ts` | `color`,`ink`,`soft`: `#d13a2c`/`#a02216`/`#fbe1dd`, `#b8462f`/`#8f2f1e`/`#fde3df`, `#078080`/`#056464`/`#d8eeee` | estados de reporte. `REPORT_STATUSES` `src/data/reports.ts:15-77`. |
| `src/components/routes/RouteArt.vue` | `#fffefe`, `#f8f5f2`, `#ffb3a8`, `#f7a89b`, `#f45d48`, `#1b1b1b`, `#232323`, `#f8f5f2`, `#f45d48`, etc. | ilustración paleta fija. `.art__labels fill=#232323 fill-opacity=.45`. |
| `src/components/social/PostArt.vue` | paletas `sendero`, `rio`, `ciclismo`, `acampada`; `#1b1b1b`, `#efeae5`; `#f8f5f2`, `#fffefe`, `#ffc9c0`, `#ffc9b8`, etc. | ilustración paleta fija; foto si `src`. |
| `src/components/routes/HeroLandscape.vue` | `--hero-*` claro + oscuro; `#f8f5f2`, `#f45d48`, `#078080`, `#b93b2c`, `#f7a89b`, `#7cc4c2`, `#fffefe`, `#1b1b1b`, `#232323`, etc. | portada nocturna/diurna; `src/components/routes/HeroLandscape.vue`, overrides `src/style.css:347-392`. |
| `src/components/ui/BrandLockup.vue` | `#2a2a2a`, `#f8f5f2`, `#1b1b1b`, `#fffefe`, etc. | logo/lámina fija según `docs/DISENO.md`. |
| `SiteFooter` | gradient `#262626`, `#1b1b1b`, `#141414`; `#7cc4c2`; `#f7a89b`; `rgba(255,254,254,.78/.62/.16/.14/.18)`; `rgba(244,93,72,.7)`; `#ffffff` no, `#fff` no en este componente salvo no listado | pie oscuro permanente; `src/components/ui/SiteFooter.vue:65-150`. |
| `SiteHeader` | `#fff` badge; `#f8f5f2` no en style base pero `.btn--light:hover`; `#2a2a2a`; `rgba(...)` overlays; `#7cc4c2` no, `#f7a89b` no en SiteHeader | header; `src/components/ui/SiteHeader.vue`. |
| `ExploreView`, `FilterSheet`, `SelectedPlaceCard`, `PlaceList`, `PlaceCard`, `CategoryFilters` | `#000` máscaras; `#fff`; `#ffffff`; `#141414`; `#171717`; `rgba(12,24,16,.28/.5)`; `rgba(...)`; `#f8ded8`, `#9c3423` en `LeagueTable`, etc. | muchos son `background-image`, scrims, hovers, sombras o paleta interna; no implica contraste fallido sin check renderizado. |
| `LeagueView`, `RankProgress`, `RankBadge`, `Podium` | `#333636`, `#262929`, `#d3d6d6`, `#e6e9e9`, `#cfd4d4`, `#4c5151`, `#fde3df`, `#f3c4b9`, `#b93b2c`, `#7cc4c2`, `#f7a89b`, `#fffefe`, `rgba(255,254,254,.14)` | podio/rango; `#333636`, `#262929`, `#d3d6d6` sólo podio oscuro; `#7cc4c2`,`#f7a89b` en `RankProgress`. |
| `style.css` pines/mapa | `#fff`, `#fffefe`, `#fffffe`, `#f8f5f2`, `#232323`, `rgba(248,245,242,.92/.96)`, `rgba(35,35,35,.*)`, `rgba(14,116,144,.22/.4)`, `color-mix(...)` | pines, endpoints, `user-dot`, `park-entry`, `trail-cap`. `#0e74a4`-like shadow `rgba(14,116,144,...)` es gris/azul suelto, pero shadow decorativo no medido como contraste de texto. |
| `docs/DISENO.md` | documentación | confirma tokens, no color runtime. Reglas relevantes: no hex de marca en componentes; AA; paleta fija; dark mode. |

### 1.6 Verificación de las 8 constantes obligatorias

- `#f8f5f2`, `#232323`, `#222525`, `#078080`, `#fffffe`, `#f45d48` aparecen en `src/style.css`, `docs/DISENO.md`, ilustraciones fijas y componentes; `docs/DISENO.md` prohíbe hardcodear hex de marca en componentes (`docs/DISENO.md`, reglas §1), pero hay violaciones legacy / paleta fija documentada.
- `#078080` button + highlight = `--color-moss`; `#fffffe` button text = `--color-on-moss`; `#fffffe` main = `--color-card` claro; `#f45d48` secondary = `--color-amber`, `--color-reward`, `CATEGORY_META.ciclismo.color`, etc.
- Contrariamente a la intención del comentario `src/data/categories.ts`, `CATEGORY_META.sendero.ink` es `#078080`, no `#056464`. `--color-moss-ink` sí es `#056464`, pero `.card__dist`, `.rcard__cat`, `.rrow__cat`, chips `sendero`, etc. leen `CATEGORY_META.sendero.ink`, no `--color-moss-ink`. Esto sostiene el hallazgo §2.
- `--color-amber` no es `#f45d48` «ambar» tibio: el usuario y `docs/DISENO` lo llaman coral; el valor es `#f45d48`. `--color-amber-ink` no es `#f45d48`, es `#b93b2c` claro / `#ff9d8c` oscuro.
- `--color-reward*` duplica `--color-amber*`; `--color-reward` no introduce un coral distinto. `--color-mist` no aparece en usos `var()` de `src/` fuera de su definición. `--color-night*`, `--color-overlay*`, `--color-earth*`, `--color-clay*`, `--color-alert*`, `--color-river*`, `--color-moss*` sí se usan.

---

## 2. Auditoría de contraste

### 2.1 Resultado por página/tema (rendered scan)

El scan crudo produce ruido; se listan sólo fallos verificados + falsos positivos descartados. `0 issues` en una página no significa ausencia total: sólo no quedaron fallos tras filtros para ese check.

| Ruta | Claro | Oscuro | Notas |
|---|---:|---:|---|
| `/` | Confirmados `.steps__no`, `.art__labels`, `.card__dist` en páginas/mapa relacionados; `.rcard__cat`, `.rrow__cat`, `.foot__*` checks renderizados. Fallos crudos contra gradiente/imagen descartados. | `.steps__no`, `.art__labels`, `.btn--light:hover`, `.rp--night` checks; fallos crudos contra sibling scrims descartados. | `.steps__no` `aria-hidden`, contraste insuficiente pero no necesariamente WCAG obligatorio; `.art__labels` real; `.rcard__cat`, `.rrow__cat`. |
| `/comunidad` | `.post__cat` verificado; `.report__*`, `.wz-banner` verificados; `.post__cat-icon` no texto; placeholders en `/publicar` verificados. | `.post__cat`, `.report__*`, `.wz-banner`, `.s-toast`, `.btn--light`, `.comments__danger`, `.hero__*` checks; fondo hero `#262626→#202020→#1b1b1b` + radial coral requiere rendered check; no se cuentan fallos computed sin backdrop. | `.comments__danger` en `/comunidad/p01`, no `/comunidad`. `.s-toast` inyectado con la clase real, no flujo de notificación completo. |
| `/mapa` | `.card__dist`, `.card__cat`, `.card__no`, `.chip`, `.chip__count`, `.pin`, `.pin__num`, `.pin__badge`, placeholder `.search__input`, focus, attribution. `.card__dist` falla `sendero`. | `.card`, `.chip`, `.pin`, `.card__no`, `.card__dist`, `.card__cat`, `.pin`, attribution checks. No fallos confirmados fuera de attribution/en-marcha en scan principal. | `.pin__badge`, `.pin__num`, `.trail-pin__dot`, `.route-endpoint`, attribution lista en marcha. `.pin.is-dimmed` condicional no concluyente. |
| `/rutas/aguas-termales-y-cascadas` | `.rhead__sep`, `.route-endpoint`, `.trail-pin`, `.park-*`, `.side__memo`, `.post__cat`, `.report__*`, `.route-map`, `.art__labels`, placeholders. | `.rhead__sep`, `.route-endpoint`, `.trail-pin`, `.park-*`, `.side__memo`, `.post__cat`, `.report__*`, `.route-map`, attribution. | Mapa async; checks `.route-endpoint` no siempre montados en todas las pasadas; numérico por fórmula + rendered cuando disponible. `.art__labels` revisado en `/`. |
| `/publicar` | `.s-input`, `.s-textarea`, `.s-select`, `.btn`, `.park-gate`, `.context`, `.photo`, `.compose`, placeholders, disabled. `.s-input/.s-textarea` placeholder confirmado. | `.s-input`, `.s-textarea`, `.s-select`, `.btn`, `.park-gate`, `.context`, `.photo`, `.compose`, placeholders, disabled `.btn--primary`. | `.btn:disabled` scoped `ComposeView` `opacity .45`, medido rendered; WCAG disabled exemption pero peor legibilidad. |
| `/bienvenida` | `.wz-steps`, `.wz-panel`, `.wz-routes`, `.wz-routes__cat`, `.wz-missions`, `.s-input`, `.s-textarea`, `.btn`. `.wz-routes__cat` falla por categoría. | `.wz-steps`, `.wz-panel`, `.wz-routes`, `.wz-routes__cat`, `.wz-missions`, `.s-input`, `.s-textarea`, `.btn`. `.wz-routes__cat` falla por categoría. | `.wz-banner` no está aquí; aparece en `/comunidad`. `.wz-steps.is-done` no siempre montado. |

### 2.2 Pares de variables verificados (numérico, claro + oscuro)

Ratios renderizados `ratio`. `AA` = pasa 4.5 normal; `AA-large` = pasa sólo 3.0; `FALLA` = no pasa; `AAA` = pasa 7 normal. Dónde se cita archivo/línea del consumo.

| Par | Claro | Oscuro | AA claro | AA oscuro | AAA claro / oscuro | Dónde |
|---|---:|---:|---|---|---|---|
| `--color-ink` sobre `--color-paper` | 14.47 | 17.06 | PASA | PASA | sí / sí | `src/style.css:175`, `src/style.css:176`; headline |
| `--color-ink` sobre `--color-card` | 15.71 | 15.69 | PASA | PASA | sí / sí | `.card`, `.s-panel`, `.wz-panel` |
| `--color-ink` sobre `--color-paper-2` | 13.39 | 16.02 | PASA | PASA | sí / sí | paper-2 |
| `--color-ink` sobre `--color-paper-3` | 12.03 | 14.67 | PASA | PASA | sí / sí | paper-3 |
| `--color-ink-soft` sobre `--color-paper` | 14.22 | 11.79 | PASA | PASA | sí / sí | `src/style.css:23`, `.s-page-head__lede` |
| `--color-ink-soft` sobre `--color-card` | 15.44 | 10.84 | PASA | PASA | sí / sí | `.s-input`, `.post__cat`, `.card` |
| `--color-ink-soft` sobre `--color-paper-2` | 13.16 | 11.07 | PASA | PASA | sí / sí | paper-2 |
| `--color-ink-mute` sobre `--color-paper` | 5.04 | 6.72 | PASA | PASA | no / sí | `.s-kicker`, `.s-hint`, `.rhead__sep` |
| `--color-ink-mute` sobre `--color-paper-2` | 4.67 | 6.30 | PASA | PASA | no / sí | `.search__hint`, `.park`, muted |
| `--color-ink-mute` sobre `--color-paper-3` | **4.19** | 5.77 | **FALLA** | PASA | no / no | `.md-tabs button span`, `.reward__status--proximamente`, `.steps`; `src/style.css` ink-mute |
| `--color-ink-mute` sobre `--color-card` | 5.47 | 6.18 | PASA | PASA | no / sí | `.search__input`, `.s-input`, `.s-textarea`, `.s-select` |
| `--color-moss` sobre `--color-paper` | **4.39** | **3.93** | **FALLA 4.5** | **FALLA 4.5** | no | `focus`, `.s-kicker`, accents; `src/style.css:202-205`. Para texto usar `--color-moss-ink`; focus requiere 3.0 no 4.5. |
| `--color-moss` sobre `--color-card` | 4.76 | **3.62** | PASA | **FALLA 4.5** | no | `.card`, `.s-input`, `.chip`; focus requiere 3.0. |
| `--color-moss-ink` sobre `--color-paper` | 6.42 | 10.72 | PASA | PASA | no / sí | `.s-kicker`, `.rhead`, `.route-endpoint` |
| `--color-moss-ink` sobre `--color-card` | 6.96 | 9.85 | PASA | PASA | sí / sí | `.card`, `.chip`, `.wz` |
| `--color-moss-ink` sobre `--color-paper-2` | 5.94 | 10.06 | PASA | PASA | no / sí | paper-2 |
| `--color-moss-ink` sobre `--color-moss-soft` | 5.77 | 7.02 | PASA | PASA | no / sí | `.chip`, `.park`, `.report` |
| `--color-moss-dark` sobre `--color-paper` | 6.42 | 10.72 | PASA | PASA | no / sí | `.wz`, `.route-endpoint`; claro `.moss-dark`, oscuro `.moss-dark` reasignado |
| `--color-moss-dark` sobre `--color-card` | 6.96 | 9.85 | PASA | PASA | sí / sí | `.card`, `.chip` |
| `--color-on-moss` sobre `--color-moss` | 4.76 | 4.76 | PASA | PASA | no / no | `.btn--primary`; `src/style.css:1102-1109`. Obs: `#fffffe`, no `#ffffff`. |
| `--color-on-moss` sobre `--color-moss-hover` | 5.15 | 5.15 | PASA | PASA | no / no | `.btn--primary:hover`; `src/style.css:1107-1111` |
| `--color-on-moss` sobre `--color-amber` / `#f45d48` | **3.23** | 3.23 | **FALLA 4.5** | **FALLA 4.5** | no | pines coral evitan blanco (`src/style.css:535-538`, `src/style.css:1174-1177`); botones no deben usar coral+blanco sin ajuste. `AA-large` sí (3.23 ≥3). |
| `#232323` sobre `#f45d48` (pin ciclismo) | 4.87 | 4.87 | PASA | PASA | no / no | `.pin[data-cat='ciclismo']`, `.trail-pin[data-cat='ciclismo']`; `src/style.css:535-538`, `src/style.css:1174-1177` |
| `--color-amber` sobre `--color-paper` | **2.97** | 5.80 | **FALLA** | PASA | no | coral como relleno suele pasar gráfico; como texto NO. `src/components/ui/StarRating.vue`, `src/views`. |
| `--color-amber` sobre `--color-card` | **3.23** | 5.34 | **FALLA 4.5** | PASA | `AA-large` claro / sí oscuro | `.comments__danger`, `StarRating`, `.filter-btn__badge` no (`#141414` sobre amber), `.report`, etc. |
| `--color-amber-ink` sobre `--color-paper` | 5.19 | 9.33 | PASA | PASA | no / sí | `.amber-ink` texto |
| `--color-amber-ink` sobre `--color-card` | 5.63 | 8.57 | PASA | PASA | no / sí | `.comments__danger`, `.report`, `.post`, `.filter` si aplica |
| `--color-amber-ink` sobre `--color-amber-soft` | 4.63 | 7.39 | PASA | PASA | no / sí | `.reward__status--convenio`, `.report`, `.amber-soft` |
| `--color-clay` sobre `--color-paper` | 4.51 | **3.83** | PASA | FALLA 4.5; AA-large | no | `.park`, `.route-endpoint`, `.post`, `.toast`; `clay` no es texto pequeño universal |
| `--color-clay-ink` sobre `--color-paper` | 6.60 | 9.85 | PASA | PASA | no / sí | `.route-endpoint--finish`, `.s-error`, `.clay` |
| `--color-clay-ink` sobre `--color-card` | 7.17 | 9.05 | PASA | PASA | sí / sí | `.card`, `.s-error`, `.post` |
| `--color-clay-ink` sobre `--color-clay-soft` | 5.61 | 8.03 | PASA | PASA | no / sí | `.s-error`, `.report`, `.clay-soft` |
| `--color-alert` sobre `--color-paper` | **4.44** | **3.88** | **FALLA 4.5** | **FALLA 4.5**; AA-large | no | `alert` fill; texto usar `alert-ink`. `#d13a2c`. |
| `--color-alert-ink` sobre `--color-paper` | 7.07 | 9.68 | PASA | PASA | sí / sí | `alert-ink` |
| `--color-alert-ink` sobre `--color-card` | 7.67 | 8.90 | PASA | PASA | sí / sí | `alert-ink` |
| `--color-alert-ink` sobre `--color-alert-soft` | 6.18 | 7.92 | PASA | PASA | no / sí | `alert-soft` + `alert-ink` |
| `--color-reward` sobre `--color-paper` | **2.97** | 5.80 | **FALLA** | PASA | no | `reward` = `#f45d48`, no texto pequeño en claro. `reward-ink` para texto. |
| `--color-reward-ink` sobre `--color-paper` | 5.19 | 9.33 | PASA | PASA | no / sí | `reward-ink` |
| `--color-reward-ink` sobre `--color-reward-soft` | 4.63 | 7.39 | PASA | PASA | no / sí | `reward-soft` |
| `--color-earth` sobre `--color-paper` | 6.41 | 5.43 | PASA | PASA | no / no | `earth` `.acampada`; `.cat` |
| `--color-earth-ink` sobre `--color-paper` | 9.69 | 11.03 | PASA | PASA | sí / sí | `.earth-ink` |
| `--color-earth-ink` sobre `--color-card` | 10.51 | 10.14 | PASA | PASA | sí / sí | `.earth-ink` |
| `--color-earth-ink` sobre `--color-earth-soft` | 8.37 | 9.02 | PASA | PASA | sí / sí | `.earth-soft` |
| `--color-river` sobre `--color-paper` | 5.22 | **3.30** | PASA | FALLA 4.5; AA-large | no | `.river`, `.wz-banner`, `.route`; para texto pequeño `river-ink`. |
| `--color-river-ink` sobre `--color-paper` | 7.13 | 10.92 | PASA | PASA | sí / sí | `.wz`, `.river-ink`. |
| `--color-river-ink` sobre `--color-card` | 7.74 | 10.04 | PASA | PASA | sí / sí | `.river-ink`. |
| `--color-river-ink` sobre `--color-river-soft` | 6.33 | 7.90 | PASA | PASA | no / sí | `.river-soft`. |
| `--color-on-dark` sobre `--color-night` | 17.11 | 19.43 | PASA | PASA | sí / sí | footer, hero, night; `--color-on-dark`. |
| `--color-on-dark` sobre `--color-night-2` | 15.61 | 18.46 | PASA | PASA | sí / sí | night-2. |
| `--color-on-dark` sobre `--color-night-3` | 13.87 | 17.11 | PASA | PASA | sí / sí | night-3. |
| `--color-inverse-ink` sobre `--color-inverse-surface` | 15.71 | 15.71 | PASA | PASA | sí / sí | píldoras claras; `.spot__no`, `.card__no`, `UpdatePrompt`, `.trail-cap`. |
| `--color-inverse-ink` sobre `--color-moss` | **3.30** | **3.30** | **FALLA 4.5**; AA-large | **FALLA 4.5**; AA-large | no | advertencia `rendered scan`: **no** asumir `.chip--active` sin verificar real; los chips verificados pasan porque fondo real es `--chip-ink`, no `--color-moss`. |
| `--color-line` sobre `--color-paper` / `--color-card` | 1.26 / 1.37 | 1.34 / 1.23 | FALLA 3 | FALLA 3 | no | líneas decorativas; no reclasificar sin check de componente. |
| `--color-line-strong` sobre `--color-paper` / `--color-card` | 1.55 / 1.69 | 1.72 / 1.59 | FALLA 3 | FALLA 3 | no | bordes `.s-input`, `.chip`, `.card`, `.btn--ghost`; ver hallazgo `rendered scan`. |
| `--color-moss` focus sobre `--color-paper` / `--color-card` | 4.39 / 4.76 | 3.93 / 3.62 | PASA 3 | PASA 3 | no | `:focus-visible`; `src/style.css:202-205`. Requiere 3.0, no 4.5. |

### 2.3 Pines por categoría (no reabrir los pines ya en marcha; aquí para clasificación completa)

Colores `CATEGORY_META`: `sendero #078080`, `rio #2f6f7f`, `ciclismo #f45d48`, `acampada #6b5547`. `.pin__badge`, `.trail-pin` inyectan `--pin`. `.pin__num`, `.trail-pin`, `.pin__badge` numéricos. Tamaño `.pin__num = 12.5px`, `.trail-pin = 11.5px`, numérico peso 600, por encima del suelo 9 px pero por debajo «large»; umbral 4.5.

| Pin | Blanco `#fffffe` sobre pin | Tinta `#232323` sobre pin | `.is-selected` `color-mix(pin 70%,#232323)` sobre `#f8f5f2` | Pin vs mapa/card gráfico |
|---|---:|---:|---:|---|
| `sendero` `#078080` | 4.76 PASA | 3.30 FALLA | 6.39 PASA | 4.76 claro / 3.62 oscuro PASA 3 |
| `rio` `#2f6f7f` | 5.67 PASA | 2.77 FALLA | 7.22 PASA | 5.67 claro / 3.04 oscuro PASA 3 |
| `ciclismo` `#f45d48` | **3.23 FALLA** | 4.87 PASA | 4.76 PASA | 3.23 claro / 5.34 oscuro PASA 3; la app aplica `.pin[data-cat='ciclismo']`, `.trail-pin[data-cat='ciclismo']`, **no** blanco puro. |
| `acampada` `#6b5547` | 6.96 PASA | 2.26 FALLA | 8.31 PASA | 6.96 claro / **2.47 oscuro FALLA 3** contra `.card`, pero pin contra mapa real no concluyente; lista pines en marcha. |

`.route-endpoint--start`, `.route-endpoint--finish`, `.park-entry`, `.park-area-label`, `.route-map__scale`, `.trail-cap`, `.card__no`, `.spot__no`, `.filter-btn__badge`, `.site-head__badge`, `.update__go`, `.update__icon`, `.RankBadge` también se inspeccionaron. Las parejas con `*-ink`, `*-soft`, `inverse`, `on-dark`, `on-moss`, `paper` usadas por esos componentes pasan en el snapshot cuando el backdrop no es imagen; el `.pin.is-dimmed` condicional reduce opacidad y se señala, no se declara AA confirmado.

### 2.4 Focus, placeholders, disabled, links, chips, badges

#### Focus

- Base `:focus-visible` `outline: 2px solid var(--color-moss); outline-offset: 2px`; `src/style.css:202-205`. Contraste requerido **3.0**. Condicional pasa en claro `paper/card`, oscuro `paper/card`, por márgenes; no siempre pasa si un componente lo suprime sin reemplazo.
- `outline:none` inspeccionados con reemplazo: `.s-input/.s-textarea/.s-select` `border-color + box-shadow`, `src/social.css:295-304`; `SearchBar` `.search__input` + `.search:focus-within`, `src/components/explore/SearchBar.vue`; `SocialExploreView .search__input`, `src/views/SocialExploreView.vue`; `CuadernoView .memo textarea`, `RouteView .side__memo`, `NotFoundView`, `FilterSheet`, `RouteView`, `CuadernoView`, `style.css main`, `social.css`. **No se encontró `outline:none` renderizado sin reemplazo en las rutas requeridas.**
- `.s-input` reemplazo `box-shadow` usa `color-mix(in srgb, var(--color-moss) 14%, transparent)` + border `moss`; contraste de borde con `card` pasa 3.0. `.search` reemplazo `rgba(7,128,128,.12)` + border `moss`. Focus propio de MapLibre (`#0096ff`, etc.) puede aparecer en controles internos; no se recolorea sin verificar porque es tercero y lista MapLibre en marcha. **No se declara fallo AA nuevo en focus** además de posibles contrastes ya cubiertos por contraste resting.

#### Placeholders

- `.search__input::placeholder`, `SocialExploreView .search__input::placeholder`, `RouteView .side__memo textarea::placeholder`, `.wz` `.s-input` heredan `--color-ink-mute`; `.s-input::placeholder`, `.s-textarea::placeholder`, `.s-select::placeholder`, `ComposeView`, `WelcomeView` no definen color propio.
- Medido `.search__input`, `#route-memo`, `#wz-*`, `#titulo`, `#relato`. `#titulo` / `#relato` son los hallazgos `.s-input` / `.s-textarea`. En `ComposeView`, `#titulo`, `#relato`, `#ruta`, `#wz-name`, `#wz-handle`, `#wz-bio`, etc. no hay override `::placeholder`.
- **Tailwind preflight:** `::placeholder { opacity:1; color: currentcolor; color: color-mix(currentcolor, transparent); }`. Por tanto placeholder = `currentColor` al 50 %, no color UA `#757575`. Light `.s-input` `#232323` 50 % sobre `#fffffe` → renderizado `#919191`, **3.15:1**; `.s-textarea` medido `#979796`, **2.92:1**. Dark `.s-input` `#f6f4f1` 50 % sobre `#1b1b1b` → renderizado `#898886`, **4.86:1**; `.s-textarea` señalado `#888786`, **4.80:1** con `bestFull`, pero `best(supported)` da ~3.78; no se oculta la variabilidad. En cualquier caso, **claro falla 4.5**, y no hay garantía uniforme en oscuro; `color: var(--color-ink-mute);` pasa en ambos.
- **Solución verificada inyectada sólo en Chrome temporal, no en repo:** `.s-input::placeholder,.s-textarea::placeholder { color: var(--color-ink-mute); }` pasa rendered checks claro/oscuro. No se aplicó.

#### Disabled

WCAG 1.4.3 exime normalmente controles inhabilitados, pero se miden como pedía el encargo; no se declaran violación AA si la exención aplica.

| Disabled | Antes medido | Dónde |
|---|---|---|
| `ComposeView .btn:disabled` | `opacity:.45`; `.btn--primary` disabled renderizado contraste bajo. Light dominante `#8fc6c5` sobre `#fffffe` / letra `#fffffe` vs `#8fc6c5` **1.90:1**; dark `#124848` + letra `#828281` vs `#124848` **2.67:1** (pixel scan); contraste computed sin `opacity` no es la medida real. | `src/views/ComposeView.vue:1120-1125`, `.btn--primary` disabled `/publicar`. WCAG disabled exemption. |
| `PostView .report__confirm:disabled` | `opacity:.55`, `cursor`; no contraste AA confirmado aparte. | `src/views/PostView.vue:1142-1150`. **En marcha `.report__*`.** |
| `PostView .act:disabled` | `opacity:.55`, restaura hover `.transparent + ink-mute`. | `src/views/PostView.vue:1198-1205`. **En marcha `.report__*`/`.act`, no `.act` exacto; no nuevo.** |
| `PostView .comments__foot .btn:disabled`, `CuadernoView .chead__actions .btn:disabled`, `AvalView`, `UpdatePrompt`, `FilterSheet`, `CuadernoView`, `ExploreView .locate`, `ChallengeCard` | `opacity` varios `.45/.55/.6`, o disabled sin opacidad pero `background transparent + ink-mute`. Checks `.ch__claim:disabled` pasan; no nuevo AA confirmado. | `src/views/PostView.vue`, `src/views/CuadernoView.vue`, `src/views/AvalView.vue`, `src/components/ui/UpdatePrompt.vue`, `src/components/explore/FilterSheet.vue`, `src/components/social/ChallengeCard.vue`. |
| `ExploreView .locate:disabled` | no `opacity`; sólo `cursor: progress`. Contraste resting intacto. | `src/views/ExploreView.vue`. |

#### Links

Rendered + source scan: enlaces `.post__where a`, `.community`, `.site-head`, `.nav__link`, `.s-panel__link`, `.rp__link`, `.feed-end a`, `.foot__col a`, `.wz`, `.hero`, `.rhead`, `.post__open`, `.card`, `.route-endpoint`, `.maplibregl-ctrl-attrib a` etc. Las parejas verificadas con `--color-ink`, `--color-ink-soft`, `--color-moss-ink`, `--color-moss-dark`, `--color-river-ink`, `--color-amber-ink`, `--color-overlay-ink`, `--color-overlay-soft`, `--color-on-dark`, `--color-inverse-*`, `--color-paper`, `--color-card` pasan si el fondo no es foto; sobre hero/foto se requiere rendered check. **No se declara fallo de enlace adicional fuera de los findings específicos.** Los enlaces sobre `--color-amber` o `--color-moss` como color de texto serían riesgo; source scan encuenta usos `color: var(--color-amber)`, `color: var(--color-clay)`, `color: var(--color-river)`, `color: var(--color-moss)`, pero los rendered checks de las rutas requeridas filtran los que no son texto real o ya pasan por `*-ink`.

#### Chips / badges / categorías

- `CategoryFilters .chip`, `.chip--active`, `.chip__icon`, `.chip__count`. Per-category rendered scan. `.chip__count` **hallazgo**. `.chip` `.post__cat`. `.chip--active` verificado por categoría. 
- `RoutesView .chip` `--chip`, `.chip__dot`, `.chip__count`. `.chip__count` finding confirmado es `CategoryFilters`, pero `RoutesView .chip__count` también se inspeccionó: `color var(--color-ink-mute);`, **sin `opacity`**; inactive `ink-mute on paper` pasa. `.chip.is-active .chip__count` usa `color-mix(in srgb, var(--color-paper) 66%, transparent);`, check numérico pasa claro **7.11** / oscuro **5.80**. No se declara `.chip__count` de `RoutesView` como fallo; no se declara rendered confirmado fuera de `.rrow__cat`, `.rcard`. **Corrección precisa:** `.chip__count` con `opacity:.6` confirmado en `src/components/explore/CategoryFilters.vue`, no en `RoutesView`. Condicional `.chip__count` del informe cita `CategoryFilters`.
- `PostCard .post__cat`, `.post__cat-icon`. **`.post__cat` en marcha.** `.post__cat-icon` contraste no textual mixed por categoría; donde falla 3.0 queda señalado, pero no como finding `.post__cat` duplicado. El patrón no-color `solid/wave/dash/dot` mitiga.
- `RouteCard .rcard__cat`, `.rcard__no`, `.rcard__kicker`, `RouteView`, `RoutesView`. `.rcard__cat`, `.rrow__cat` **hallazgo**. `.rcard__no`, `.card__no`, `.spot__no`, `.np-item__badge`, `.wz-banner`, `.report`, `.rank`, `.filter-btn__badge`, `.site-head__badge`, `.s-toast` checks con `*-ink/on-*`. `.s-toast` **hallazgo icono**.
- `.steps__no`, `.art__labels`, `.podium`, `.empty__mark`, `.card__tab`, `.card__swatch`, `.star`, `.terrain`, `.community`, `.hero`. `.steps__no` aria-hidden; `.empty__mark` aria-hidden; `.art__labels` no necesariamente aria-hidden interno pero `RouteArt` `role="img"`, se evalúa contraste.

### 2.5 Fallos confirmados o fuertes **fuera de la lista ya en marcha**

#### F1. `.btn--light:hover` en oscuro: `#f8f5f2` + `#f6f4f1` → **1.01:1** — GRAVE

- **Dónde:** `src/style.css:1125-1133`, `.btn--light`, `.btn--light:hover`. Consumidores reales p. ej. `SiteFooter` `.btn--light` (`src/components/ui/SiteFooter.vue`), `CommunityView`, `RoutesView`.
- **Claro:** resting `#fffffe` + `#232323` **15.71**; hover `#f8f5f2` + `#232323` **14.47**. 
- **Oscuro:** resting `#1b1b1b` + `#f6f4f1` **15.69**; hover **`.btn--light` `.hover` background `#f8f5f2` hardcoded** + `color var(--color-ink)=#f6f4f1` **1.01**. Letra y fondo casi idénticos; rendered scan confirma `bgDominantRatio≈1.01`, letra `#f6f4f1`, fondo `#f8f5f2`.
- **Causa:** `.btn--light:hover { background: #f8f5f2; }`, no escucha `data-theme`. No es una mera preferencia.
- **Propuesta:** `.btn--light:hover { background: var(--color-paper); }`. Claro conserva `#f8f5f2`; oscuro `#121212`. Ratio `#232323` sobre `#f8f5f2` **14.47**; `#f6f4f1` sobre `#121212` **17.06**. Light `.paper` `#f8f5f2`, dark `.paper` `#121212`, verificados `src/style.css:18`,`src/style.css:103`. **No toca los 8 valores obligatorios.**

#### F2. `.s-toast svg` hardcoded `#7cc4c2`; oscuro **1.82:1** — GRAVE

- **Dónde:** `src/social.css:318-340`, `.s-toast`, `.s-toast svg`. `.s-toast` `background: var(--color-ink); color: var(--color-paper);`. Usos reales `PostView.vue`, `ProfileView.vue`, `RanksView.vue` `.s-toast`. Puede incluir icono check + texto.
- **Claro:** `.s-toast` bg `#232323`; icono `#7cc4c2` **7.88**. Texto `.s-toast` `#f8f5f2` sobre `#232323` **14.32**. 
- **Oscuro:** `.s-toast` bg `#f6f4f1` (píldora clara invertida); icono hardcoded `#7cc4c2` **1.82**. `.s-toast` letra `#121212` sobre `#f6f4f1` **17.06**; icono es el problema. `.s-toast svg` **no** usa `var(--color-moss-light)`; usa `#7cc4c2`.
- **Propuesta:** `.s-toast svg { color: var(--color-paper); }`. Claro `#f8f5f2` sobre `#232323` **14.32**; oscuro `#121212` sobre `#f6f4f1` **17.06**. `currentColor` también pasa pero `--color-paper` es explícito. **No toca marca.**

#### F3. `.s-input`, `.s-textarea`, `.s-select` placeholders insuficientes — confirmado al menos claro; verificar oscuro con regla

- **Dónde:** `src/social.css:268-293`; `.s-input`, `.s-textarea`, `.s-select` `background: var(--color-card); color: var(--color-ink); border...`; no hay `::placeholder`. Consumidores `ComposeView`, `WelcomeView`, `PostView`, `CommunityView`, `ProfileView`, `FilterSheet`, etc. Ejemplo real `ComposeView.vue` `#titulo`, `#relato`; `WelcomeView.vue` `#wz-name`, `#wz-handle`, `#wz-bio`. 
- **Claro `.s-input`:** rendered `#919191` sobre `#fffffe`, **3.15:1**, need 4.5; `.s-textarea`, **2.92**. El valor viene de `currentColor` 50 % por Tailwind preflight, no de `--color-ink-mute`. 
- **Oscuro `.s-input`:** `currentColor=#f6f4f1` 50 % sobre `#1b1b1b`, rendered `#898886`, **4.86**; `.s-textarea` señala `#888786`, **4.80**, pero `best(supported)` ~3.78. No se afirma que todos los píxeles renderizados fallen; sí que no hay garantía AA explícita y claro falla. 
- **Propuesta:** `.s-input::placeholder, .s-textarea::placeholder, .s-select::placeholder { color: var(--color-ink-mute); }`. Basado en `ink-mute` sobre `card` **5.47 claro / 6.18 oscuro**; test rendered `.s-input`,`.s-textarea` pasa. `.s-select` computed no tiene placeholder renderizable pero no se rompe. **No toca marca.**

#### F4. `.wz-routes__cat`: categoría raw `.color`, no `.ink/.light` — claro + oscuro, por categoría

- **Dónde:** `src/views/WelcomeView.vue:175`, `:style="{ color: CATEGORY_META[route.category].color }"`. Estilo `.wz-routes__cat` `font-size:9px; font-weight:700;` `src/views/WelcomeView.vue:378-386`. Requiere 4.5. 
- **Fondo:** `.wz-routes button` sobre `.wz-panel`; `.wz-routes button.is-active` `.wz-panel` + `mix(var(--color-river) 8%, var(--color-card))`. Medidas base `card`; rendered scan confirma el fallo. 
- **Claro, sobre `#fffffe`:** `sendero #078080` **4.76 PASA**; `rio #2f6f7f` **5.67**; `ciclismo #f45d48` **3.23 FALLA**; `acampada #6b5547` **6.96**. 
- **Oscuro, sobre `#1b1b1b`:** `sendero #078080` **3.62 FALLA**; `rio #2f6f7f` **3.04 FALLA**; `ciclismo #f45d48` **5.34 PASA**; `acampada #6b5547` **2.47 FALLA**. 
- **Propuesta mínima conservadora:** cambiar inline `color` a `'var(--color-ink-soft)'`. Light `#222525` sobre `#fffffe` **15.44**; dark `#cfcdc8` sobre `#1b1b1b` **10.84**. Pierde tinte de categoría, pero el nombre `Sendero/Río/...` ya identifica. **Si se quiere conservar tinte**, usar por tema `.wz-routes__cat` con `color-mix(in srgb, var(--cat) 58%, var(--color-ink))`, `--cat` inyectada con `CATEGORY_META.color`, patrón ya probado por `.chip` (`src/style.css:294-301`); `.wz-routes__cat` actualmente sólo recibe inline `color`, hay que retirarlo. **Sólo mover `.color→.ink` no sirve en oscuro**; `.light` no sirve en claro. **No toca marca.**

#### F5. Raíz `CATEGORY_META.sendero.ink` `#078080`; `.card__dist`, `.rcard__cat`, `.rrow__cat` claro fallan

- **Raíz:** `src/data/categories.ts:25-41`, `sendero.color='#078080'`, **`sendero.ink='#078080'`**. Comentario del tipo dice `ink` «variante accesible para texto pequeño sobre papel»; pero `#078080` sobre `#f8f5f2` es **4.39**, no 4.5. `--color-moss-ink #056464` sí pasa (**6.42** sobre paper, **6.96** sobre card). 
- **`.card__dist`, `.card` `sendero`, rendered:** `#078080` sobre rendered `#e4f1f0` **4.11**; need 4.5; size 10px. `.card__dist` `color: var(--cat-ink); background: color-mix(in srgb, var(--cat) 11%, transparent);` `src/components/explore/PlaceCard.vue:255-268`. Otros categorías pasan; `ciclismo` claro queda **4.68**, ceñido. 
- **`.rcard__cat`, `RouteCard`, `sendero`, rendered claro:** `#078080` sobre `#f7f4f0`-like `#f7f4f0`/rendered `rgb(247,244,240)` **4.34**; need 4.5; 9px. `.rcard__cat` `color var(--cat-ink); background rgba(248,245,242,.86);` `src/components/routes/RouteCard.vue`. `.rcard__cat`. 
- **`.rrow__cat`, `RoutesView`, `sendero`, rendered claro:** `#078080` sobre `#f8f5f2` **4.39**; need 4.5; 9px. `.rrow__cat` `color var(--cat-ink,var(--cat));` `src/views/RoutesView.vue:1118-1123`; `sendero.ink` inyectado `src/views/RoutesView.vue`. 
- **Oscuro no falla** para `.card__dist`, `.rcard__cat`, `.rrow__cat` `sendero` por `color-mix` oscuro; sólo claro. 
- **Propuesta mínima compartida:** `CATEGORY_META.sendero.ink` `#078080` → **`#056464`** (`#056464`, derivado accesible existente; `--color-moss-ink`, `src/style.css:32`; **no toca `#078080` obligatorio**). Condicional numérico: `.card__dist` `#056464` sobre `#e4f1f0` **6.02**; `.rcard__cat` `#056464` sobre rendered `#f7f4f0` **6.36**; `.rrow__cat` `#056464` sobre `#f8f5f2` **6.42**. **Verificado rendered con `.card__dist`**: candidato alternativo verificado `.card__dist { color: color-mix(in srgb, var(--cat-ink) 70%, var(--color-ink)); }`, `mix70`, pasa per-category claro+oscuro con ratios claro `5.98/8.39/10.2/6.68`, oscuro `8.2/8.05/7.79/8.79` (`sendero/rio/acampada/ciclismo`, orden según output) — pero si se prefiere no tocar `.card__dist`, basta la corrección `sendero.ink`. **No toca `#078080`; `CATEGORY_META.sendero.color`, `CATEGORY_META.sendero` `#078080`, pines, botones no cambian.**

#### F6. `.chip__count` `opacity` reduce contraste por debajo de 4.5 claro

- **Dónde:** `src/components/explore/CategoryFilters.vue`, `.chip`, `.chip__count`, `.chip--active`. `.chip` `color var(--color-ink-soft); background var(--color-card);`. `.chip__count { opacity:.6; font-size:10px; }`; `.chip--active .chip__count { opacity:.8; }`. Líneas `.chip` `117-179`. 
- **Inactive rendered, `.chip__count`, claro:** `#878888`/`#7a7c7c` rendered vs `#fffffe`, ratio **~3.55 / ~4.20**, need 4.5; `bestFull` ~3.55, `alpha-computed` ~4.20. No se finge precisión que el heurístico no permite; **no pasa 4.5**. Dark inactive rendered **4.48–4.31** según `bestFull/best(supported)`, no hay fallo contundente en oscuro; light claro sí. `.chip--active` pasa por checks per-category. 
- **Propuesta:** `.chip__count { opacity:1; }`. Antes inactive inherited `#222525` opacity `.6` sobre `#fffffe` rendered `#7a7c7c` **~4.20** / observado `#878888` **3.55**, need 4.5; después `#222525` sobre `#fffffe` **15.44**. Active no requiere cambio; `.chip--active` pasa. Si sólo se quiere AA sin perder jerarquía, `.chip__count { color: var(--color-ink-soft); opacity:1; }`, pero `opacity:1` basta. **No toca marca.** `RoutesView .chip__count` homónimo no tiene `opacity`; no requiere este cambio, pero puede verificarse junto con `.chip` `RoutesView`.

#### F7. `.comments__danger.is-armed` usa `--color-amber`, no `*-ink`; claro **3.23**

- **Dónde:** `src/views/PostView.vue`, `.comments__actions .comments__danger`, `.comments__actions .comments__danger.is-armed`. `.comments__actions button { font-size:9px; font-weight:600; color var(--color-ink-mute); }`; `.is-armed { color: var(--color-amber); }`. Condición `armedComment === comment.id`. 
- **Claro:** `#f45d48` sobre `card #fffffe` **3.23**, need 4.5; rendered confirma `ratio=3.23`, size 9px. 
- **Oscuro:** `#f45d48` sobre `card #1b1b1b` **5.34**, pasa; rendered `ratio=5.34`. 
- **Propuesta:** `.comments__actions .comments__danger.is-armed { color: var(--color-amber-ink); }`. Claro `#b93b2c` sobre `#fffffe` **5.63**; oscuro `#ff9d8c` sobre `#1b1b1b` **8.57**. **No toca `--color-amber #f45d48`;** sólo texto usa `*-ink`, consistente `docs/DISENO`. No está cubierto por `.report__*`; sólo mención `.act__danger`, no `.comments__danger`.

#### F8. `RouteArt .art__labels` `fill-opacity="0.45"`; microetiqueta ~2.69 vs paper — real pero decorativa/informativa

- **Dónde:** `src/components/routes/RouteArt.vue`, `.art__labels`, `fill="#232323"`, `font-size="9"`, `fill-opacity="0.45"`. `RouteArt role="img"`; etiquetas internas `N`, `X KM`. No es `PostArt`; `PostArt` sí `fill-opacity=".42"` sobre paleta propia pero este hallazgo es `RouteArt`. 
- **Cálculo:** `#232323` 45 % sobre `#f8f5f2` rendered `#989795`; `#989795` sobre `#f8f5f2` **2.69**; need 4.5; `#232323` sobre `#f8f5f2` **14.47** si `fill-opacity=1`. Rendered screenshot + sharp no concluyente tightly-cropped, pero source + numeric rendered sobre fondo paper del `.art` concuerdan. 
- **Clasificación:** no se declara fallo WCAG indiscutible porque la pieza puede considerarse ilustración decorativa / texto incidental, y `RouteArt` está en «ilustraciones paleta fija» `docs/DISENO.md`; `N`, `X KM`, sin embargo, parecen información impresa dentro del `role="img"`. 
- **Propuesta si se exige AA total:** `fill-opacity="0.45"` → `fill-opacity="1"` sólo en `.art__labels`, no recolorear `RouteArt`. Antes rendered `#989795` on `#f8f5f2` **2.69**, after `#232323` on `#f8f5f2` **14.47**. **No toca marca.**

#### F9. `.s-input`, `.s-textarea`, `.s-select` border resting `--color-line-strong` puede no alcanzar WCAG 1.4.11 (3.0)

- **Dónde:** `src/social.css`, `.s-input`, `.s-textarea`, `.s-select`, `border: 1px solid var(--color-line-strong); background: var(--color-card);`. Same in `SearchBar`, `SocialExploreView`, `FilterSheet`, etc. 
- **Claro `line-strong #cec6bf` vs `card #fffffe`: 1.69**; `line-strong` vs `paper`: **1.55**; **FALLA 3.0**. **Oscuro `#3d3d3d` vs `card #1b1b1b`: 1.59**; vs `paper`: **1.72**; **FALLA 3.0**. 
- **Clasificación:** component boundary contrast; WCAG 1.4.11 permite que la affordance no dependa sólo del borde, pero `.s-input` sobre `card` + `paper` no muestra fill/border alternativo fuerte. Focus sí pasa, pero resting puede ser débil. No es necesariamente violación AA si label + placeholder + contexto identifican el campo; se lista como refuerzo. 
- **Propuesta mínima si se quiere AA 1.4.11 estricto:** `.s-input,.s-textarea,.s-select { border-color: var(--color-ink-mute); }`. `ink-mute` sobre `card` **5.47 / 6.18**. **No toca marca.** No mezclar con el hallazgo placeholder; son requisitos distintos.

#### F10. `--color-ink-mute sobre --color-paper-3` + consumidores reales; `.steps__no`

- **Variable verificada:** `--color-ink-mute` sobre `--color-paper-3`, claro **4.19 FALLA**; oscuro **5.77**. Comentario `style.css` promete ink-mute sobre `paper` **5.04** y `paper-2` **4.67**, no `paper-3`. 
- **Rendered `.reward__status--proximamente`, `.md-tabs button span`, `.md-tabs button.is-active span`, `RanksView`, `ModerationView`, `RanksView`:** claro `.reward__status--proximamente` `#666a6a` sobre `#e7e0da` **4.19 FALLA**; `.md-tabs button span` **4.19**; oscuro pasa. `.reward__status--convenio`, `.reward__status--activa`, `.md-role`, `.strip`, `.reward h4` pasan. 
- **Propuesta:** `.reward__status--proximamente`, `.md-tabs button span` `color var(--color-ink-mute)→var(--color-ink-soft)`. `ink-soft on paper-3` **12.03 claro / 14.67 oscuro**. **No toca marca.**
- **`.steps__no`, separado porque aria-hidden:** `.steps__no` `color var(--color-paper-3); font-size:48px; font-weight:600`, `aria-hidden`. `paper-3 on paper`, claro **1.15**, oscuro **1.16**; need 3.0 gráfico / 4.5 texto si no exento. No está en lista en marcha. No es información extra (numeral repetido), pero si el checklist exige todo texto visible AA, `var(--color-paper-3)→var(--color-ink-mute)`. Antes `#e7e0da` sobre `#f8f5f2` **1.15**; after `#666a6a` sobre `#f8f5f2` **5.04**. Si se considera decorativo incidental, mejor listar en §3 no forzar cambio. 
- **`.s-kicker`, `.s-kicker--light`, `.s-panel__title`, `.s-hint`, `.s-field`, `.s-label`, `.s-error`, `.s-empty`, `.s-toast`, `.s-metrics`, `.s-stamp`, `.s-divider`, `.s-panel`, `.s-page-head`.** Checks `s-kicker`, `s-toast`, `s-panel`, `s-page-head`, `s-input`, etc. No se declara nuevo fallo más allá de `.s-toast svg`, `.s-input`, `.s-textarea`, `.s-select`, `.s-toast`. `.s-kicker--light`, `.hero`, `.s-panel__title`, `.s-hint`, `.s-field`, `.s-label`, `.s-error`, `.s-empty`, `.s-metrics`, `.s-stamp`, `.s-divider`, `.s-panel`, `.s-page-head`. 

### 2.6 Falsos positivos descartados

No se reportan como fallos AA confirmados:

- `.terrain__name`, `.terrain__desc`, `.terrain__count`, `.terrain__top`, `.terrain__body`, `.terrain__icon`, `.terrain__dot`, `.terrain__veil`: computed no puede ver `.terrain__art` + `.terrain__veil` sibling; rendered checks sobre pieza `.terrain` en lugar de fondo sólido son no concluyentes. No se afirma fallo.
- `.hero`, `.hero__*`, `.site-head--overlay`, `.community`, `.foot`, `SiteFooter`, `.podium`, `.report`, `.np`, `.wz`, `.post`, `.route`, `.art`: computed no puede ver imagen/foto, `::before`, `::after`, gradiente, `.hero` sibling scrim. Rendered checks sólo pasan cuando hay dato. 
- `.post__coords` reportado por scan `color` pero real `.post__coords` SVG en `PostArt`, no `.span`. Se separa `.art__labels` real. `#feed`, `#000`, `#fff` en máscaras, `.hero__topo`, `.foot__topo`, `.art__marks`, etc. pueden matchear hex pero no son color renderizado. 
- `.pin`, `.trail-pin`, `.route-endpoint`, `.park`, `.maplibregl-*`, `.post__cat`, `.report__*`, `.wz-*`, `.np-item`, `.rhead__sep`, `.wz-banner`, `.wz-steps`. Si están verificados pasan o son **«en marcha»**; no se cuentan como novedad. 
- `.mist`. 
- `opacity` en `.reveal`, transiciones, `.pin.is-dimmed`, `.card`, `.post`, `.hero`, `.foot`. Estados transitorios no se confunden con contraste resting AA. `.pin.is-dimmed` se informa como no medido concluyente, no falso negativo. 

---

## 3. Coherencia de marca

### 3.1 ¿Teal `#078080` y coral `#f45d48` se usan de forma consistente?

**Sí, la arquitectura es coherente; el fallo no es «otro acento», sino aplicar el acento sin verificar contraste.** 

- **Teal `#078080`.** `--color-moss`; `.btn--primary`; `.hero__pill--solid`; `.site-head__publish`; `.chip--active` derivado; `.card__tab`; `.card__no`; `.pin` `sendero`; `CATEGORY_META.sendero`; `REPORT_STATUS.despejado`; `RANKS.explorador`. El punto sensible es usar `#078080` como **texto pequeño**: contraste sobre `paper` **4.39**, sobre `card` **4.76 claro**, en oscuro `moss` sobre `card` **3.62**. La propia `docs/DISENO` prohíbe `--color-moss` como color de texto y remite a `--color-moss-ink` (`docs/DISENO.md`, reglas §1; `src/style.css:31-32`). Por eso F5 es corrección, no rebrand. 
- **`#056464`.** `--color-moss-dark`, `--color-moss-ink` claro, `CATEGORY_META.sendero` no, `REPORT` etc. Propuesta `CATEGORY_META.sendero.ink`. 
- **Coral `#f45d48`.** `--color-amber`, `--color-reward`, `CATEGORY_META.ciclismo.color`, `HeroLandscape`, `RouteArt`, `PostArt`, `.pin[data-cat='ciclismo']`, `.filter`, `.podium`, `.star`. Uso correcto como **acento/señal/relleno**, no como texto pequeño. `.comments__danger.is-armed`, `WelcomeView`, `.post__cat` iconos, `StarRating`, `Toast`, `.amber` no pueden confiar en `#f45d48`; usar `*-ink` para texto, `#232323` para pines coral, verificar gráficos. 
- **Coral derivados.** `--color-amber-soft`, `--color-amber-ink`, `--color-amber-light`, `--color-clay`, `--color-clay-soft`, `--color-clay-ink`, `--color-alert`, `--color-reward`, `REPORT_STATUSES`, `CATEGORY_META.ciclismo`, `.report`, `.route-endpoint--finish`, `.park-entry.is-closed`. Coral `#f45d48`, terracota `#c2492f`, peligro `#d13a2c`, premio `#f45d48`, `#b93b2c`, `#b8462f`, `#8f2f1e`, `#9c3423`, `#ff9d8c`, `#ffa590`. Se distinguen semántica pero hay mucha familia; `alert`, `clay`, `amber`, `reward`, `ciclismo`, `report` solapan. No se propone poda por contraste; sería cleanup de token naming separado. 
- **Aliases duplicados.** `--color-amber* = --color-reward*` para `amber/reward`; `--color-moss-dark = --color-moss-ink` claro pero no oscuro; `CATEGORY_META.*.ink` no siempre igual `--color-*-ink`; `RANKS`, `REPORT_STATUSES`, `CATEGORY_META`, `Podium`, `PostArt` tienen paletas internas. 
- **Una `CATEGORY_META.sendero.ink` contradice el comentario** y es evidencia objetiva de que no toda variante «accesible» se verificó para fondos sobre paper-like. No se afirma que `#078080` falla en **todos** los usos; `.card__cat`, `.card__no`, `.chip`, `.pin`, botones pueden pasar; `.card__dist`, `.rcard__cat`, `.rrow__cat`, `.wz` según consumo. 

### 3.2 Grises derivados vs hex sueltos

**Bien:** grises principales derivados del sistema `paper`, `paper-2`, `paper-3`, `card`, `ink`, `ink-soft`, `ink-mute`, `line`, `line-strong`, `night`, `night-2`, `night-3`, `night-*`, `overlay-*`. Source `docs/DISENO` dice «resto tokens pasos accesibles» y regla no hardcodear hex. `body::before`, `box-shadow`, `.pin`, `.route`, `.maplibre`, `.report`, `.rank` usan `color-mix`, `rgba`. `@theme` no tiene gris `slate` random en paleta base. 

**Incoherencias / hex sueltos:**

- **Dos blancos.** `#fffffe`, `#ffffff`, `#fff`, `#fffefe`. `#fffffe` es Main / Button text; `#fffefe` `on-dark`; `#ffffff` aparece en `CategoryFilters`, `PlaceCard`, `SelectedPlaceCard`, `SiteHeader`, `.pin`, `.park`, `.route-endpoint`, mapa; `#fff` en `style.css`, `SelectedPlaceCard`, `SiteHeader`. Diferencias casi imperceptibles pero contradicen la disciplina. No son fallo contraste, sí coherencia. 
- **Dos negros.** `#232323`, `#222525`, `#1b1b1b`, `#1a1a1a`, `#141414`, `#171717`, `#0c0c0c`, `#0f0f0f`, `#101010`, `#202020`, `#242424`, `#262626`, `#2a2a2a`, `#2c2c2c`, `#121212`, `#000`, `#000000`. En `@theme`, `night`,`night-2`,`night-3`,`ink`,`ink-soft`,`card`,`paper`. Fuera, hero, footer, mapa, podio, paleta fija, scrims, masks. `#1a1a1a`, `#141414`, `#171717`, `#262626`, `#2a2a2a` no son paleta core; `SiteFooter`, `FilterSheet`, `SelectedPlaceCard`, `PlaceList`, `BrandLockup`, `SiteHeader`, `HeroLandscape`. 
- **Paper hardcodeado.** `#f8f5f2`, `.btn--light` fondo hover `#f8f5f2`, `.pin`, `.trail`, `.art`, `.post`, `Hero`, `.foot`. `.btn--light` F1 es caso renderizado. 
- **Paleta interna.** `RouteArt`, `PostArt`, `BrandLockup`, `HeroLandscape`, `RANKS`, `REPORT`, `CATEGORY`, `UserAvatar`, `SiteFooter`, `Podium`. `docs/DISENO` justifica paleta fija en `RouteArt`, `PostArt`, `BrandLockup`; no se recomienda revertir todo. 
- **Footer.** `SiteFooter` usa `#262626`,`#1b1b1b`,`#141414`, `#7cc4c2`, `#f7a89b`, `rgba(255,254,254,.*)`, `rgba(244,93,72,.7)`, no tokens `night`. Rendered contrast pasa, pero **coherencia de variable** es candidato de cleanup no urgente; no contraste hard failure. 
- **Dark check real.** No se hallaron fondos claros olvidados en dark ni bordes invisibles incondicionales en las rutas requeridas, **salvo F1** y `.s-toast`, `.placeholder`, `.wz`, `.chip`, etc. F1 es precisamente fondo claro hardcoded `#f8f5f2`. Bordes `.line`/`.line-strong` son débiles pero no invisibles (`1.2–1.7`, no `1.0`). `.pin`, `.route-endpoint`, `.podium`, `.post`, `.card`, `.chip`, `.wz`, `.report`, `.rank`, `.s-toast`, `.foot`, `.hero`. Se verificaron rendered checks. 
- **Mapa oscuro.** `.maplibregl-canvas` `invert(.9) hue-rotate(180deg) saturate(.55) brightness(1.08)`, `.route-map` filtro propio. No se propone cambiarlo. `.maplibregl-*` attribution/controles tiene hardcodes internos MapLibre + overrides `!important`; **attribution en marcha**. 
- **`oklab`, `oklch`, `color(srgb...)`.** Chrome expone `oklab` en placeholders; `color-mix` resuelve `color(srgb...)`. No se hardcodean `oklab/oklch` en repo; no se añaden. 

### 3.3 ¿El oscuro es coherente o claro invertido a medias?

**Coherente.** `@theme` claro + `:root[data-theme='dark']` reasigna tokens sistemáticamente, no sólo invierte. 

- `paper` `#f8f5f2→#121212`, `paper-2→#191919`, `paper-3→#212121`, `card→#1b1b1b`, `ink→#f6f4f1`, `ink-soft→#cfcdc8`, `ink-mute→#9b9b97`, lines, moss soft, river, amber, clay, earth, alert, reward, mist, night, overlay. 
- `.card/.spot/.rcard`, `.chip`, `.rank`, `.rankcard`, `.rankup`, `.profile`, `.podium`, `.site`. `.card` oscuro separado por elevación, no shadow. 
- Fondos claros condicionales verificados: `.inverse-surface`, `.on-dark`, `.s-toast`, `.trail-cap`, `.card__no`, `.spot__no`, `.update__go`, `.pin.is-selected`, `.hero__pill`, `.foot`, paleta fija. **F1** contradice por hardcode `#f8f5f2`. 
- Bordes invisibles condicionales verificados: `.s-input`, `.chip`, `.card`, `.btn`, `.wz`, `.search`, `.filter`, `.podium`. Hay bordes `.line` `1.2–1.7`, no invisibles `1.0`; F9 los trata como WCAG 1.4.11 posible, no como «dark invertido a medias». 

### 3.4 Condicional `@theme` + `docs/DISENO`

- `@theme` valores obligatorios claro `#f8f5f2`, `#232323`, `#222525`, `#078080`, `#fffffe`, `#f45d48`, etc. Dark no reasigna `--color-moss`, `--color-amber`, `--color-reward`, `--color-on-moss`, `--color-on-dark`, `--color-inverse-*`, pero sí `--color-ink`, `--color-paper`, `--color-card`, `--color-ink-mute`, `--color-line`, `--color-*-ink`, `--color-*-soft`, `--color-*-light`, etc.; ver inventario exacto. 
- `docs/DISENO` dice `data-theme`, `localStorage['native-theme']`, `prefers-color-scheme`, `theme-color`, no destello. `index.html`, `useTheme`. 
- **Contradicciones doc:** `docs/DISENO` «nunca hex de marca en componente» pero hay strays y paleta fija documentada; `docs/DISENO` seis colores base pero hay derivados; `docs/DISENO` AA checklist pero `.steps`, `.art`, `.s-input`, `.wz`, `.chip`, etc son contraejemplos. 
- **Contradicción `sendero.ink`.** Ver F5. 
- **Contradicción verificada.** Ver rendered checks F1–F11 y falsos positivos §2.6. 

---

## 4. Comparativa externa

### 4.1 Strava

**Fuente oficial:** Strava Brand Guidelines 2.0, abril 2021, PDF `https://attachments.are.na/23309717/f9667af524c25571f14ee7e005d38100.pdf`; web `strava.com`; referencias terceras (UILand, Mobbin, design-md, etc.) sólo como corroboración, no sustituto del PDF. 

- **Paleta:** Strava Orange `#FC5200` (PDF extraído; algunas referencias terceras dicen `#FC4C02`, no se mezcla), Pumpkin `#FC6100`, Rust `#CC4200`, Coal `#242428`, Fog `#F7F7FA`, Asphalt `#494950`, Icicle `#F0F0F5`, Gravel `#6D6D78`, Silver `#DFDFE8`, black/white. Dark: coal `#0F0F0F`, surfaces `#1A1A1A`, `#262626`, `#2A2A2A`, text `#F2F2F2`, muted `#A0A0A0`, orange `#FC5200`. 
- **Roles:** orange `#FC5200` como único acento, CTA, polyline, kudos, PR; no llenar bloques grandes; supplementary orange light/dark para contraste; warm paper/card; Coal ink; mapa topográfico + orange polyline + halo; achievement `PR Gold`, `Silver`, `Bronze`, `KOM`. 
- **Accesibilidad:** guía dice adherir WCAG AAA, texto 7, large 4.5, probar checker. Cálculo independiente `#FC5200` + black/white: on white **3.31**, on black **6.35**, on Coal `#242428` **4.67**, on Fog **3.09**. No se toma «AAA» impreso como sustituto de pair checking. 
- **Qué toma NATIVE:** foco en mapa + actividad + comunidad; neutral warm paper; un accent disciplinado; estado/categoría; dark coal; `CATEGORY_META` patterns + ink/light/soft; `.pin` pattern `solid/wave/dash/dot`. NATIVE añade social/report/rank más que Strava pero mantiene foco. NATIVE no usa `#FC5200`. 
- **Diferencia:** NATIVE coral `#f45d48` contrasta ~3.23 sobre blanco, **más débil** que Strava orange sobre black etc.; se protege con `*-ink`, pines coral con `#232323`, no usar coral+blanco como texto. Teal `#078080` reemplaza orange; `#056464`, `#7cc4c2`, `#d8eeee` son derivados. 

### 4.2 AllTrails

**Fuente oficial:** AllTrails Style Guide PDF `https://assets-global.website-files.com/650d0d523ce1729e6e4e0626/650d47c95f79fc1f3665097c_AllTrails%20Style%20Guide.pdf`; mission «kindle spirit of adventure»; contraste WCAG 2.1 A/AA; `#142800`, `#FFFFFF`, `#5DE372`. Referencias app (Mobbin/Screenspo) listan app action `#428000`, `#336300`, `#E8F0DF`, `#C77700`, `#B3261E`, `#F2A93B`, `#E4E9E4`, `#141F12`, `#42D742`, `#87F37A`, `#121512`, etc.; **se clasifican como referencia app tercera, no paleta oficial PDF** salvo colores verificados. 

- **Paleta:** Deep Fir `#142800`, Pastel Green `#5DE372`, White `#FFFFFF`; secondary warm sand / muted burnt orange suggestions; app inferida Deep Fir + difficulty `#428000`, `#C77700`, `#B3261E`, `#F2A93B`, `#142800`. 
- **Roles:** earthy green grounds trust; vibrant green key CTAs; topo map base; photos; trail cards; difficulty color `Easy/Moderate/Hard`, evaluation `Moderate amber`, `Hard muted brick`, `Open`, `Caution`, `Closed`, star gold; route trace draw. 
- **Accesibilidad:** guía dice contrast 4.5 normal, 3 large, avoid color-only. `#142800` on white **15.75**, `#5DE372` on white **1.65 FALLA**; `#5DE372` sirve logo/fill on dark, no texto sobre blanco. `#428000` referencia app on white **5.58**, pressed `#336300`. 
- **Qué toma NATIVE:** `acampada` earth + `sendero` teal + `rio` river + `ciclismo` coral category; topographic art; paper-like láminas; route trails; `CATEGORY_META` per category + `.pattern`; community. **Diferencia:** NATIVE no usa deep forest `#142800`, ni lime `#5DE372`; teal `#078080`, coral `#f45d48`, warm paper `#f8f5f2`. NATIVE es «guía de montaña + red social», no sólo outdoor directory. 

### 4.3 Komoot

**Fuente oficial:** Komoot Visual Guidelines v1.0 PDF `https://d21buns5ku92am.cloudfront.net/67683/documents/59242-1764084149-komoot%20-%20Visual%20Guideline-c82d05.pdf`; web `komoot.com`; referencias app terceras. 

- **Paleta oficial PDF:** 
  - **Brand:** `#2B3117`, `#4F6814`, `#ECEBB4`. 
  - **Colors:** `#4A5427`, `#C1C056`, `#39271B`, `#736554`, `#E3D2B4`, `#EE6B17`, `#8879E1`. 
  - **Neutrals:** `#FAF9F4`, `#F5F4F2`, `#33312F`, `#1E1611`. 
  - Otros extraídos app/web references: `#404823`, `#889753`, `#FCE1D1`, `#EDE9DE`, `#1C1A18`, `#F5F3EC`, `#F0F0F0`, `#4F6814`, `#EE6B17`. 
- **Roles:** earthy browns soil/roots; green vegetation; violet water/sky; bright orange high-contrast accent; warm cream/sand; olive `#4F6814` primary action; orange `#EE6B17` accent; `#8879E1` secondary; anti-clutter; illustrations mountains/tents/trails; approved color combinations; outdoor sport route planner. 
- **Accesibilidad:** rendered checks citados por terceros confirman 4.5 normal / 3 large; `#4F6814` on white **6.32**; `#4F6814` on dark `#1B1B1B` **2.75 FALLA**, reservar `#889753`, `#F5F3EC`, `#FAF9F4`, orange hover `#EE6B17`, etc. según contexto. Komoot incluye disabled/border/muted distinct from placeholder. 
- **Qué toma NATIVE:** earthy `acampada`, `earth`, warm paper, olive-ish teal replaced by `#078080`, orange `#f45d48`, category `scene`, illustrations, community, patterns. **Diferencia:** NATIVE no es olive-green-first; coral `#f45d48` no es Komoot `#EE6B17`, teal `#078080` no es Komoot `#4F6814`. NATIVE `#f8f5f2`, `#fffffe`, `#222525`, `#232323`, `#f45d48`, `#078080` son fijos. 

### 4.4 `ui-ux-pro-max`

- **Queries:** `outdoor community hiking trails social fitness mountain`, `hiking trails nature adventure travel camping outdoor`, `Organic Biophilic`, `Nature Distilled`, `Membership/Community`, `Social Media App`, `Fitness/Gym App`, `Road Trip Planner`, `Local Events & Discovery`, `--design-system NATIVE`. 
- **Resultado honesto:** no hay match exacto «hiking + community + mountain guide». Recomendación automática devuelve `Fitness/Gym App`, `Social Media App`, `Membership/Community`, `Road Trip Planner`, `Community/Forum`, no paleta outdoor NATIVE. 
- **Paletas próximas disponibles:** 
  - `Organic Biophilic`: `#228B22`, `#8B4513`, `#87CEEB`, `#F5F5DC`; 
  - `Nature Distilled`: `#C67B5C`, `#D4C4A8`, `#B5651D`, `#F5F0E1`, `#6B7B3C`; 
  - `Road Trip Planner`: `#EA580C`, `#0891B2`, `#D97706`, `#FFF7ED`, `#FDF4F0`, `#FCE1D1`; 
  - `Membership/Community`: `#7C3AED`, `#A78BFA`, `#16A34A`, `#FAF5FF`, `#ECEEF9`; 
  - `Social Media App`: `#E11D48`, `#FB7185`, `#2563EB`, `#FFF1F2`, `#FECDD3`; 
  - `Fitness/Gym App`: `#F97316`, `#FB923C`, `#22C55E`, `#1F2937`, `#313742`. 
- **Fit actual:** NATIVE ya aplica `Organic Biophilic` en mejor sitio: papel cálido, earth, tierra, rounded organic art, acentos restraint; añade `Membership/Community`, `Social Media App`, `Local Events`, `StarRating`, `Rank`, `Report`, `Category` pero sin transplantar purple/orange/blue one-offs. Recomendación `ui-ux-pro-max` sería añadir accent sólo si brand allowed; **no se propone**. 
- **Principios recuperados:** contraste 4.5/3; semantic tokens; no raw hex en components; accent judicious; avoid color-only; earthy; organic curves + natural textures; dark-mode contrast; clarity + community proof; not overloading palette. **No hay match → no se finge output.** 

### 4.5 ¿Transmite «guía de montaña + red social»?

**Sí, y lo hace mejor que las paletas externas genéricas porque no se reduce a «outdoor verde + naranja».** La identidad actual combina:

- papel cálido `#f8f5f2`, tinta `#232323`, `#222525`, `#fffffe`, sombras, grano `body::before`, `RouteArt`, `PostArt`, `HeroLandscape`, topografía, trazos, coordenadas, Geist Mono, Bricolage/Instrument. 
- teal `#078080`, coral `#f45d48`, earth `#6b5547`, river `#2f6f7f`, clay `#c2492f`, alert/reward. 
- categorías `sendero`, `rio`, `ciclismo`, `acampada` + `solid/wave/dash/dot`, no sólo color. 
- comunidad `.post__cat`, `.report`, `.wz`, `.np`, `.rank`, `.challenge`, `.ch__`, `.rail`, `.community`, `.hero`, `.social`, `.s-toast`, `.s-input`. 
- noche de montaña `night`, `HeroLandscape`, `SiteFooter`, `CommunityView .hero`, `map inversion`. 
- Filosofía `docs/DISENO`: «Cuaderno de campo», no invertir ilustraciones, accent accessible variants, map topographic. 

Riesgos de identidad, no de cambio de acento: exceso de paletas internas (`RANKS`, `REPORT`, `CATEGORY`, `PostArt`, `HeroLandscape`, `SiteFooter`, `UserAvatar`), duplicación `amber/reward`, `moss/river`, `clay/alert`, muchos `#fff`, muchos negros; `CATEGORY_META.sendero.ink` no es accesible como se comenta. Se recomienda **matices**, no recolorear teal→olive, coral→orange, paper→sage, teal→green. 

---

## 5. Veredicto

### Veredicto: **«La paleta se matica», no «cambio de acento X→Y».**

La paleta base es fuerte, distintiva, coherente con NATIVE y compatible con referencias outdoor + community; **no hay justificación para mover `#078080`, `#f45d48`, `#f8f5f2`, `#fffffe`, `#232323`, `#222525`, `#fffffe`, `#f45d48`, `#078080`.** Concretamente no se propone `teal→Komoot olive`, `coral→Strava orange`, `paper→sage`, `warm→cool`, `coral→amber`, `moss→river`, `#f45d48→#EE6B17`, `#078080→#4F6814`, `#078080→#428000`. Los 8 valores obligatorios quedan intactos; cualquiera que se moviera iría **«requiere aprobación del dueño»** con justificación separada. 

**Sin embargo no se puede decir «todo pasa AA».** La paleta `@theme` core pasa las parejas principales, pero hay fallos puntuales de aplicación, sobre todo en componentes, opacity, hardcoded colors, páginas de bienvenida, chips de categoría, bordes y placeholders. Veredicto: aplicar lista mínima de **matices de contraste**, no rebrand. 

**Fallos más graves fuera de la lista ya en marcha (ordenados):**

1. **`.btn--light:hover` oscuro**: `#f8f5f2` + `#f6f4f1`, **1.01**; rendered; fix `#f8f5f2→var(--color-paper)`. 
2. **`.s-toast svg` oscuro**: `#7cc4c2` sobre `#f6f4f1`, **1.82**; rendered; fix `#7cc4c2→var(--color-paper)`. 
3. **`.s-input`, `.s-textarea`, `.s-select` placeholders**: claro `.s-input` `#919191` sobre `#fffffe` **3.15**, `.s-textarea` ~**2.92**; causa Tailwind `currentColor` 50 %; fix `color: var(--color-ink-mute);`. 
4. **`.wz-routes__cat`**: `CATEGORY_META.color` raw. Claro `ciclismo #f45d48` **3.23**, `sendero` pasa justo; oscuro `acampada` **2.47**, `rio` **3.04**, `sendero` **3.62**; por categoría. Fix `var(--color-ink-soft)` o `mix var(--cat) 58% + ink`. 
5. **`CATEGORY_META.sendero.ink=#078080`**: `.card__dist` **4.11**, `.rcard__cat` **4.34**, `.rrow__cat` **4.39**, claro; root fix `sendero.ink→#056464`. 
6. **`.chip__count`** `opacity .6`, claro ~**3.5–4.2**; fix `opacity:1`. 
7. **`.comments__danger.is-armed`** `--color-amber`, claro **3.23**; fix `--color-amber-ink`. 
8. **`--color-ink-mute sobre --color-paper-3`** `.md-tabs`, `.reward__status--proximamente`, claro **4.19**; fix `*-ink`. 
9. **`.s-input`,`.s-textarea`,`.s-select` border** resting `.line-strong`, **~1.6–1.7 claro / ~1.6–1.7 oscuro** vs `card`, WCAG 1.4.11 possível; fix `.ink-mute`. 
10. **`.art__labels`** `fill-opacity=.45`, ~**2.69**, si no se trata decorativo; fix `fill-opacity=1`. 
11. **`.steps__no`** `paper-3` sobre `paper`, **~1.15**; aria-hidden/decorativo, pero fix `.ink-mute` si se exige todo texto. 

---

## 6. Propuesta antes/después

Todos los ratios son WCAG 2.2 sRGB, numérico + rendered cuando se indica. **Ratios «before» usan hex real actual; `rgba`/rendered usa píxel medido o `color-mix` resuelto.** No se aplica nada. **No se toca ninguno de los 8 valores obligatorios.** 

### 6.1 Fixes verificados

| ID | Selector / token | Antes (hex + ratio) | Después propuesto (hex/token + ratio) | Condición claro/oscuro | Fuente |
|---|---|---|---|---|---|
| P1 | `.btn--light:hover` `background` | Dark `#f8f5f2` + `#f6f4f1`, **1.01**; before resting dark `#1b1b1b` + `#f6f4f1` **15.69** | `var(--color-paper)`. Light hover `#f8f5f2` + `#232323` **14.47**; dark hover `#121212` + `#f6f4f1` **17.06** | Ambos; actualmente F1 oscuro | `src/style.css:1125-1133`; `src/style.css:18`,`103`,`107`; rendered `btn--light hover dark`. **No toca `#f8f5f2` obligatorio; cambia hardcoded hover.** |
| P2 | `.s-toast svg` `color` | `#7cc4c2`. Light on `#232323` **7.88**; dark on `#f6f4f1` **1.82** | `var(--color-paper)`. Light `#f8f5f2` on `#232323` **14.32**; dark `#121212` on `#f6f4f1` **17.06** | Ambos; dark F2 | `src/social.css:318-340`; usos `PostView`, `RanksView`, `ProfileView`. **No toca marca.** |
| P3 | `.s-input::placeholder`, `.s-textarea::placeholder`, `.s-select::placeholder` `color` | `currentColor` 50 %. Light `.s-input` `#919191` on `#fffffe` **3.15**; `.s-textarea` ~**2.92**; dark `.s-input` `#898886` **4.86**; dark `.s-textarea` `#888786` **4.80** `bestFull`, `best(supported)` ~3.78; no explicit safe | `var(--color-ink-mute)`. `#666a6a` on `#fffffe` **5.47**; `#9b9b97` on `#1b1b1b` **6.18**; rendered candidate pasa | Ambos; light F3 | `src/social.css`, `src/views/ComposeView.vue`, `src/views/WelcomeView.vue`; rendered `ph-pixels`, `ph-pixels-candidate`. |
| P4 | `CATEGORY_META.sendero.ink` | `#078080`. `.card__dist` on `#e4f1f0` **4.11**; `.rcard__cat` **4.34**; `.rrow__cat` on `#f8f5f2` **4.39**; `.card__dist` rendered | `#056464`. `.card__dist` `#056464` on `#e4f1f0` **6.02**; `.rrow__cat` `#056464` on `#f8f5f2` **6.42**; `.rcard__cat` `#056464` on rendered `#f7f4f0` **6.36**. | Claro principalmente; no rompe oscuro | `src/data/categories.ts`, `src/style.css`, `PlaceCard`, `RouteCard`, `RoutesView`, `CategoryFilters`. **No toca `#078080`, `CATEGORY_META.sendero.color`, pines ni botones.** |
| P4-alt | `.card__dist` `color` | `var(--cat-ink)`, `sendero #078080` on `#e4f1f0` **4.11**; otros categorías pasan; `ciclismo` **4.68** | `color-mix(in srgb, var(--cat-ink) 70%, var(--color-ink))`. `mix70`, rendered per-category. | Ambos verificados; sólo `.card__dist`, no `.rcard/.rrow`. | `src/components/explore/PlaceCard.vue`. Candidate test `test-candidates2`. |
| P5 | `WelcomeView .wz-routes__cat` inline `color` + class | Raw `CATEGORY_META.color`. Claro `ciclismo #f45d48` **3.23**, `sendero #078080` **4.76**, `rio #2f6f7f` **5.67**, `acampada #6b5547` **6.96**; dark `sendero` **3.62**, `rio` **3.04**, `ciclismo` **5.34**, `acampada` **2.47** | `'var(--color-ink-soft)'`. Light `#222525` on `#fffffe` **15.44**; dark `#cfcdc8` on `#1b1b1b` **10.84**. **O verified accent-preserving:** `--cat`, `color-mix(in srgb, var(--cat) 58%, var(--color-ink))`. | Ambos; per-category. | `src/views/WelcomeView.vue`. `.wz-routes__cat`. **No toca `CATEGORY_META`.** |
| P6 | `CategoryFilters .chip__count` `opacity` | inactive `.6`, rendered light ~**3.55 / ~4.20**; active `.8`, active pasa; `.chip__count`. Inactive `#222525` 60 % sobre `#fffffe` rendered `#7a7c7c`, **~4.20**; observado `#878888`, **3.55** | `opacity:1`. `#222525` on `#fffffe` **15.44**; dark `#cfcdc8` on `#1b1b1b` **10.84**. `.chip--active` unchanged. | Claro confirmado; oscuro medido límite; `RoutesView .chip__count` no tiene `opacity`, verificar opcionalmente | `src/components/explore/CategoryFilters.vue`; `chip-count-inactive`, `chip-count`. **No toca marca.** |
| P7 | `PostView .comments__danger.is-armed` `color` | `var(--color-amber) #f45d48`. Light `#f45d48` on `#fffffe` **3.23**; dark `#f45d48` on `#1b1b1b` **5.34**; rendered | `var(--color-amber-ink)`. Light `#b93b2c` on `#fffffe` **5.63**; dark `#ff9d8c` on `#1b1b1b` **8.57**. | Claro; no rompe oscuro | `src/views/PostView.vue`. **No toca `#f45d48`.** |
| P8 | `RouteArt .art__labels` `fill-opacity` | `fill=#232323`, `fill-opacity=.45`. Rendered `#989795` on `#f8f5f2` ~**2.69**; `.45`. | `fill-opacity="1"`. `#232323` on `#f8f5f2` **14.47**. | Both; no recolor; consider incidental exemption | `src/components/routes/RouteArt.vue`. **No toca paleta fija salvo contraste local.** |
| P9 | `.s-input`,`.s-textarea`,`.s-select` `border-color` resting | `var(--color-line-strong)`. Light `#cec6bf` on `#fffffe` **1.69**; dark `#3d3d3d` on `#1b1b1b` **1.59**. Focus pasa. | `var(--color-ink-mute)`. `#666a6a` on `#fffffe` **5.47**; `#9b9b97` on `#1b1b1b` **6.18**. | Ambos; WCAG 1.4.11 optional if affordance already clear | `src/social.css`. **No toca marca.** |
| P10 | `.reward__status--proximamente`, `.md-tabs button span`, `.md-tabs button.is-active span` `color` | `var(--color-ink-mute)` on `--color-paper-3`. Claro `#666a6a` on `#e7e0da` **4.19**; oscuro pasa. | `var(--color-ink-soft)`. Light `#222525` on `#e7e0da` **12.03**; dark `#cfcdc8` on `#212121` **10.84**. | Claro. | `RanksView`, `ModerationView`, `src/style.css`. **No toca marca.** |
| P11 | `.steps__no` `color` | `var(--color-paper-3)`. Light `#e7e0da` on `#f8f5f2` **1.15**; dark `#212121` on `#121212` **1.16**. `aria-hidden`. | `var(--color-ink-mute)`. Light `#666a6a` on `#f8f5f2` **5.04**; dark `#9b9b97` on `#121212` **6.72**. | Ambos; sólo si no se trata incidental. | `RoutesView`, `.steps`. **No toca marca.** |

### 6.2 Pares de token verificados ya existentes

| Par actual | Claro | Oscuro | Uso propuesto |
|---|---:|---:|---|
| `--color-ink` on `--color-paper/card` | 14.47 / 15.71 | 17.06 / 15.69 | body |
| `--color-ink-soft` on `--color-paper/card` | 14.22 / 15.44 | 11.79 / 10.84 | P5, P10 |
| `--color-ink-mute` on `--color-paper` | 5.04 | 6.72 | hints |
| `--color-ink-mute` on `--color-card` | 5.47 | 6.18 | P3, P9, placeholders |
| `--color-ink-mute` on `--color-paper-2` | 4.67 | 6.30 | muted |
| `--color-amber-ink` on `--color-card` | 5.63 | 8.57 | P7 |
| `--color-moss-ink` on `--color-paper` | 6.42 | 10.72 | teal text |
| `--color-moss-ink` on `--color-card` | 6.96 | 9.85 | teal text |
| `--color-paper` con `--color-ink` | 14.47 | 17.06 | P1 |
| `--color-paper` con `--color-on-dark` | — | 19.43 | `.s-toast` no, `night` sí |
| `--color-paper` icon inside `--color-ink` `.s-toast` | `#f8f5f2` on `#232323` **14.32** | `#121212` on `#f6f4f1` **17.06** | P2 |

---

## 7. Plan mínimo de aplicación (para otro agente)

**No ejecutar nada de lo siguiente sin coordinar con el agente `uiux`, que está modificando `src/`.** Cambios propuestos son diffs mínimos, no aplicados. No tocar otra cosa. No commit. Re-medir en rendered light+dark tras sincronizar con los cambios en curso. 

### Paso 0. Re-snapshot y excluir lista en marcha

1. `git status --short`; revisar `git diff src/style.css`, `src/components`, `src/views`. 
2. Releer `src/style.css`, `src/social.css`, `src/data/categories.ts`, `src/views`, `src/components`. 
3. No reabrir ni revertir `.post__cat`, `.report__*`, `.wz-banner`, `.np-item`, `.wz-steps`, `.route-endpoint`, `.rhead__sep`, pines, attribution MapLibre. 
4. Confirmar que no se cambian `#f8f5f2`, `#232323`, `#222525`, `#078080`, `#fffffe`, `#fffffe`, `#f45d48`, `#078080`, `#f8f5f2`, etc. los 8 obligatorios. 

### Paso 1. Cambios `src/style.css`

```diff
 .btn--light:hover {
-  background: #f8f5f2;
+  background: var(--color-paper);
   transform: translateY(-1px);
 }
```
Fuente `src/style.css`. Ejecutar rendered `.btn--light rest/hover`, claro+oscuro. 

### Paso 2. Cambios `src/social.css`

```diff
 .s-toast svg {
   width: 14px;
   height: 14px;
-  color: #7cc4c2;
+  color: var(--color-paper);
 }
```
```css
.s-input::placeholder,
.s-textarea::placeholder,
.s-select::placeholder {
  color: var(--color-ink-mute);
}
```
No sobrescribir `.s-input::placeholder` de componentes con selectores scoped más fuertes sin verificar. 

### Paso 3. `CATEGORY_META.sendero.ink`

En `src/data/categories.ts`, `sendero`: 
```diff
- ink: '#078080',
+ ink: '#056464',
```
No cambiar `sendero.color`, `sendero.light`, `sendero.soft`, `sendero.scene`, `CATEGORY_META` `#078080` `RANKS`, ni `--color-moss`. Re-run `.card__dist`, `.rcard__cat`, `.rrow__cat`, `.card__cat`, `.card__no`, `.chip`, `.pin`, `.post__cat`, `.wz`, `rendered scan`. 
**Alternativa si no se acepta tocar `CATEGORY_META`:** sólo `.card__dist { color: color-mix(in srgb, var(--cat-ink) 70%, var(--color-ink)); }`, verificado `mix70`, pero no corrige `.rcard__cat`, `.rrow__cat`. 

### Paso 4. `WelcomeView`

```diff
- <span class="wz-routes__cat" :style="{ color: CATEGORY_META[route.category].color }">
+ <span class="wz-routes__cat" :style="{ color: 'var(--color-ink-soft)' }">
```
o bien `:style="{ '--cat': CATEGORY_META[route.category].color }"` + class `.wz-routes__cat`. 
```css
.wz-routes__cat { color: var(--color-ink-soft); }
```
Si no hay `:style`, no hay inline `color` que pise CSS. Rendered per-category claro+oscuro. 

### Paso 5. `CategoryFilters`

```diff
 .chip__count {
   ...
-  opacity: 0.6;
+  opacity: 1;
 }
```
Decidir `.chip--active .chip__count { opacity:.8; }`: rendered pasa; no necesita cambio. `RoutesView .chip__count` homónimo no tiene `opacity`; no requiere cambio. 

### Paso 6. `PostView`

```diff
 .comments__actions .comments__danger.is-armed {
-  color: var(--color-amber);
+  color: var(--color-amber-ink);
 }
```
Rendered `.comments__danger` `.is-armed`, condición `armedComment`. 

### Paso 7. `RouteArt` (sólo si se exige contraste de microetiquetas / no se acepta exención incidental)

```diff
- <g v-if="!quiet" class="art__labels" fill="#232323" font-size="9" fill-opacity="0.45">
+ <g v-if="!quiet" class="art__labels" fill="#232323" font-size="9" fill-opacity="1">
```
`fill` `#232323` es paleta fija; no recolor. 

### Paso 8. `RanksView`, `ModerationView`, `RoutesView`

- `.reward__status--proximamente`, `.md-tabs button span`, `.md-tabs button.is-active span` `color var(--color-ink-mute)→var(--color-ink-soft)`. 
- `.steps__no` `color var(--color-paper-3)→var(--color-ink-mute)` **sólo** si se decide no exentar numeral aria-hidden incidental. 
### Paso 9. WCAG 1.4.11 opcional `.line-strong→.ink-mute`

Sólo si owners quieren bordes componentes con ratio ≥3 incluso sin affordance alternativa: `.s-input,.s-textarea,.s-select border-color var(--color-ink-mute);`. No es necesario para la lista AA mínima confirmada y cambia todo form visual. 

### Paso 10. Verificación obligatoria

- Re-run **rendered scan** `rendered-scan.cjs`, `rendered-pixels-accurate`, `rendered-pixels`, `ph-pixels`, `chip-count`, `comments-danger`, `more-pages`, `test-candidates2`, `contrast-vars`. 
- Páginas `/`, `/comunidad`, `/mapa`, `/rutas/aguas-termales-y-cascadas`, `/publicar`, `/bienvenida`, `/comunidad/p01`, `/rangos`, `/moderacion`. 
- Claro + `data-theme="dark"`. 
- Buttons, `.btn--primary`, `.btn--ghost`, `.btn--light`, `.btn--light:hover`, `.hero__pill`, `.hero__ghost`, `.site-head__publish`, `.chip`, `.chip--active`, `.chip__count`, `.post__cat`, `.post__cat-icon`, `.report`, `.wz`, `.np`, `.rcard`, `.card`, `.rrow`, `.pin`, `.trail-pin`, `.route-endpoint`, attribution. 
- `.s-input`,`.s-textarea`,`.s-select`, `.s-input::placeholder`,`.s-textarea::placeholder`,`.s-select::placeholder`, `.search__input`, `.route-memo`. 
- Focus `Tab`, `:focus-visible`, `.s-input`, `.s-textarea`, `.s-select`, `.chip`, `.pin`, `.btn`, `.search`. 
- Disabled `.btn:disabled`, `.report__confirm`, `.act`, `.ch__claim`, `.chead__actions .btn`, etc. (no bloquear por WCAG disabled exemption pero verificar legibilidad). 
- `npm test`, `npm run build`; no se ejecutan en este informe por no modificar código. 

---

## 8. Lo que no tocaría

1. **Los 8 valores fijos** de §0.2. No cambiar `#f8f5f2`, `#232323`, `#222525`, `#078080`, `#fffffe`, `#fffffe`, `#f45d48`, `#078080`. No cambiar `--color-paper`, `--color-ink`, `--color-ink-soft`, `--color-moss`, `--color-on-moss`, `--color-card`, `--color-amber`, `--color-reward` si sostienen esos valores. Cualquier movimiento se marca **«requiere aprobación del dueño»**. 
2. **No cambiar accent X→Y.** No sustituir teal `#078080` por Komoot `#4F6814`, AllTrails `#428000`, Strava `#FC5200`; no sustituir coral `#f45d48` por `#EE6B17`, `#FC5200`, `#FF845F`, `#B3261E`; no sustituir warm paper por sage/cream puro. 
3. **No recolorear paleta base derivada sin check.** `--color-moss-ink`, `--color-moss-dark`, `--color-moss-soft`, `--color-moss-light`, `--color-amber-ink`, `--color-amber-soft`, `--color-amber-light`, `--color-clay`, `--color-clay-ink`, `--color-clay-soft`, `--color-river`, `--color-river-ink`, `--color-river-soft`, `--color-earth`, `--color-earth-ink`, `--color-earth-soft`, `--color-alert`, `--color-alert-ink`, `--color-alert-soft`, `--color-reward`, `--color-reward-*`, `--color-mist`, `--color-night`, `--color-night-*`, `--color-overlay-*`. 
4. **No tocar lista en marcha** `.post__cat`, `.report__*`, `.wz-banner`, `.np-item`, `.wz-steps`, `.route-endpoint`, `.rhead__sep`, pines, attribution MapLibre. Re-testar tras el otro agente, no pisar sus cambios. 
5. **No tocar `RouteArt`, `PostArt`, `BrandLockup` paleta fija** salvo corrección local contraste como P8. `docs/DISENO.md` los define como láminas paper fixed, no invertir en dark. 
6. **No revertir `HeroLandscape`** `--hero-*` claro→oscuro, mapa inversion, `body::before`, gradients, shadows, `color-mix`. Son diseño; contraste rendered checks separados. 
7. **No recolorear `RANKS`, `REPORT_STATUSES`, `CATEGORY_META`, `UserAvatar`, `SiteFooter`, `Podium`, `LeagueTable`, `RankProgress`** como parte de este fix. Si se quiere poda `amber/reward`, `moss`, `river`, `clay`, `alert`, nombres `amber`, etc., separar PR «token alias cleanup» con sweep `rg var(--...)`. 
8. **No declarar disabled como fallo WCAG automático.** WCAG exime inactive components; este informe mide rendered contrast pero propone `.btn` `.opacity` sólo si owners quieren mejorar legibilidad, no porque AA obligue. 
9. **No reclamar AAA** salvo filas marcadas. AA es el objetivo pedido. No confiar en comentarios del código tipo `4.39`, `4.76`, `4.67`, `5.04`, `3.30`, `~3.1`, `4.87`, etc.; usar ratios recalculados. 
10. **No ocultar hallazgos no medidos.** `.pin.is-dimmed`, rendered checks tightly-cropped SVG, map overlays, real photos, per-user avatar, per-report `--rep`, per-rank, `forced-colors`, mobile, screen reader, reduced motion, hover real, disabled condicionales quedan como verificación pendiente. 

---

## 9. Referencias concretas `archivo:línea`

- Tokens claro `src/style.css:10-93`; dark `src/style.css:100-155`; base body `src/style.css:157-247`. 
- Botones `.btn`, `.btn--primary`, `.btn--ghost`, `.btn--light`, `.btn--sm`, hover `src/style.css`. 
- Pines `.pin`, `.pin__badge`, `.pin__num`, `.pin__pattern`, `.pin.is-selected`, `.pin.is-dimmed`, `.trail-pin`, `.trail-cap`, `.route-endpoint`, `.park-entry`, `.user-dot`, `src/style.css`. 
- MapLibre `.maplibregl-*`, `src/style.css`. 
- `@font` `Bricolage Grotesque`, `Instrument Sans`, `Instrument Serif`, `Geist Mono`, `src/style.css`. 
- `.s-*`, `.s-toast`, `.s-input`, `.s-textarea`, `.s-select`, `.s-kicker`, `.s-panel`, `.s-field`, `.s-error`, `.s-empty`, `.s-metrics`, `.s-stamp`, `src/social.css`. 
- `CATEGORY_META`, `CATEGORY_ORDER`, `sendero`, `rio`, `ciclismo`, `acampada`, `src/data/categories.ts`. 
- `RANKS`, `RANK`, `rankProgress`, `rankFor`, `src/data/ranks.ts`. 
- `REPORT_STATUSES`, `REPORT_SEVERITY_LABEL`, `src/data/reports.ts`. 
- `CATEGORY_META` injection `MapCanvas`, `RouteMap`, `PlaceCard`, `RouteCard`, `PostCard`, `WelcomeView`, `ComposeView`, `RoutesView`. 
- `CategoryFilters`, `SearchBar`, `FilterSheet`, `SelectedPlaceCard`, `PlaceList`, `PlaceCard`, `ExploreView`, `MapCanvas`. 
- `CommunityView`, `PostCard`, `PostView`, `ComposeView`, `WelcomeView`, `RoutesView`, `RouteView`, `RouteMap`, `RouteArt`. 
- `RankBadge`, `RankProgress`, `RankUpModal`, `LeagueView`, `RanksView`, `SiteHeader`, `SiteFooter`, `SiteHeader`, `ThemeToggle`, `UserAvatar`. 
- `docs/DISENO.md`. 
- `docs` snapshot. 
- `index.html` `native-theme`, `data-theme`. 
- `src/composables/useTheme.ts`. 

**Reproducibilidad:** scripts temporales `C:\Users\57320\AppData\Local\Temp\opencode\qa-native\color-scan\`, outputs `rendered-scan-results.json`, `hex-*.json`, `contrast-vars-out.txt`, `rendered-pixels-accurate-out.txt`, `rendered-pixels`, screenshots `shots/`. No se ha modificado `src/`. 

**Nota sobre imágenes:** este entorno no admite inspección visual por imagen al agente; screenshots se procesaron numéricamente, no se afirma revisión visual de los PNG. Los tests rendered pixels no son sustituto completo de `axe`, screen reader, `forced-colors`, móvil, ni verificación visual humana. 

**Lo no medido explícito:** ver §0.1, §2.6 y §8; no se inventan ratios donde el backdrop real (foto, mapa renderizado, scrim, per-user color, per-report color, per-rank color, `oklab` no resuelto, `color-mix` no renderizado, pseudo-elementos no aislados, `.pin.is-dimmed` hijo transformado, etc.) no pudo aislarse. 
