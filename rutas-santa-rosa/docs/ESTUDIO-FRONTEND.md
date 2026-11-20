# NATIVE · Estudio de frontend y Comunidad

> Fecha: 13 de noviembre de 2026.
> Alcance: 11 rutas del frontend, 6 anchos (320–1440 px), tema claro y oscuro, feed de Comunidad y estado local.
> Referencias de producto: `docs/PLAN-RED-SOCIAL.md`, `docs/DISENO.md`.
> Herramientas: skills `impeccable`, `frontend-design` y `accessibility`; `impeccable detect`; QA con Puppeteer; `npm test`; `npm run build`.

## 1. Resumen ejecutivo

NATIVE ya no es un escaparate: es un producto editorial coherente, con una identidad
reconocible y una capa social que funciona de verdad en el navegador. La paleta, la
tipografía, el tono de las ilustraciones y el tema oscuro se sostienen en todas las
pantallas. La base técnica también está sana: TypeScript estricto, 48 pruebas, build
sin errores, mapa dividido en un chunk bajo demanda y PWA con service worker.

Lo que falta no es “más diseño”. Falta **convertir la simulación local en una red
operable**: cuentas reales, backend, moderación, cola offline y confianza. En el
frontend quedan huecos concretos de producto (buscar, editar/borrar, notificaciones
completas, estados de primera vez) y de accesibilidad (foco en modales, errores de
formulario asociados a campos, tamaño mínimo de la microtipografía).

En esta entrega se cerró el hueco más visible de Comunidad: el feed ahora es un
**bloque infinito real**, con paginación progresiva, carga automática al acercarse al
final, esqueleto de carga, botón de respaldo, anuncio para lectores de pantalla y un
estado final honesto. El contenido simulado pasó de 12 a **22 entradas**, suficientes
para cinco páginas de feed y para probar filtros con datos creíbles.

**Veredicto:** frontend de demostración de nivel alto; producto social todavía en
fase A. La distancia a producción es de backend, confianza y operación, no de estética.

## 2. Método y límites

- Revisión de código y de las 11 vistas, sus stores, datos y componentes compartidos.
- Contraste, desbordes, familias tipográficas y tamaños menores a 9 px en 132
  combinaciones (11 rutas × 6 anchos × 2 temas).
- Prueba funcional del feed a 1440 px y 390 px: carga inicial, scroll, filtros,
  botón manual, estado final, `aria-live` y desborde horizontal.
- `impeccable detect` sobre `CommunityView.vue` y `data/social.ts`: sin avisos.
- No hay `PRODUCT.md` ni `DESIGN.md` en la raíz. El contexto de producto vive en
  `docs/PLAN-RED-SOCIAL.md` y el sistema visual en `docs/DISENO.md`.
- No se evaluó un backend porque no existe todavía. Los hallazgos de P0 son de
  arquitectura de producto, no fallos del frontend actual.

## 3. Lo que ya está a nivel

1. **Identidad no genérica.** Papel cálido, tinta verde, Bricolage + Instrument
   Serif + Geist Mono, sellos, coordenadas y trazos topográficos. No se confunde con
   una plantilla.
2. **Tema oscuro completo.** No es una inversión automática: los tokens cambian y las
   ilustraciones de paleta fija se tratan como láminas de papel.
3. **Accesibilidad de base.** Foco visible, enlace de salto, `prefers-reduced-motion`,
   contraste AA corregido, iconos decorativos con `aria-hidden`, barra inferior con
   espacio seguro y foco al contenido tras navegar.
4. **Rendimiento cuidado.** La portada y las fichas no arrastran MapLibre; el mapa va
   en un chunk de 292 kB gzip bajo demanda. El resto de la app se reparte por rutas.
5. **Contenido con criterio.** Las rutas, los lugares y las entradas tienen voz local,
   datos coherentes y advertencias reales. No hay texto de relleno.
6. **Interacción social completa en local.** Útil con topes, guardar, seguir, comentar,
   confirmar reportes, notificaciones, liga, retos, rangos y ascenso de rango.

## 4. Mapa de madurez

| Dimensión | Estado | Lectura |
| --- | --- | --- |
| Identidad y sistema visual | Sólido | Paleta, tipos y motivos consistentes; documentados. |
| Responsive y temas | Sólido | 320–1440 px sin desbordes; claro/oscuro verificados. |
| Accesibilidad | En progreso | Base buena; faltan foco atrapado y errores de formulario. |
| Feed y contenido social | En progreso | Feed infinito y 22 entradas; falta backend y búsqueda. |
| Confianza y moderación | Ausente | No hay reporte de abuso, bloqueo ni cola de moderación. |
| Offline real | En progreso | PWA y store local; falta cola de publicación y sync. |
| Datos y persistencia | Simulado | `localStorage`; sin cuentas, sin multi-dispositivo. |
| Analítica y operación | Ausente | Sin eventos, sin monitoreo de errores, sin panel. |

## 5. Hallazgos priorizados

### P0 · Sin esto no hay red social real

| ID | Hallazgo | Evidencia | Qué hacer |
| --- | --- | --- | --- |
| P0-1 | Todo el estado social vive en `localStorage` (`native.social.v2`) y se pierde al limpiar el navegador. No hay cuentas ni multi-dispositivo. | `src/stores/social.ts` | Supabase Auth + tablas del plan §8, RLS y migración del estado local. |
| P0-2 | No existe moderación de personas ni de contenido: no se puede reportar una publicación por abuso, bloquear o silenciar a alguien. El “reporte” actual es estado del sendero. | `PostReport` en `types/social.ts`; no hay acciones de bloqueo | Reporte con motivo, cola de moderación, block/mute y registro de decisiones. |
| P0-3 | La promesa “funciona en el monte” no se cumple al publicar: no hay cola offline, reintentos ni borradores persistentes. | `ComposeView.vue` publica contra el store; no hay `navigator.onLine` | Outbox en IndexedDB, reintento al reconectar, borrador local y aviso discreto. |
| P0-4 | Privacidad incompleta: no hay exportación/borrado de datos sociales, ni política visible de ubicación y EXIF. | El cuaderno exporta rutas/notas, no el perfil social | Exportar y borrar cuenta, fijar vereda en vez de punto exacto y probar que la compresión elimina EXIF. |

### P1 · Huecos que se notan en la primera semana

| ID | Hallazgo | Evidencia | Qué hacer |
| --- | --- | --- | --- |
| P1-1 | No se puede buscar personas, entradas ni etiquetas. Los `#tags` son texto plano. | `PostCard.vue` pinta `post.tags` como `<li>` | Buscador global, etiquetas navegables y filtro por lugar/ruta. |
| P1-2 | No se puede editar ni borrar una publicación o un comentario. | El store solo crea; no hay `updatePost`/`deletePost` | Edición con historial, borrado suave y confirmación accesible. |
| P1-3 | El feed “Para ti” es cronológico puro: el nombre promete personalización que no existe. | `stores/social.ts`, `feedPosts` | Renombrar a “Reciente” o implementar ranking explicable (siguiendo, cercanía, utilidad). |
| P1-4 | El hero móvil ocupa casi la primera pantalla; la primera entrada queda por debajo del pliegue. | Captura 390 px: feed inicia cerca de 800 px | Versión compacta del hero en móvil o masthead reducido para usuarios recurrentes. |
| P1-5 | Los errores del compositor son un mensaje global, no están asociados a los campos. | `ComposeView.vue`: un `error` único con `role="alert"` | `aria-invalid`, `aria-describedby`, resumen de errores y foco en el primer campo. |
| P1-6 | El modal de ascenso no atrapa el foco ni lo devuelve al elemento que lo abrió. | `RankUpModal.vue` enfoca el botón de cierre, sin trap | Focus trap, `inert` en el fondo y restauración de foco. |
| P1-7 | Las notificaciones son un desplegable de 7 elementos; no hay centro, agrupación ni “marcar como no leída”. | `SiteHeader.vue` y `SocialNotification` | Página `/notificaciones`, agrupación por tipo y preferencias. |
| P1-8 | Los comentarios son de un solo nivel y no hay respuestas ni menciones. | `PostView.vue` | Hilos de un nivel, `@menciones` y notificación asociada. |

### P2 · Siguiente iteración

| ID | Hallazgo | Evidencia | Qué hacer |
| --- | --- | --- | --- |
| P2-1 | El feed renderiza todas las entradas visibles. Con 22 no pesa; con 500 sí. | `CommunityView.vue` | Virtualización o paginación por cursor del servidor a partir de ~100. |
| P2-2 | Las fotos se guardan como data URLs en `localStorage`; al llenarse, el store publica sin fotos. | `storageFull`, `withoutPhotos` en `stores/social.ts` | IndexedDB para borradores y storage de objetos para lo publicado. |
| P2-3 | La liga reinicia con la zona horaria del dispositivo, no con `America/Bogota`. | `nextMonthStart` en `utils/time.ts` | Calcular el corte con zona explícita y probarlo en CI. |
| P2-4 | El mapa de producción sigue dependiendo de OpenTopoMap, pensado para desarrollo. | `README.md` | Proveedor con SLA, atribución y presupuesto de teselas. |
| P2-5 | El contenido social no se indexa ni tiene metadatos propios. | `usePageMeta` solo en vistas; sin OG por entrada | OG dinámico, `DiscussionForumPosting` y sitemap de entradas públicas. |
| P2-6 | No hay analítica de producto ni monitoreo de errores. | No hay SDK ni eventos | Eventos mínimos (feed, publicación, útil, guardado, reporte) y Sentry. |

### P3 · Detalles de oficio

| ID | Hallazgo | Evidencia | Qué hacer |
| --- | --- | --- | --- |
| P3-1 | El suelo tipográfico de 9 px es fiel a la marca, pero es frágil para personas mayores o pantallas densas. | Microtipografía en toda la app | Mantenerlo solo en etiquetas cortas y nunca en texto esencial; ofrecer escala de lectura. |
| P3-2 | El contador del feed dice “5 de 22” sin contexto accesible. | `CommunityView.vue` | Añadir `aria-label="Mostrando 5 de 22 entradas"`. |
| P3-3 | El estado vacío del feed no distingue “no hay entradas” de “tu filtro no tiene entradas”. | `s-empty` único | Copia y acción específicas por filtro. |
| P3-4 | El enlace “Volver al inicio del feed” es un ancla dentro del mismo bloque; no devuelve el foco. | `feed-end` | Convertirlo en botón que hace scroll y enfoca el primer encabezado del feed. |

## 6. Lectura pantalla por pantalla

| Pantalla | Fortaleza | Carencia principal |
| --- | --- | --- |
| Portada `/` | Composición editorial, arte propio, jerarquía clara. | El buscador y el mapa no compiten con la narrativa; falta un acceso más directo a “cerca de mí”. |
| Ficha de ruta | Elevación, paradas, mapa y datos útiles. | No hay estado del sendero en vivo ni reportes recientes visibles arriba. |
| Mapa `/mapa` | Filtros, geolocalización y fichas. | Teclado y lectores de pantalla dependen del canvas; falta lista alternativa de resultados. |
| Comunidad | Feed, filtros, rail y compositor rápido. | Hero largo en móvil; búsqueda y etiquetas ausentes. |
| Entrada `/comunidad/:id` | Relato, fotos, reacciones y conversación. | Sin edición, borrado ni respuestas; el reporte de abuso no existe. |
| Publicar | Tipos, ruta/lugar, fotos comprimidas y vista previa. | Sin borrador automático ni cola offline; errores globales. |
| Liga | Podio, tabla y retos con progreso. | Sin histórico de temporadas ni explicación del cálculo a la vista. |
| Rangos | Ocho niveles, recompensas y progreso. | Las recompensas físicas siguen siendo una promesa sin convenio. |
| Perfil | Identidad, estadísticas, insignias y publicaciones. | Sin seguidores/seguidos ni edición de portada. |
| Cuaderno | Guardados, notas y exportación JSON. | No exporta ni borra el perfil social. |
| 404 | Voz de marca y salida clara. | Sin búsqueda directa. |

## 7. Comunidad: el feed infinito

### Qué había

El feed renderizaba `social.feedPosts` completo. Con 12 entradas no había problema,
pero el patrón no escalaba y no se sentía como una red social: todo aparecía de golpe,
sin estados de carga ni de final.

### Qué se implementó

- **Paginación en cliente** de 5 entradas por página sobre `social.feedPosts`.
- **`IntersectionObserver`** con `rootMargin: 480px`: la siguiente página entra antes
  de que el usuario vea el final, sin saltos.
- **Carga con estado real**: esqueleto de dos tarjetas, puntos de “trocha” animados y
  etiqueta “Cargando más del monte…”; respeta `prefers-reduced-motion`.
- **Botón de respaldo** “Cargar más entradas” y contador de lo que falta, para cuando
  el observer no está disponible o el usuario prefiere control manual.
- **Estado final** “Estás al día. 22 entradas leídas.” con enlace de vuelta al inicio.
- **Reinicio al cambiar de filtro**: vuelve a 5 entradas, cancela cargas pendientes y
  recoloca el observer.
- **Accesibilidad**: `aria-busy` en el feed, `role="status"` en la carga y región
  `aria-live="polite"` que anuncia cuántas entradas se añadieron.
- **Contenido**: 10 entradas nuevas (`p13`–`p22`) con autores, rutas, lugares, fotos,
  comentarios y reportes coherentes. Total: 22 entradas, cinco páginas.
- **Filtros honestos**: el grupo de pestañas pasó de `role="tablist"` incompleto a
  `role="group"` con `aria-pressed`, que describe mejor lo que hace.

### Verificación

| Caso | Resultado |
| --- | --- |
| 1440 px, inicio | 5 tarjetas, contador “5 de 22”, sin desborde. |
| 1440 px, scroll hasta el final | 22 tarjetas, estado final, `aria-live` correcto. |
| 390 px, inicio | 5 tarjetas, sin desborde horizontal. |
| 390 px, scroll hasta el final | 22 tarjetas, estado final. |
| Filtro “Salidas” | reinicia a “5 de 10” y permite cargar las 10. |
| Botón manual | carga las 5 restantes y anuncia “Se cargaron 5 entradas más”. |
| Tema oscuro | mismos estados y contraste; sin desbordes. |

### Lo que sigue

1. **Paginación por cursor en servidor** (`created_at`, `id`) con el mismo contrato de
   UI; el cliente no debe saber si la fuente es local o remota.
2. **Actualización en vivo** de entradas nuevas mediante Supabase Realtime y una
   píldora “Nuevas entradas” en lugar de insertar contenido bajo el scroll.
3. **Virtualización** cuando el feed visible pase de ~100 tarjetas.
4. **Ranking explicable** si “Para ti” va a seguir llamándose así.
5. **Filtros guardados** (“cerca de mí”, “reportes sin resolver”, “con fotos”).

## 8. Accesibilidad WCAG 2.2 AA

Fortalezas actuales:

- Contraste AA corregido en los 132 barridos; los avisos restantes del escáner son
  falsos positivos de degradados y `color(srgb …)`.
- Foco visible, enlace de salto, `main` enfocable y foco al contenido tras navegar.
- `prefers-reduced-motion` respetado en animaciones y en el nuevo cargador.
- Iconos decorativos fuera del árbol accesible; botones con nombre.
- Barra inferior móvil con `env(safe-area-inset-bottom)` y espacio reservado.

Brechas que conviene cerrar:

1. **Foco en modales** (P1-6): trap y restauración.
2. **Errores de formulario** (P1-5): asociación campo–error y foco guiado.
3. **Mapa**: ofrecer una lista de resultados equivalente y navegable por teclado.
4. **Menús**: el desplegable de notificaciones y el menú móvil deben devolver el foco
   y cerrarse con `Escape` (el menú móvil ya lo hace; verificar notificaciones).
5. **Microtipografía**: 9 px es el suelo de la marca, pero no debe cargar información
   que no esté repetida en un tamaño mayor.
6. **Estados vacíos**: distinguir ausencia real de ausencia por filtro.

## 9. Rendimiento, PWA y offline

- Chunk principal: **35.3 kB gzip**; `ExploreView` 12.5 kB; `RouteView` 6.8 kB;
  `maplibre` 292.5 kB gzip bajo demanda.
- El service worker precachea 68 recursos (2.6 MB). La app abre sin red.
- El store local permite leer y navegar sin conexión, pero **publicar no espera**:
  si el usuario pulsa “Publicar” sin señal, la entrada no se encola. Es el hueco P0-3.
- Las fotos comprimidas en cliente evitan subir originales, pero terminan en
  `localStorage`. Con muchas imágenes se llena la cuota y el store cae a publicar sin
  fotos. Migrar a IndexedDB/objeto remoto es P2-2.
- Las teselas de OpenTopoMap no son un proveedor de producción.

## 10. Contenido, confianza y tono

La voz es el activo más difícil de copiar: “el territorio se cuenta entre todos”,
“estás al día”, “cargando más del monte”. Conviene protegerla con reglas:

- No introducir copy genérico de red social (“me gusta”, “tendencias”, “influencers”).
- Los números siempre con contexto (huellas, km, desnivel), nunca como vanidad.
- Los reportes deben caducar o pedir reconfirmación; la fecha visible es parte de la
  confianza.
- La moderación debe ser explicable y apelable. Un reporte falso resta huellas según el
  plan, pero la sanción necesita revisión humana.
- Las recompensas físicas no deben prometerse hasta que existan convenios.

## 11. Hoja de ruta propuesta

### Sprint 1 · Cerrar la experiencia de feed (1 semana)

- Paginación por cursor y contrato de API.
- Píldora de “nuevas entradas” con Realtime.
- Buscador y etiquetas navegables.
- Edición y borrado de entradas y comentarios.
- Renombrar “Para ti” a “Reciente” o implementar ranking explicable.

### Sprint 2 · Confianza y accesibilidad (1–2 semanas)

- Reporte de abuso, bloqueo/silencio y cola de moderación.
- Focus trap y restauración en modales.
- Errores de formulario asociados y resumen accesible.
- Lista alternativa del mapa y navegación por teclado.
- Exportar y borrar datos sociales.

### Sprint 3 · Offline de verdad (2 semanas)

- Outbox en IndexedDB y reintentos.
- Borradores automáticos del compositor.
- Fotos en IndexedDB antes de subir; limpieza de EXIF verificada.
- Banda de estado de conexión y resolución de conflictos.

### Sprint 4 · Operación y crecimiento (2–3 semanas)

- Centro de notificaciones y preferencias.
- Histórico de ligas, grupos y quedadas.
- Analítica de producto y monitoreo de errores.
- OG dinámico, sitemap de entradas y `DiscussionForumPosting`.

## 12. Métricas que conviene instrumentar

- Activación: primer perfil completo, primera entrada publicada, primer “útil” recibido.
- Feed: impresiones por entrada, scroll depth, páginas cargadas, tiempo hasta el primer
  “útil” o comentario.
- Contenido: porcentaje de entradas con foto, ruta y relato; reportes confirmados.
- Retención: regreso a los 7 y 30 días; salidas por usuario/mes.
- Confianza: tiempo de primera respuesta a un reporte, reportes falsos, apelaciones.
- Offline: publicaciones encoladas, reintentos y fallos de sincronización.

## 13. Criterios de aceptación de esta entrega

- [x] El feed carga 5 entradas y suma páginas al acercarse al final.
- [x] Existe botón manual y estado final; no hay callejones sin salida.
- [x] Cambiar de filtro reinicia el bloque y no deja cargas pendientes.
- [x] La carga se anuncia a lectores de pantalla y respeta movimiento reducido.
- [x] 22 entradas con datos coherentes y cinco páginas reales.
- [x] Sin desbordes a 390 y 1440 px, en claro y oscuro.
- [x] `npm test` (48/48) y `npm run build` en verde.
- [x] `impeccable detect` sin avisos en los archivos tocados.

## 14. Riesgos y decisiones pendientes

| Riesgo | Mitigación |
| --- | --- |
| El feed local se percibe como producto terminado. | Señalizar “beta local” o mantener el foco en la fase A hasta el backend. |
| Moderación manual sin herramientas. | Cola, roles por rango y registro de decisiones antes de abrir registro. |
| Pérdida de datos al limpiar el navegador. | Aviso, exportación y migración a cuenta. |
| Recompensas físicas sin presupuesto. | Mantener “por canjear” y no prometer fechas. |
| Teselas sin SLA. | Proveedor comercial y plan de atribución. |
| Microtipografía de 9 px. | Escala de lectura y reservarla para etiquetas. |

Decisiones que siguen abiertas (plan §13): auth (magic link vs. Google), verificación
GPS/GPX, nombre definitivo de la moneda y alcance de la moderación automática.

## Anexo · Comandos de verificación

```bash
npm test
npm run build
node C:/Users/57320/AppData/Local/Temp/opencode/native-qa/feed-qa.cjs
node C:/Users/57320/AppData/Local/Temp/opencode/native-qa/p3-audit.cjs
.agents/skills/impeccable/scripts/impeccable.cmd detect rutas-santa-rosa/src/views/CommunityView.vue --json
```
