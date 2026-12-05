# NATIVE · Estudio: qué le falta al frontend para ser una red social que la gente use

> Fecha: diciembre de 2026.
> Pregunta del estudio: *revisar qué le hace falta al frontend para que sea una red
> social que le guste a las personas y la utilice.*
> Método: inventario completo del código social (rutas, vistas, stores, tipos, datos
> con archivo:línea), marco de bucles de engagement, guías UX de la skill
> `ui-ux-pro-max` (dominios `product` y `ux`) y benchmarks de referencia
> (Strava para GPS+social, Instagram para feed).
> Referencias: `docs/PLAN-RED-SOCIAL.md` (visión aprobada),
> `docs/ESTUDIO-FRONTEND.md` (estudio técnico-visual previo, 13-nov-2026).

---

## 1. Resumen ejecutivo

La base social de NATIVE es **sólida para una demostración**: feed infinito real,
reacciones con economía de puntos, comentarios, guardar, compartir, seguir, perfil
editable, notificaciones con badge, liga, retos, rangos y explorador social
(entradas/personas/etiquetas). Ninguna pantalla está vacía y los empty states tienen
CTA. Esto ya supera a la mayoría de prototipos.

Pero **una red social no la usan por tener botones: la usan por sus bucles**. El
inventario muestra que hoy cuatro de esos seis bucles están rotos o incompletados en
el frontend:

1. **Confianza prometida y no cumplida** — el compositor ofrece visibilidad
   «para seguidores» (`ComposeView.vue:551`) y el feed no la aplica
   (`stores/social.ts:290-303`). Quien la usa una vez descubre que su post «privado»
   lo ve todo el mundo: eso mata la red.
2. **El grafo no tiene caras** — `followers` es un número sin lista
   (`types/social.ts:42`), «quién dio Útil» no existe, y el feed no permite seguir
   desde la tarjeta. Sin grafo visible no hay sensación de red.
3. **«Para ti» no personaliza nada** (`stores/social.ts:290-303`): es orden
   cronológico con otro nombre. La pestaña principal del feed no hace lo que promete.
4. **La red y la guía están desconectadas** — `RouteView` no muestra entradas de esa
   ruta, el mapa no lleva a la comunidad, y la ficha de lugar no tiene acción social.
   Ese enlace es justamente el diferencial de NATIVE frente a Instagram o Strava, y
   hoy no existe.

**Veredicto:** el frontend tiene la carcasa de una red social, pero le faltan los
cierres de bucle que convierten una visita en hábito. Lo siguiente no es «más
diseño»: es **cerrar promesas, dar cara al grafo y conectar comunidad↔territorio**.

---

## 2. Marco: los 6 bucles de una red social que se usa

| # | Bucle | Pregunta que responde el usuario | Estado en NATIVE |
|---|-------|----------------------------------|------------------|
| 1 | **Identidad** | ¿Quién soy aquí? | 🟡 Perfil, rango e insignias ✓; sin sesión, avatar solo con iniciales |
| 2 | **Grafo** | ¿A quién sigo y quién me sigue? | 🔴 Número sin lista; seguir fuera del feed |
| 3 | **Publicar** | ¿Es fácil y se siente bien publicar? | 🟢 Compositor de 5 tipos, fotos, modal de ascenso |
| 4 | **Recompensa** | ¿Alguien respondió a lo mío? | 🟡 Útil/comentarios/notificaciones ✓; sin «quién», comentarios planos |
| 5 | **Descubrimiento** | ¿Encuentro gente y temas nuevos? | 🟡 Explorador ✓; «Para ti» y hashtags no funcionan |
| 6 | **Hábito** | ¿Vuelvo mañana? | 🟡 Liga/retos/rangos ✓; sin onboarding ni feed que cambie |

---

## 3. Brechas priorizadas

### P0 — Promesas rotas y grafo invisible (sin esto no es red social)

**P0.1 · Hacer cumplir la visibilidad «para seguidores»**
- *Evidencia:* se guarda (`stores/social.ts:675`) y se pinta la píldora
  (`PostCard.vue:168`), pero `feedPosts` no filtra por `visibility`
  (`stores/social.ts:290-303`); solo `/explorar` la respeta
  (`SocialExploreView.vue:48`).
- *Acción:* filtrar en `feedPosts` (y en «Para ti») por `visibility === 'publico' ||
  following.includes(authorId) || authorId === me`. Esfuerzo **S**.
- *Por qué primero:* es la única brecha que **destruye confianza**; una privacidad
  falsa es peor que no tener privacidad.

**P0.2 · Que «Para ti» signifique algo**
- *Evidencia:* `feedFilter === 'parati'` no filtra nada
  (`stores/social.ts:290-303`).
- *Acción implementada (S):* ranking por **conversación + recencia** — lo que
  más «Útil» y comentarios acumula, con preferencia por lo reciente (ventana de
  3 días). Es un orden distinto al cronológico y **estable**: seguir o dejar de
  seguir no reordena la lista bajo el cursor (la relevancia de la red la cubre
  la pestaña «Siguiendo»). Test `social.test.ts` cubre ambos criterios.
- La skill `ux` es explícita: las promesas de UI incumplidas son anti-patrón.

**P0.3 · Todo botón social responde de verdad**
- *Evidencia:* `/mapa` tiene 4 botones con toast simulado — «Entrar»
  (`ExploreView.vue:104-106, 267`), «Proponer un lugar» (108-110, 323), «Ver
  detalle» de la ficha (112-114, 411) y «Compartir lugar» (116-118, 410). Es el único
  lugar de la app con toasts «próximamente».
- *Acción:* «Ver detalle» debe navegar a la ruta/lugar (ya existe la data), «Compartir»
  debe usar `navigator.share` como en `PostView.vue:147-160`, «Proponer» puede abrir
  el compositor en modo sugerencia. «Entrar» abre el flujo de registro (P1.1). **S-M**.
- *Guía UX:* *Submit Feedback* (severidad **High**) y *Success Feedback* — «el botón
  que no responde» es la queja número uno de las apps que no enganchan.

**P0.4 · Dar cara a los números (prueba social legible)**
- *Evidencia:* `followers` es un entero sin lista de quiénes
  (`types/social.ts:42`); el contador «Útil» no dice quién (`PostCard.vue:256-267`);
  no existe «X personas dieron Útil».
- *Acción:* en `/perfil`, pestañas **Siguiendo / Seguidores** (lista con avatar,
  nombre, botón seguir); en la ficha del post, popover «Le sirvió a…» con los
  primeros avatares. **M**.
- *Por qué:* los números sin rostro no generan pertenencia; con rostro generan
  competencia amistosa (efecto liga ya presente en `/liga`).

### P1 — Engagement: por qué vuelven

**P1.1 · Registro/login mínimo (aunque sea local)**
- *Evidencia:* no hay sesión en toda la app; usuario fijo `CURRENT_USER_ID = 'me'`
  (`data/social.ts:5`); «Entrar» solo avisa (`ExploreView.vue:104-106`).
- *Acción:* flujo de crear perfil (nombre, handle, bio — ya validados en
  `stores/social.ts:735-752`) que convierta al visitante en «yo» real, con guardado
  en `localStorage` y opción de saltar (guía UX *User Freedom*: **nunca** tour
  obligatorio). **M**. Sin esto, «seguir» y «notificaciones» no tienen sujeto.

**P1.2 · Botón «Seguir» en el feed**
- *Evidencia:* `PostCard` solo ofrece Útil/Comentar/Guardar/Compartir
  (`PostCard.vue:255-289`); seguir exige abrir la ficha o el perfil.
- *Acción:* chip «Seguir» en la cabecera de la tarjeta (junto al avatar), estado
  «Siguiendo» persistente. **S**. Es la interacción más barata del grafo y la que
  alimenta la pestaña «Siguiendo».

**P1.3 · Comentarios de segunda generación**
- *Evidencia:* `PostComment` es plano (`types/social.ts:55-60`), sin respuestas, sin
  reacciones, sin borrar, se insertan al final (`stores/social.ts:597`).
- *Acción:* respuestas de un nivel, orden «Recientes / Mejores», borrar lo propio,
  contador de respuestas en el preview del feed. **M-L**.
- *Por qué:* los comentarios son el bucle de retención #1 después del like; un hilo
  plano se siente como un libro de visitas, no como una conversación.

**P1.4 · Hashtags navegables (deep linking)**
- *Evidencia:* `#tag` se renderiza como `<li>` sin enlace en el feed y la ficha
  (`PostCard.vue:251-253`, `PostView.vue:367-369`); solo `/explorar` filtra por
  etiquetas (`SocialExploreView.vue:192-214`).
- *Acción:* cada tag enlaza a `/explorar?tag=x` (aplicar el query al montar) y el
  explorador lee la URL. **S**. Guía UX *Deep Linking*: el estado vive en la URL para
  poder compartirlo.

**P1.5 · Conectar la red con la guía (el diferencial)**
- *Evidencia:* `RouteView` no muestra posts de su ruta (solo el texto «Verificada por
  la comunidad», `RouteView.vue:226`); `PlaceCard`/`SelectedPlaceCard` no tienen
  ninguna acción social; el enlace inverso post→ruta existe (`PostCard.vue:166`) pero
  no ruta→post.
- *Acción, en orden de valor:*
  1. En `/rutas/:slug`: sección **«Bitácora de la ruta»** (posts con ese `routeId`,
    3 primeros + «Ver todas») y botón **«Publicar sobre esta ruta»** que abre
     `/publicar?ruta=slug`. **M**.
  2. En la ficha del lugar seleccionado: contador «N entradas aquí» que abre el feed
     filtrado. **S**.
  3. En `/comunidad`: rail «Cerca de ti» con posts de rutas guardadas en el Cuaderno.
     **S**.
- *Por qué:* es lo que Instagram/Strava no pueden copiar fácilmente: **cada entrada
  nace atada al territorio** (principio 2 del plan aprobado). Hoy ese circuito está
  roto a la mitad.

**P1.6 · Notificaciones como centro, no como desplegable**
- *Evidencia:* solo 7 visibles y 40 guardadas en el panel de la cabecera
  (`SiteHeader.vue:150-200`); no hay página de historial; el tipo `follow` existe en
  `SocialNotification` (`types/social.ts:120-127`) pero solo llega por semilla;
  `pushNotification` se dispara en publicar/rango/comentar/reto
  (`stores/social.ts:710-716, 718-724, 608-614, 764-775`) — **nunca por seguir**.
- *Acción:* ruta `/notificaciones` con lista paginada y «marcar leídas» (la lógica ya
  existe: `stores/social.ts:789-796`); generar notificación `follow` en
  `toggleFollow`; mantener el `href` para deep-link (ya se soporta). **M**.

**P1.7 · Onboarding social de 3 pasos**
- *Evidencia:* no hay flujo de bienvenida; el feed vacío solo dice «Publica tu
  primera entrada» (`CommunityView.vue:245-253`); el plan aprobado ya diseñó
  «3 misiones de bienvenida» (`PLAN-RED-SOCIAL.md` §4.1) y no se implementó.
- *Acción:* al registrarse — elige 3 personas sugeridas (del explorador), su primera
  ruta favorita, y un compositor pre-llenado con esa ruta; todo saltable. **M**.
- *Por qué:* activación = «sigue a 3 + publica 1»; sin eso el feed «Siguiendo» está
  vacío y el usuario no vuelve.

### P2 — Madurez y hábito

| # | Brecha | Evidencia | Acción | Esfuerzo |
|---|--------|-----------|--------|----------|
| P2.1 | No se puede editar/borrar entradas | `addPost` existe (`stores/social.ts:619-733`), no hay update/delete | CRUD básico con confirmación | M |
| P2.2 | Moderación mínima | confirmación cooperativa de reporte sí (`stores/social.ts:528-544`), pero sin denunciar post/usuario ni cola | Botón «Reportar» + vista de cola para rangos altos (plan §principio 4) | M |
| P2.3 | Avatar sin foto | `UserAvatar.vue:15-27` (solo iniciales) | Subir/recortar foto, comprimir a WebP (skill: *Image Optimization*) | M |
| P2.4 | Fotos en `localStorage` base64 con pérdida silenciosa | `stores/social.ts:246-261` (cuota llena → aviso, fotos caen) | Migrar a IndexedDB; aviso honesto antes de perder | M |
| P2.5 | Sin repost ni menciones | grep: 0 | «Compartir en mi bitácora» (repost con crédito) y `@usuario` enlazable | L |
| P2.6 | Perfil pobre en grafía social | sin lista de seguidores, sin rutas favoritas públicas | Pestañas de grafía + «Rutas que hice» (usa `routeId`) | M |
| P2.7 | Compartir fuera no previsualiza | `navigator.share` sin meta OG | Meta tags dinámicos (requiere SSR/prerender — anotar como fase backend) | L |
| P2.8 | Sin cola offline de publicaciones | plan principio 5 («funciona en el monte»); hoy todo es síncrono-local | Fila de borradores con «pendiente de sincronizar» (UI ya posible) | L |

---

## 4. Qué NO falta (no tocar)

Para no perder el foco — esto ya está y funciona bien:

- ✅ Feed infinito con `IntersectionObserver`, skeleton, `aria-live` y estado final
  honesto (`CommunityView.vue:93-107, 213-253`).
- ✅ Economía de huellas con anti-abuso (tope de Útil por post, no auto-recompensa:
  `stores/social.ts:494-525`).
- ✅ Gamificación con consecuencias: liga mensual, retos reclamables, rangos con
  recompensas (`LeagueView`, `ChallengeCard`, `RanksView`).
- ✅ Empty states con CTA en todas las vistas (guía UX *Empty States*).
- ✅ Navegación: bottom nav con 5 destinos y FAB central (`SocialNav.vue`), ≤5 ✓.
- ✅ Compartir nativo con fallback a portapapeles (`PostView.vue:147-160`).
- ✅ Explorador social con búsqueda normalizada, personas y etiquetas.
- ✅ Persistencia local con guardado diferido y manejo de cuota (`stores/social.ts:240-272`).

---

## 5. Plan de ataque sugerido (3 fases)

### Fase A — «Que no mienta» (≈1-2 días)
> Sin backend, todo local. Cierra las promesas rotas.

1. ✅ P0.1 filtrar `visibility` en el feed. **S**
2. ✅ P0.2 «Para ti» con ranking mínimo (conversación + recencia, estable). **S**
3. ✅ P0.3 reemplazar los 4 toasts simulados de `/mapa` por acciones reales. **S-M**
4. ✅ P1.4 hashtags clicables → `/explorar?tag=`. **S**
5. ✅ P1.2 botón «Seguir» en `PostCard`. **S**
6. ✅ Test unitario nuevo: `src/stores/social.test.ts` (visibilidad + ranking).

**Criterio de salida:** ningún botón promete algo que no hace; QA 48/48 + `vue-tsc`.

### Fase B — «Que tenga cara» (≈3-5 días)
1. ✅ P1.1 registro local de perfil (saltable). Se cierra desde el perfil
   editable («Entrar» del mapa) o con la bienvenida; guardar el perfil
   acredita el onboarding.
2. ✅ P0.4 listas de seguidores/siguiendo + «Le sirvió a…». Pestaña
   «Gente» en el perfil (quién sigo / me siguen, con botón de seguimiento)
   y avatares de quienes marcaron útil en la ficha. El contador de mi
   perfil se sincroniza con la lista real (no miente).
3. ✅ P1.6 página `/notificaciones` + notificación al seguir. Filtros
   Todas/Sin leer, marcar leídas, estado vacío honesto y enlace desde el
   dropdown de la campana; seguir genera notificación con atajo al perfil.
4. ✅ P1.7 onboarding de 3 pasos (`/bienvenida`): perfil → ruta favorita
   (se guarda en el cuaderno) → misiones de bienvenida (guardar ruta,
   registrar salida, comentar), +15 huellas, saltable con «Explorar
   primero». Banner discreto en `/comunidad` hasta que se complete.
5. ✅ P2.1 editar/borrar entradas. Editor inline (titular, relato,
   etiquetas, visibilidad) y borrado en dos pasos con aviso de
   irreversibilidad; ambas acciones dejan notificación.

**Criterio de salida:** un visitante puede registrarse, seguir, recibir respuesta y
volver al día siguiente con algo nuevo que ver. ✓ QA: `vue-tsc`, 53/53,
build OK, navegador sin errores y sin desbordes (390/1090/1440).

### Fase C — «Que se una a la guía» (≈1 semana)
1. ✅ P1.5 bitácora en `RouteView` + «Publicar sobre esta ruta» (`/publicar?ruta=slug`
   preselecciona la ruta) + entradas en la ficha del lugar (contador «N entradas aquí»
   → `/comunidad?lugar=`). Chip de ámbito en `/comunidad?ruta=`/`?lugar=` con
   «Quitar filtro» y rail «Cerca de ti» con las rutas del Cuaderno.
2. ✅ P1.3 comentarios con respuestas de un nivel (responder a una respuesta
   vuelve al hilo principal), orden Recientes/Mejores y borrado propio en dos
   pasos; al borrar un hilo sus respuestas suben en lugar de perderse.
3. ✅ P2.2 moderación básica. Botón «Reportar» con motivo en un toque (entradas
   y perfiles), cola `/moderacion` con estados (en cola / oculta / descartada),
   acciones Ocultar/Descartar/Restaurar y puerta por rango (índice ≥ 2); enlace
   desde `/rangos` y notificación a quien reporta y a quien es ocultado.
4. ✅ P2.4 fotos en IndexedDB (`src/lib/photos-db.ts`). El estado en memoria
   conserva la foto; en localStorage solo viaja el texto, así la cuota no se
   llena con base64. Al cargar se vuelven a unir; si no hay IndexedDB sigue
   funcionando como antes. Reinicio del demo limpia el almacén.
5. ✅ P2.3 avatar con foto. `SocialUser.avatarSrc` + subida desde la edición de
   perfil con `compressImage(file, 320, 0.78)` (se recorta en el dispositivo),
   «Cambiar foto»/«Quitar foto» y persistencia en IndexedDB. `UserAvatar` pinta
   la foto si existe y la inicial si no.

**Criterio de salida:** el circuito **ruta → entrada → comunidad → ruta** cierra en
ambos sentidos; es la historia que no pueden copiar Instagram ni Strava. ✓ QA:
`vue-tsc`, 64/64, build OK, navegador sin errores y sin desbordes (390/1440,
claro y oscuro) — bitácora, preselección de ruta, filtros de feed, respuestas,
cola de moderación con puerta, fotos en IndexedDB y avatar recargados en el
navegador.

---

## 6. Cómo sabremos que «le gusta y la usan»

Instrumentar en el frontend (aunque sea con `localStorage`/consola al principio):

| Métrica | Objetivo mínimo | Mide |
|---|---|---|
| Activación | ≥40 % de visitantes registra perfil y sigue a 3 personas | onboarding (Fase B) |
| Publicación | ≥25 % publica su primera entrada en la primera semana | bucle 3 |
| Retención D7 | ≥20 % vuelve al feed en 7 días | hábito (bucle 6) |
| Respuesta | ≥50 % de las entradas recibe Útil o comentario en 48 h | bucle 4 |
| Grafo | ratio seguidores/siguiendo > 0,5 entre usuarios activos | bucle 2 |
| Circuito territorio | ≥30 % de las entradas lleva ruta o lugar adjunto | diferencial NATIVE |

---

## 7. Conclusión

El frontend de NATIVE **ya parece** una red social: se ve, se navega y tiene
economía propia. Lo que le falta para **ser** una y que la gente la use no es
estética — es cerrar las promesas (privacidad, «Para ti», botones), dar cara a las
relaciones (seguir, listas, quién reacciona) y **soldar la comunidad al mapa**, que
es el único terreno donde NATIVE juega con ventaja.

Orden recomendado: **Fase A esta semana** (son cambios pequeños y de alto efecto
inmediato), luego B, luego C.
