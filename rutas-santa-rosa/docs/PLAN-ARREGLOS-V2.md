# PLAN DE ARREGLOS V2 — Responsive + Anti-slop + Pulido de interacción

> Fecha: 2026-12-18 · Repo: `rutas-santa-rosa`
> Autoriza el dueño: «hazlos, no hay problema» → se implementa directo, con verificación antes de cada deploy.
> Fuentes: auditoría responsive (A), auditoría red social (B), foto de perfil (C), revisión anti-slop (D),
> y las skills nuevas **emil-design-eng** + **make-interfaces-feel-better** (pulido de interacción/movimiento).

## Skills aplicadas (y una decisión)

| Skill | Cómo se usa |
|---|---|
| **emil-design-eng** | Reglas de movimiento que guían todos los cambios de CSS: `transition` con propiedades explícitas (nunca `all`), `:active` con `scale(0.97)`, `ease-out` (nunca `ease-in` en UI), duraciones <300 ms (modales/hojas ≤500 ms), `transform-origin` en popovers desde su gatillo, hover bajo `@media (hover:hover) and (pointer:fine)`, transiciones en vez de keyframes para UI dinámica, `prefers-reduced-motion`. |
| **make-interfaces-feel-better** | Al revisar cada cambio: sigue el estado completo (hover/focus/press/deshacer), el objetivo no salta cuando cambia su contenido, el popup nace de su gatillo, alinea lo que el ojo ve, prueba contenido que rompe el ejemplo (nombre largo, 360 px, número con un dígito más) y verifica a velocidad real. |
| **gsap-scrolltrigger** | **NO se usa a propósito.** La regla anti-slop prohíbe animaciones ligadas al scroll (parallax, reveals). El hero debe estar quieto. Cualquier animación futura será de estado (transiciones CSS), no de scroll. |

## Hecho y desplegado (no repetir)
- ✅ Login con contraseña + foto en Storage (commit `bbd84aa`)
- ✅ Tanda 1: notificaciones, borradores, eliminar cuenta + migración 0005 (commit `f7b724c`, versión `bddd6892`)

---

## Tanda 2 — Responsive P0 (auditoría A)

### Agente 1 · Cabecera y UI global
- **SiteHeader.vue:353** no cabe entre 900-1023 px → en `max-width:1100px` ocultar `.site-head__aval`, el texto de `.site-head__publish` y el `small` de la marca; **unificar el corte de nav/menú a 899 px** (hoy 639/640).
- **SiteHeader.vue:644/1101** paneles anclados a la campana y `.site-head__me{display:none}` deja el panel de cuenta inalcanzable en ≤420 px → paneles `position:fixed; left/right:14px; width:auto` y no ocultar `.site-head__me`.
- **SiteHeader.vue:808** `.menu-mobile` sin scroll → `max-height:calc(100dvh - 86px); overflow-y:auto`.
- **SiteFooter.vue:195** columna «Datos» oculta en ≤720 → `grid-column:1/-1`.
- **SiteFooter.vue:69,115-164** enlaces con contraste 1,1:1 → panel sólido con 4,5:1 (paleta fija).
- **ToastStack.vue:79 · SelectedPlaceCard.vue:224 · PostCard.vue:818 · UpdatePrompt.vue:177** objetivos de 22-32 px → 44 px y evitar solapes (aviso sobre el saliente de «Publicar»).
- **OfflineBanner.vue:36** se pinta sobre SocialNav → `bottom: calc(var(--snav-space) + 12px)` en ≤899.
- **FilterSheet.vue:534 · SelectedPlaceCard.vue:484 · PostView… NO** (PostView es del agente 2) → hover oscuro roto.

### Agente 2 · Vistas, mapa y social.css
- **social.css:275** inputs 13,5 px → 16 px en móvil (zoom iOS); **SearchBar:96, SocialExplore:365, RouteView:1214, Cuaderno:836, PostView:1383/1900, PlaceList:210** idem (RouteView es del agente 2).
- **social.css:324** `.s-toast` bajo SocialNav → `z-index:47` + `bottom:calc(var(--snav-space) + 12px)`.
- **social.css:81** `.s-metrics` borde huérfano en 560.
- **style.css:949** controles de zoom del mapa tras la hoja → lo reporta; **lo aplica el orquestador en style.css**.
- **MapCanvas.vue:708** aviso de teselas tras la hoja → `bottom:calc(var(--snav-space) + 58dvh + 12px)`.
- **ExploreView.vue:1051** franja huérfana 900-1023 → media query; **:1071** tirador de 24 px → 44 px y ocultar controles con hoja expandida; **:1195** panel que se estrecha desde 1600 → eliminar.
- **CommunityView.vue:1334** feedbar recortada → `flex-wrap`; **:1277** hero estrangulado 900-1023 → `minmax(0,1fr) minmax(180px,220px)`.
- **PrivacidadView.vue:372** columna «Obligatorio» oculta → mantener 3 columnas con tipografía menor.
- **PostView.vue:1318** contraste en oscuro; **:2100** alinear apilado con PostCard (640).
- **CuadernoView.vue:946** laterales 621-899 → 28 px desde 899.
- **ProfileView.vue:1448 · RouteMap.vue:515 · LeagueView** cortes 760/767 → unificar 767.
- **LeagueTable.vue:139** medallas claras en oscuro → override `data-theme='dark'`.
- **ElevationProfile.vue:167** tooltip recortado → `clamp(12%, …, 88%)`.
- **SocialShell.vue:44** anchos de lectura 1320/1180/1120 → anotar (decisión del dueño, no cambiar sin avisar).

### Agente 3 · Anti-slop (auditoría D)
- **directives/reveal.ts + main.ts + reglas `.reveal` en style.css** → eliminar el `v-reveal` (las reglas de style.css **las borra el orquestador**).
- **RoutesView.vue:23,561-571** hero ligado al scroll → quieto; **:740-776** animación infinita `scroll-drop` → quitar; **:114** hero exactamente `100svh`; **:114-151,467-478** `<svg>`/`<div>` sueltos en `<main>` → `<section>` con `.wrap`; **:524** bordes iguales; **:1515** corte 900 → 899.
- **NotFoundView.vue:32** h1 → «Ruta no encontrada» (nombra la categoría).
- **WelcomeView.vue:148-190** botones sin verbo → «Ver rutas primero» / «Elegir ruta después».
- **RoutesView.vue:119-136** dos etiquetas para la misma acción → una (verbo + objeto).

---

## Reglas transversales (todas las skills)
1. Paleta y tipografías **FIJAS**; mono con suelo 9 px; texto en español.
2. `transition` con propiedades explícitas; `:active { transform: scale(0.97) }`; `ease-out`; UI <300 ms; hover bajo `@media (hover:hover) and (pointer:fine)`; respetar `prefers-reduced-motion`.
3. **NO** animar nada ligado al scroll; **NO** tocar `src/style.css` (lo lleva el orquestador: anotar los cambios necesarios en el informe).
4. Cada agente: `npx vue-tsc --noEmit` + `npx vitest run` al final y reportar resultados reales.
5. Sin commit, push ni deploy: los hace el orquestador tras verificar.

## Después (orquestador)
1. Aplicar en `src/style.css` lo anotado por los 3 agentes + borrar reglas `.reveal`.
2. `vue-tsc` + `vitest` + `build` completos.
3. Verificación en navegador a 1440/1024/768/390 con capturas + 0 errores de consola.
4. Commit + deploy + verificación en producción.
