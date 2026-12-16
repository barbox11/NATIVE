# PLAN DE ARREGLOS — Consolidado de 3 auditorías

> Fecha: 2026-12-16 · Repo: `rutas-santa-rosa`
> Fuentes: **(A)** auditoría responsive/PC · **(B)** red social vs Instagram · **(C)** foto de perfil · **(D)** revisión anti-slop (skill design-taste-frontend)
> Reglas: paleta y tipografías **FIJAS** (no se tocan); mono con suelo de **9 px**; todo el texto en español.
> Estado: **pendiente de aprobación del dueño.** Nada se ha committeado ni desplegado.

---

## ✅ YA HECHO (en working tree, sin commit)

| Tema | Qué queda resuelto |
|---|---|
| Foto de perfil (C) | Bucket `avatars` + 4 políticas RLS **aplicadas en Supabase**; `subirAvatar`/`quitarFoto` en `sesion.ts`; `ProfileView` sube a Storage con sesión; `UserAvatar` con `@error`; cabecera pinta tu foto; exportación de datos **incluye** la foto (Ley 1581) |
| Login con contraseña (decisión del dueño) | `entrarConClave`/`crearCuenta` en `sesion.ts`; `/acceso` reescrito con correo + contraseña («Ver/Ocultar»), modo crear cuenta, Google secundario; **probado en navegador: contraseña → sesión → consentimiento → /comunidad, 0 errores** |
| Calidad | `vue-tsc` ✅ · 89/89 tests ✅ · `build` ✅ |

---

## P0 — Rompen la usabilidad o la primera impresión

### P0 · Red social (B)
1. **[social.ts:768, 864, 737]** Las notificaciones de comentario / útil / seguidor **nunca se crean** (falta `pushNotification` en esos flujos) → añadir la llamada en los 3 puntos con el texto en español ya usado en el resto.
2. **[onboarding]** El paso de notificaciones es opt-in silencioso → pedir el permiso con una explicación clara antes de entrar al feed.
3. **[social.ts / PostView]** No se puede **bloquear ni ocultar comentarios** (estándar mínimo de cualquier red) → añadir «Ocultar comentario» y «Bloquear usuario» con su store.
4. **[ComposeView.vue]** El compositor **pierde el borrador** al salir → guardar borrador automático (localStorage) y ofrecerlo al volver.

### P0 · Responsive / PC (A)
5. **[SiteHeader.vue:353]** La cabecera no cabe entre **900-1023 px** (logo + 6 enlaces + Publicar + Aval + campana + tema + cuenta) → ocultar Aval/Publicar-texto en `max-width:1100px` y unificar el corte de nav/menú a **899 px** (hoy conviven 639/640).
6. **[SiteHeader.vue:644, 1101]** Panel de notificaciones anclado a la campana (se sale entre 421-484 px) y **panel de cuenta inalcanzable en ≤420 px** porque `.site-head__me{display:none}` → `position:fixed` con `left/right:14px` para ambos paneles y no ocultar `.site-head__me`.
7. **[style.css:1222 + PostCard:818 + ToastStack:79 + SelectedPlaceCard:224]** Objetivos táctiles de 22-32 px → subir a **44 px** y ampliar el media query de 480 a **899 px**.
8. **[social.css:275, SearchBar:96, SocialExplore:365, RouteView:1214, Cuaderno:836, PostView:1383/1900, PlaceList:210]** Inputs de 12-15,5 px → **16 px en móvil** (evita el zoom automático de iOS).
9. **[style.css:949, MapCanvas:708]** Controles de zoom y aviso de teselas **quedan detrás de la hoja** del mapa → `bottom: calc(var(--snav-space) + 58dvh + 12px)`.
10. **[ExploreView:1051]** Entre 900-1023 px queda una **franja de mapa huérfana** (SocialNav ya oculto pero `--snav-space` sigue sumando) → media query `900-1023`.
11. **[social.css:324]** `.s-toast` (z-index 20) queda **debajo de SocialNav** (z 46) en móvil → `z-index:47` + `bottom: calc(var(--snav-space) + 12px)`.
12. **[OfflineBanner:36]** El banner sin conexión se pinta **sobre la barra inferior** en `/mapa` → mismo ajuste de `bottom` para todas las vistas.

### P0 · Diseño anti-slop (D)
13. **[directives/reveal.ts + style.css:1019-1033]** `v-reveal` mueve contenido al hacer scroll (**prohibido** por la regla de la skill) → eliminar la directiva: todo visible en el primer pintado.
14. **[RoutesView.vue:23, 561-571]** El hero está **ligado al scroll** (`useScrollProgress`, `translate3d` + opacidad) → hero quieto, exactamente `100svh`.
15. **[RoutesView.vue:740-776]** Indicador «Desliza» con animación **infinita** (además bloquea las herramientas de medición) → quitar o hacer estático.
16. **[SiteFooter.vue:69, 115-164]** Enlaces del pie con **contraste 1,1:1** (ilegibles; requiere 4,5:1) → panel sólido respetando la paleta.
17. **[NotFoundView.vue:32]** h1 «Esta trocha no existe.» no nombra la categoría → «Ruta no encontrada».

### P0 · Pendiente de la foto (C)
18. **[PrivacidadView:153-155 / AccesoView:84]** La política promete **«Eliminar mi cuenta»** y el botón no existe → flujo de eliminación de cuenta (borra perfil + Storage + contenido, con confirmación).

---

## P1 — Calidad profesional

### Responsive (A)
- **[CommunityView:1334]** feedbar de 4 pestañas recortada a 360-470 px → `flex-wrap`.
- **[PrivacidadView:372]** Se oculta la columna «Obligatorio» en móvil → mantener las 3 columnas con tipografía menor.
- **[SiteFooter:195]** Se oculta toda la columna «Datos» (atribución OSM/CC-BY-SA) en ≤720 → `grid-column:1/-1` en vez de `display:none`.
- **[FilterSheet:534, SelectedPlaceCard:484, PostView:1318]** Hover/estado con contraste roto en **modo oscuro** → usar `--color-moss-dark` / `--color-inverse-ink`.
- **[SiteHeader:808]** `.menu-mobile` sin `max-height` ni scroll → `max-height:calc(100dvh - 86px); overflow-y:auto`.
- **[ExploreView:1071]** Tirador de la hoja de 24 px y controles visibles con hoja expandida → `min-height:44px` + ocultar controles al expandir.
- **[RoutesView:1515]** Breakpoint 900 px aislado → unificar a **899 px**.
- **[CommunityView:1277]** Hero estrangulado entre 900-1023 px → `minmax(0,1fr) minmax(180px,220px)`.
- **[CuadernoView:946]** Laterales incoherentes entre 621-899 px → alinear al sistema (28 px desde 899).

### Diseño anti-slop (D)
- **[RoutesView:524]** Bordes izquierdo/derecho **desiguales** (`.wrap 1320px - 48px` vs nav/pie 60 px) → un único contenedor con márgenes iguales en header/main/pie.
- **[RoutesView:114]** El hero no ocupa exactamente una pantalla (la siguiente sección asoma) → `height:100svh`.
- **[RoutesView:114-151, 467-478]** `<svg>` y `<div>` sueltos dentro de `<main>` → envolver en `<section>` con su `.wrap`.
- **[RoutesView]** Varias secciones por pantalla (índice + comunidad) → una sección por pantalla.
- **[SiteHeader / footer]** **3 estilos de botón** conviviendo → un sistema: primario `#078080`/`#fffffe` + secundario outline, misma forma y alto.
- **[RoutesView:119-136]** Dos etiquetas distintas para la misma acción del hero → una sola (verbo + objeto).
- **[WelcomeView:148-190]** Botones «Explorar primero» / «Elegir después» sin verbo → «Ver rutas primero» / «Elegir ruta después».

### Red social (B)
- Falta de estados vacíos y mensajes de error consistentes en comentarios/bloqueos (irá junto al P0.3).

---

## P2 — Pulido fino

- **[RoutesView:144-150]** Coordenadas + «Desliza» compiten con el pliegue del hero.
- **[CommunityView:206-214]** Dos estilos de botón en el mismo hero → unificar.
- **[LeagueTable:139]** Medallas claras que deslumbran en modo oscuro → override `data-theme='dark'`.
- **[ElevationProfile:167]** Tooltip recortado en los extremos → `clamp(12%, …, 88%)`.
- **[UpdatePrompt:177]** Aviso que puede solapar el saliente de «Publicar» → subirlo.
- **[ExploreView:1195]** El panel se estrecha a partir de 1600 px sin motivo → eliminar.
- **[SocialShell:44 / Cuaderno]** Anchos máximos de lectura distintos por vista (1320/1180/1120) → unificar.
- **[social.css:81]** `.s-metrics` conserva borde en el primer elemento de la segunda fila a 560 px.

---

## Orden de ejecución propuesto

1. **Tanda 1 (P0 funcional):** notificaciones (B1), borradores del compositor (B4), eliminar cuenta (C18).
2. **Tanda 2 (P0 responsive):** cabecera 900-1023 + paneles (A5, A6), táctiles 44 px (A7), zoom iOS (A8), mapa/toasts/banner (A9-A12).
3. **Tanda 3 (P0 diseño):** quitar `v-reveal` + scroll del hero + animación infinita (D13-D15), contraste del pie (D16), 404 (D17).
4. **Tanda 4 (P1):** responsive P1 + sistema único de botones + bordes iguales + hero `100svh`.
5. **Tanda 5 (P2)** y re-ejecución de `consistency.mjs`/`perf.mjs` contra un servidor con fallback de router.

Cada tanda: `vue-tsc` + `vitest` + `build` → **presentación al dueño** → su «está bien» → commit + deploy + verificación con captura.
