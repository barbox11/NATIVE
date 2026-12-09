# NATIVE · Plan de backend

> Documento de arquitectura para pasar NATIVE de demo local (localStorage) a
> producto con cuentas reales. Elaborado por el agente **DEV** a partir de la
> lectura del código y de investigación web.
> **Fecha de consulta de precios y límites: 7 de diciembre de 2026** (fuentes
> oficiales citadas en cada caso; los precios cambian — verificar antes de
> contratar).

---

## 1. Estado actual (inventario)

### 1.1 Cómo se persiste hoy

NATIVE es una SPA Vue 3 + Vite + Pinia **sin ninguna llamada de red de datos**:
no hay `fetch`/axios para datos en `src/` (el único uso de `import.meta.env` es
`VITE_SITE_URL` en `src/composables/usePageMeta.ts:20`). Todo el estado vive en
el navegador:

| Almacén | Clave | Contenido | Guardado | Archivo |
|---|---|---|---|---|
| localStorage | `native.social.v2` | Estado social completo (texto) | debounce 240 ms | `src/stores/social.ts:36`, `src/stores/social.ts:393-401` |
| localStorage | `native.social.v1` | Legado: se migra a v2 al leer | — | `src/stores/social.ts:37`, `src/stores/social.ts:189-207` |
| localStorage | `native.cuaderno.v1` | Rutas/lugares guardados y notas | debounce 220 ms | `src/stores/cuaderno.ts:7-8`, `src/stores/cuaderno.ts:85-93` |
| localStorage | `native.guides.v1` | Solicitud de aval de guía (borrador) | debounce 200 ms | `src/stores/guides.ts:10-11`, `src/stores/guides.ts:88-102` |
| localStorage | `native-theme` | Tema claro/oscuro | al alternar | `src/composables/useTheme.ts:5` |
| IndexedDB `native-photos` | por id de foto | Fotos de entradas y avatares (data URL JPEG) | en `persist()` | `src/lib/photos-db.ts:11-13`, `src/stores/social.ts:323-341` |

Mecánicas relevantes del store social:

- **Migración y normalización defensiva** al leer: si el JSON no es válido vuelve
  a la demo vacía; si falta un campo se rellena con semillas
  (`normalizeUsers`, `normalizePosts`, `mergeSeedPosts` —
  `src/stores/social.ts:88-148`). Los seeds se **re-insertan** si faltan, así que
  el feed nunca queda vacío (`src/stores/social.ts:141-148`).
- **Fotos fuera de localStorage**: `textOnly()` elimina del JSON las fotos que ya
  están confirmadas en IndexedDB (`persistedPhotos`), para no llenar la cuota;
  `hydratePhotos()` las vuelve a unir al cargar (`src/stores/social.ts:296-311`,
  `src/stores/social.ts:364-391`). Si no hay IndexedDB, la foto viaja en el
  estado como antes.
- **Cuota llena**: si el texto no cabe, se reintenta sin fotos y se enciende
  `storageFull` (aviso honesto) (`src/stores/social.ts:313-362`).
- **Liga mensual**: `ensureMonth()` reinicia `monthlyHuellas` y los retos si
  cambió el mes, con la zona horaria **local del dispositivo**
  (`src/stores/social.ts:173-187`). El corte en `America/Bogota` es un pendiente
  conocido (`docs/ESTUDIO-FRONTEND.md:104`).
- **Modo demo**: `resetDemo()` vacía el estado y limpia IndexedDB
  (`src/stores/social.ts:1252-1260`).

### 1.2 Entidades que existen hoy

| # | Entidad | Tipo | Definición | Origen de datos |
|---|---|---|---|---|
| 1 | Usuario/perfil (`SocialUser`) | Contenido de usuario | `src/types/social.ts:26-49` (huellas, monthlyHuellas, avatar, stats, `favoriteRouteId`) | 9 semillas en `src/data/social.ts:20-138` + `updateProfile`/`setAvatar` |
| 2 | Entrada (`Post`) | Contenido de usuario | `src/types/social.ts:81-113`: 5 tipos (`salida`, `hallazgo`, `reporte`, `pregunta`, `nota`), fotos, tags, visibilidad, `hidden` | 23 semillas `src/data/social.ts:140-815` + `addPost` (`src/stores/social.ts:859-973`) |
| 3 | Comentario (`PostComment`) | Contenido de usuario | `src/types/social.ts:59-66` (hilo de 1 nivel con `parentId`) | `addComment` (`src/stores/social.ts:804-839`) |
| 4 | Reacción «Útil» | Contenido de usuario | Arrays `useful`/`usefulPoints`/`usefulAwarded` dentro del post (`src/types/social.ts:95-99`) | `toggleUseful` con tope 20 (`src/stores/social.ts:708-739`) |
| 5 | Guardados (`savedBy`) | Contenido de usuario | dentro del post | `toggleSave` (`src/stores/social.ts:764-770`) |
| 6 | Seguimientos | Grafo | `following[]` y `followers[]` en el estado (`src/stores/social.ts:50-53`) + contador `followers` por usuario | `toggleFollow` (`src/stores/social.ts:679-698`) |
| 7 | Notificación (`SocialNotification`) | Contenido de usuario | `src/types/social.ts:128-135` (6 tipos, máx. 40 guardadas) | `pushNotification` (`src/stores/social.ts:772-784`) |
| 8 | Reto (`Challenge`) | Gamificación (semi-catálogo) | `src/types/social.ts:115-126` | 4 semillas `src/data/social.ts:817-866` + progreso en `addPost` |
| 9 | Liga (`leagueMonth`, `monthlyHuellas`) | Gamificación | estado + perfiles | `ensureMonth`, leaderboards (`src/stores/social.ts:506-516`) |
| 10 | Rango + recompensas | **Catálogo público** | 8 rangos `src/data/ranks.ts:52` (test: `src/data/ranks.test.ts:5`) | solo lectura; se deriva de `huellas` |
| 11 | Economía de huellas (`PointRule`) | **Catálogo público** | `src/lib/points.ts:12-83` (reglas visibles) + `scorePost` (`src/lib/points.ts:121-165`) | cálculo **en cliente** hoy |
| 12 | Moderación (`ModerationReport`) | **Moderación** | `src/types/social.ts:141-151` (denuncias) + `hidden` en el post | cola en `src/stores/social.ts:1069-1175`; puerta: rango índice ≥ 2 (`:1074`) |
| 13 | Solicitud de aval (`GuideApplication`) | **Credencial/aval** | `src/types/guides.ts:11-34` (RNT, tarjeta profesional, REPSE, RUIA, póliza…); id fijo `NAT-2026-0001` (`src/stores/guides.ts:25`) | store `native.guides.v1`; estados `borrador → en_revision → avalado/rechazado/vencido` (`src/stores/guides.ts:75-82`) |
| 14 | Guía en una salida (`PostGuide`) | **Credencial** | `src/types/social.ts:75-79` con `credentialId` (`NAT-2026-0184` en la semilla `src/data/social.ts:811`) | dato denormalizado dentro del post |
| 15 | Catálogo de rutas | **Público catálogo** | 7 rutas fijas (`src/data/routes.ts`; test `src/data/routes.test.ts:9` exige exactamente 7) | TS embebido |
| 16 | Catálogo de lugares | **Público catálogo** | 17 lugares (`src/data/places.ts:7`) | TS embebido |
| 17 | Áreas protegidas | **Público catálogo** (con aviso legal) | PNN Los Nevados + requisitos de guianza (`src/data/protected-areas.ts:74-113`, `:122-152`), perímetro **simplificado y no oficial** (`:54-84`) | TS embebido |
| 18 | Estados de reporte de sendero | **Catálogo público** | 6 estados con severidad (`src/data/reports.ts:15-76`; test `src/data/reports.test.ts:5`) | TS embebido |
| 19 | Notas del cuaderno | Contenido de usuario | `notes: Record<'route:id' \| 'place:id', string>` (máx. 600 caracteres) + listas de guardados (`src/stores/cuaderno.ts:10-15`, `:149-154`) | `native.cuaderno.v1` |
| 20 | Fotos | Contenido de usuario | JPEG comprimido en cliente: entradas 1280 px / calidad 0.72 con EXIF eliminado (`src/utils/image.ts:27-57`), avatar 320 px con tope de 400 KB (`src/stores/social.ts:998-1012`) | IndexedDB `native-photos` |
| 21 | Onboarding | Estado de usuario | flag `onboarded` + 15 huellas una sola vez (`src/stores/social.ts:1181-1198`) | dentro de `native.social.v2` |
| 22 | Tema | Preferencia local | `native-theme` | `src/composables/useTheme.ts` |

**Total: ~22 entidades/tipos**, de las cuales 4 son catálogo público fijo
(rutas, lugares, rangos, estados de reporte — más áreas protegidas y economía
de puntos como catálogo editable), ~9 son contenido de usuario, 2 son
credencial/aval y 2 pertenecen a moderación.

### 1.3 Clasificación por sensibilidad (esto define el modelo de datos)

1. **Dato público catálogo** (viaja con el bundle o como tablas de solo lectura):
   rutas (7), lugares (17), rangos (8), reglas de puntos, estados de reporte (6),
   áreas protegidas, categorías. Protegido por test de invariantes
   (`routes.test.ts`, `ranks.test.ts`, `reports.test.ts`).
2. **Contenido de usuario**: perfiles, entradas, comentarios, reacciones,
   guardados, seguimientos, notificaciones, retos/liga, notas del cuaderno,
   fotos. Requiere **cuentas, RLS por autor y paginación**.
3. **Credencial/aval**: la solicitud de guía con datos personales sensibles
   (cédula, RNT, tarjeta profesional, póliza) y, en producción, archivos
   escaneados. Requiere **bucket privado, revisión humana, roles y retención**.
   Hoy es 100 % local y la revisión es una función de demo
   (`src/stores/guides.ts:197-204`), explícitamente no oficial.
4. **Moderación**: denuncias (`ModerationReport`), ocultamiento (`hidden`),
   decisiones con motivo/fecha. Requiere **colas, auditoría y rol moderador**.

### 1.4 Estado de la infraestructura del repo

- PWA con Workbox: caché de app shell, fuentes y teselas
  (`vite.config.ts:81-168`); **no hay cola offline de escritura** (pendiente
  P0-3, `docs/ESTUDIO-FRONTEND.md:82`).
- 64 pruebas unitarias (Vitest) en verde; ninguna prueba de red.
- Sin `src/lib/api/*`, sin variables `VITE_*` de backend, sin servidor.
- El usuario actual es **fijo**: `CURRENT_USER_ID = 'me'`
  (`src/data/social.ts:5`), referenciado en decenas de lugares — es el mayor
  punto de acoplamiento a retirar.

---

## 2. Requisitos derivados del producto

De `docs/PLAN-RED-SOCIAL.md`, `docs/PLAN-COMUNIDAD-INSTAGRAM-Y-PARQUES.md`,
`docs/ESTUDIO-RED-SOCIAL-ENGAGEMENT.md` y `docs/ESTUDIO-FRONTEND.md`:

1. **Cuentas reales**: registro/login mínimo con perfil editable (brecha P1.1,
   `ESTUDIO-RED-SOCIAL-ENGAGEMENT.md:107-113`) y multi-dispositivo (P0-1,
   `ESTUDIO-FRONTEND.md:80`).
2. **Grafo real con caras**: listas de seguidores/siguiendo y «Le sirvió a…»
   (P0.4, `ESTUDIO-RED-SOCIAL-ENGAGEMENT.md:95-103`).
3. **Feed paginado en servidor** con el mismo contrato de UI; el cliente no debe
   saber si la fuente es local o remota (`ESTUDIO-FRONTEND.md:175-176`), y
   **realtime** con píldora «Nuevas entradas» (`:177-178`).
4. **Economía de huellas anti-abuso** con topes y auditoría (plan §5,
   `PLAN-RED-SOCIAL.md:138-176`): hoy todo se calcula en cliente
   (`src/lib/points.ts`) — en producción **debe calcularse en servidor** o es
   truqueable.
5. **Moderación cooperativa por rangos**: cualquiera denuncia, rangos altos
   (índice ≥ 2) revisan; decisiones registradas con motivo y fecha (plan §4.7,
   `PLAN-RED-SOCIAL.md:124-129`; ya implementado en local
   `src/stores/social.ts:1069-1175`).
6. **Aval de guía para el PNN Los Nevados**: solicitud con documentos, estados,
   vencimiento y bloqueo de publicación en áreas protegidas
   (`PLAN-COMUNIDAD-INSTAGRAM-Y-PARQUES.md:59-73`; gates actuales
   `src/stores/guides.ts:216-218`, `src/views/ComposeView.vue:128`).
7. **«Funciona en el monte»**: lectura sin señal y publicación en cola que
   sincroniza al reconectar (plan principio 5, `PLAN-RED-SOCIAL.md:30`;
   `PLAN-RED-SOCIAL.md:131-136`).
8. **Sin historias ni DM en la primera versión** (decisión explícita:
   `PLAN-RED-SOCIAL.md:345` y fases D).
9. **Privacidad**: correo nunca visible, vereda no casa, EXIF eliminado en
   cliente (ya se cumple, `src/utils/image.ts:23-26`), exportación/borrado de
   datos (brecha P0-4, `ESTUDIO-FRONTEND.md:83`).
10. **Demo actual que sigue funcionando**: la app se presenta como demo; el
    plan prevé «Señalizar beta local» (`ESTUDIO-FRONTEND.md:287`) y las fases
    anteriores asumen que **el frontend puede vivir sin backend**.
11. **Métricas de engagement** (activación ≥ 40 %, D7 ≥ 20 %,
    `ESTUDIO-RED-SOCIAL-ENGAGEMENT.md:274-285`) implican analítica mínima o
    al menos eventos exportables.

---

## 3. Opciones evaluadas

> Precios y límites leídos el **7 de diciembre de 2026** en las páginas
> oficiales de cada proveedor (enlaces en cada fila). Son cambiantes: verificar
> antes de decidir. No pude verificar condiciones comerciales para Colombia
> (impuestos, medios de pago) ni acuerdos institucionales con Parques Nacionales.

### 3.1 Cuadro comparativo

| Criterio | **Supabase** (Postgres+Auth+Storage+Realtime) | **Firebase** (Firestore+Auth+Storage) | **PocketBase** (self-hosted) | **Convex** (DB reactiva) | **Custom ligero**: Hono/Nest + Postgres (Neon) | **Cloudflare Workers + D1 + R2** |
|---|---|---|---|---|---|---|
| **Coste escala pequeño/medio** | Free $0 (500 MB BD, 1 GB storage, 5 GB egress, 50k MAU) → **Pro $25/mes** (8 GB disco, 100 GB storage, 250 GB egress; compute Micro incluido). *Free se pausa a la 1 semana sin actividad* ([supabase.com/pricing](https://supabase.com/pricing)) | Spark $0 (Firestore 1 GiB, 50k lecturas/día, 20k escrituras/día, 10 GiB egress/mes, Auth 50k MAU, Storage 5 GB) → Blaze pay-as-go (lecturas $0.03/100k, escrituras $0.09/100k) ([firebase.google.com/pricing](https://firebase.google.com/pricing)) | $0 licencia + **VPS ~$4-6/mes** (todo el coste es el servidor; sin hosting gestionado) ([pocketbase.io/faq](https://pocketbase.io/faq)) | Free $0 (1M llamadas, 0.5 GB BD, 1 GB egress) → **$25/desarrollador/mes** ([convex.dev/pricing](https://www.convex.dev/pricing)) | Neon Free $0 (1 GB/proyecto, 100 CU-h, 5 GB egress) + VPS/Workers para API ([neon.com/docs/introduction/plans](https://neon.com/docs/introduction/plans)) | Free $0 (Workers 100k req/día; D1 5M lecturas/día, 100k escrituras/día, 5 GB; R2 10 GB, 10M lecturas/mes, **egress gratis**) → Workers Paid **$5/mes** ([developers.cloudflare.com/workers/platform/pricing](https://developers.cloudflare.com/workers/platform/pricing)) |
| **Esfuerzo** | **S-M**: tablas + RLS; sin servidor propio | **M**: modelo NoSQL, security rules, sin joins ni SQL | **S** para funcionar; **M** de operación (SO, backups, upgrades) | **M**: modelo documental nuevo + client Vue **comunitario** (`convex-vue`) | **L**: auth, API, storage, realtime y jobs a mano | **M-L**: auth y autorización a mano; realtime vía Durable Objects/SSE |
| **Realtime** | Sí: WebSocket + RLS por canal; 200 conexiones pico y 2M mensajes/mes en Free ([supabase.com/realtime](https://supabase.com/realtime)) | Sí: el fuerte histórico de la plataforma (listeners) | Sí: SSE por colección, respeta reglas; **se corta al reiniciar el proceso** | Sí: **todas las queries son reactivas por defecto** | No incluido: SSE/WebSocket propios | Limitado: Durable Objects o polling |
| **Auth** | Email+password, OTP/magic link, Google, Apple, anónimo. **SMTP propio obligatorio para producción**: el integrado envía solo al equipo y 2 correos/hora ([supabase.com/docs/guides/auth/auth-smtp](https://supabase.com/docs/guides/auth/auth-smtp)) | Email, Google, teléfono (SMS de pago), anónimo. Fuerte en móvil | Email/password + OAuth2 + OTP; sin sesiones server-side (JWT, revocar = rotar secreto) | Incluido (email, OAuth) | A mano (Better Auth, Auth.js…) | A mano (Better Auth sobre Workers) |
| **Storage de fotos** | Sí: buckets con políticas por fila, CDN, transforms de pago tras 100/mes | Sí: Cloud Storage 5 GB gratis | Sí: disco local o S3 compatible; imágenes con transformación on-the-fly | Sí: 1 GB gratis ($0.033/GB) | S3/R2 por separado | **R2: egress $0**, 10 GB gratis |
| **RLS / moderación** | **RLS en SQL** (policies versionadas en migraciones); cola de mod como tablas + rol | Security Rules (Firestore) — más difíciles de testear y de versionar | Reglas por colección (5-6 expresiones) — potentes pero frágiles si se dejan vacías | Authorization en funciones TypeScript | Autorización en middleware (todo el código es tuyo) | Sin RLS: autorización en el Worker |
| **Vendor lock-in** | **Bajo-medio**: Postgres estándar, `pg_dump` funciona; medio en Auth/Storage/Realtime | **Alto**: Firestore y rules son propietarios; migración dolorosa | **Ninguno** (SQLite portable), pero te casas con el proceso único | **Alto**: DB documental propietaria + API propia | **Ninguno** | Medio: D1 es SQLite estándar, pero el runtime y las bindings son de Cloudflare |
| **Vue 3 / PWA** | `@supabase/supabase-js` agnóstico de framework | SDK JS agnóstico; `vuefire` comunitario | SDK JS oficial | **`convex-vue` comunitario** (0.1.5, ~3.5k descargas/sem, docs en convex.dev) | Total control | Total control (Hono corre en Workers) |
| **Riesgos** | Pausa del Free en demos; coste de egress con fotos; RLS se debuguea mal si los errores son «filas que no aparecen» | Cortes diarios de cuota (si superas lecturas un día, se apaga hasta mañana); modelo de documentos malo para grafo/feeds relacionales | Pre-1.0: sus propios docs desaconsejan producción crítica salvo que leas changelogs ([pocketbase.io/docs](https://pocketbase.io/docs/)); un solo servidor; sin SLA | Precio por desarrollador; Vue comunitario; modelo distinto al SQL planificado | Mucho código propio (auth, mod, colas); realtime a implementar | Realtime y auth a implementar; D1 10 GB/máx. por BD; límites diarios en Free |

### 3.2 Lectura honesta por opción

- **Supabase** es la única que resuelve *de fábrica* los cuatro bloques que el
  producto pide (auth, Postgres relacional para el grafo, storage de fotos,
  realtime con permisos) **con el modelo que el plan ya escribió**: el §8 de
  `PLAN-RED-SOCIAL.md:248-256` lista exactamente las tablas, RLS,
  `award_points()` idempotente y storage de Supabase. El lock-in medio se mitiga
  porque la base es Postgres estándar.
- **Firebase** es viable y su offline es el mejor del mercado, pero su modelo de
  documentos encaja mal con el grafo de seguidores, la liga y los topes
  relacionales; y sus cuotas diarias (50k lecturas/día) se cortan a mitad de
  mes si hay un pico, sin recuperación hasta el día siguiente.
- **PocketBase** es la opción más barata y rápida para una demo *con cuentas*,
  pero es un proyecto personal sin 1.0, sin SLA y con operación propia
  (backups, TLS, upgrades manuales). Viable como alternativa si el presupuesto
  es $0 y hay alguien cómodo con un VPS; no es mi recomendación principal para
  un producto que toca credenciales de guías.
- **Convex** es atractivo (realtime gratis y tipado de extremo a extremo), pero
  cambia el modelo de datos planificado, cobra por desarrollador y su soporte
  Vue es comunitario — un riesgo extra para un equipo Vue.
- **Custom (Hono/Nest + Neon)** da control total y cero lock-in, pero cuesta
  construir auth, storage, realtime y colas a mano: el doble o más de esfuerzo
  que Supabase para un equipo sin backend hoy.
- **Cloudflare Workers + D1 + R2** es la alternativa *custom* más sensata:
  gratis a escala demo (sin egress), y el SPA ya podría vivir en Pages. El
  precio es el esfuerzo: autorización y realtime son tuyos.

---

## 4. Recomendación

### Principal: **Supabase** (Postgres + Auth + Storage + Realtime + RLS)

**Por qué:**

1. **Encaja con lo que el producto ya diseñó**: `PLAN-RED-SOCIAL.md:248-256`
   ya definió el backend objetivo como Supabase con RLS y
   `award_points()`; `PLAN-COMUNIDAD-INSTAGRAM-Y-PARQUES.md:315` le dedica la
   «Fase 6 · Backend» (2-3 semanas) dependiente de «aprobación de
   arquitectura» — este documento es esa aprobación.
2. **El modelo es relacional y el producto es relacional**: seguidores
   (junction), topes por entrada, liga mensual, cola de moderación con
   auditoría, estados de aval. Todo eso es SQL; en NoSQL se vuelve
   desnormalización y functions.
3. **RLS resuelve la moderación y la privacidad en el mismo lugar**: la
   visibilidad «para seguidores» (ya implementada en cliente,
   `src/stores/social.ts:423-427`) se vuelve una policy, imposible de olvidar
   en una vista nueva.
4. **Realtime con permisos** para el feed/notificaciones sin montar
   infraestructura.
5. **Storage con políticas** para fotos (bucket público de lectura, escritura
   solo del autor) y, más adelante, bucket **privado** para los documentos del
   aval.
6. **Salida posible**: Postgres estándar → `pg_dump` si algún día cambiamos.

**Qué asumimos como coste:** $25/mes (Pro) cuando la demo deje de poder dormirse
(1 semana sin actividad en Free). Mientras sea solo la demo del equipo, el tier
Free basta.

### Alternativa: **Cloudflare Workers + Hono + D1 + R2**

Si la restricción es **$0 siempre** y hay apetito por código propio:

- D1 (SQLite) modela bien las mismas tablas; R2 guarda fotos sin coste de
  egress; Workers sirve la API.
- Auth con Better Auth sobre Workers; realtime con Durable Objects o una cola
  de SSE (el feed puede empezar con «refrescar al volver» y la píldora
  «Nuevas entradas»).
- Coste Free generoso (ver tabla), Paid $5/mes si se necesita.
- **Contra**: no hay RLS (la autorización se escribe y se prueba en código),
  y todo lo que Supabase trae gratis hay que construirlo.

*(Tercera vía válida, no recomendada como principal: **PocketBase** en un VPS
si el objetivo es solo «cuentas reales ya» y se acepta operar un servidor
pre-1.0.)*

### Qué se queda en el cliente (importante)

| Se queda en el cliente | Por qué |
|---|---|
| Catálogo (7 rutas, 17 lugares, rangos, reglas de puntos, estados de reporte, áreas protegidas) | Es código con tests de invariantes; viajar en el bundle da offline gratis y cero costo. Opcionalmente se replica a tablas de solo lectura cuando se necesite editar sin redeploy. |
| Tema, filtros de exploración, estado efímero del feed, `feedScope` | Preferencias/estado de UI: sin valor en servidor. |
| Compresión y recorte de fotos (1280 px / avatar 320 px) | Ya funciona y además elimina EXIF (`src/utils/image.ts:23-26`): menos bytes, menos privacidad expuesta. |
| Caché de lectura offline (IndexedDB) + cola de escritura (outbox, fase 5) | Principio «funciona en el monte» (`PLAN-RED-SOCIAL.md:30`). |
| Cuaderno mientras no haya sesión (modo demo) | Sigue siendo un cuaderno local por diseño; se sincroniza solo si hay cuenta. |

### Estrategia de autenticación recomendada

1. **Google (OAuth) como vía principal** — sin dependencia de SMTP, mejor
   conversión en Colombia donde el correo es el login habitual.
2. **Email OTP (código de 6 dígitos) como secundaria**, que exige **SMTP
   propio** (Resend/SES/Brevo — *no verifiqué precios de estos proveedores en
   esta fecha*) porque el SMTP integrado de Supabase solo envía al equipo y
   limita 2 correos/hora.
3. **Magic link solo como opción**, no como única: depende aún más del correo.
4. Decisión pendiente ya anotada en el plan: `PLAN-RED-SOCIAL.md:342`.

### Estrategia de storage

- Bucket `posts` (imágenes de entradas): lectura pública, escritura solo con
  `storage.foldername = auth.uid()`, límite de tamaño y MIME en la política.
- Bucket `avatars`: mismo patrón, un archivo por usuario.
- Bucket `guide-documents` (**privado**, fase de aval): URL firmada de corta
  duración, solo para el dueño y para el revisor con rol.
- La compresión en cliente ya reduce cada foto a < 500 KB típicos; con 100
  usuarios publicando 2 fotos/día son ~30 GB/año — dentro de 100 GB del Pro.

---

## 5. Modelo de datos (esbozo SQL · Supabase/Postgres)

> Esbozo de las tablas principales. No es el SQL final: los tipos, constraints
> y policies se afinan en la Fase 0 con revisión de qa.

```sql
-- ============ Identidad ============
create table profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  handle          text unique not null check (handle ~ '^[a-z0-9._]{3,24}$'),
  name            text not null check (char_length(name) between 2 and 40),
  bio             text not null default '' check (char_length(bio) <= 160),
  location        text,
  avatar_color    text not null default '#078080',
  avatar_url      text,
  huellas         int not null default 0 check (huellas >= 0),
  monthly_huellas int not null default 0,
  league_month    text not null default to_char(now(), 'YYYY-MM'),  -- corte America/Bogota en SQL
  favorite_route_id text,                     -- catálogo en cliente: sin FK
  stats           jsonb not null default '{"outings":0,"distanceKm":0,"elevationGainM":0}',
  onboarded_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ============ Contenido ============
create table posts (
  id               uuid primary key default gen_random_uuid(),
  author_id        uuid not null references profiles(id) on delete cascade,
  type             text not null check (type in ('salida','hallazgo','reporte','pregunta','nota')),
  title            text not null check (char_length(title) between 4 and 120),
  body             text not null check (char_length(body) <= 1200),
  category         text not null,
  route_id         text,                      -- id del catálogo (r01..r07)
  place_id         text,
  location         text not null,
  stats            jsonb,                     -- {distanceKm, elevationGainM, durationMin}
  visibility       text not null default 'publico' check (visibility in ('publico','seguidores')),
  hidden           boolean not null default false,
  verified         boolean not null default false,
  protected_area_id text,
  guide_credential_id text,                   -- NAT-2026-xxxx (snapshot, sin FK aún)
  guide_name       text,
  tags             text[] not null default '{}',
  report_status    text,                      -- solo type='reporte'
  report_severity  text,
  report_updated_at timestamptz,
  created_at       timestamptz not null default now()
);
create index posts_feed_idx on posts (created_at desc, id desc) where not hidden;

create table post_photos (
  post_id uuid not null references posts(id) on delete cascade,
  ord     smallint not null,
  path    text not null,                      -- storage object path
  alt     text not null default '',
  seed    int not null default 0,             -- arte generado en cliente
  primary key (post_id, ord)
);

create table comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references posts(id) on delete cascade,
  author_id  uuid not null references profiles(id) on delete cascade,
  parent_id  uuid references comments(id) on delete set null,  -- 1 nivel
  body       text not null check (char_length(body) between 2 and 500),
  created_at timestamptz not null default now()
);
create index comments_post_idx on comments (post_id, created_at);

-- Reacciones «Útil»: una por usuario y post; el tope de huellas se cobra en el servidor
create table post_reactions (
  post_id    uuid not null references posts(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table post_saves (
  post_id uuid not null references posts(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  primary key (post_id, user_id)
);

create table follows (
  follower_id uuid not null references profiles(id) on delete cascade,
  followee_id uuid not null references profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create table notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,  -- destinatario
  kind       text not null check (kind in ('useful','comment','follow','rank','challenge','post')),
  text       text not null,
  href       text,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications (user_id, created_at desc);

-- ============ Reputación (huellas) ============
create table point_events (           -- historial auditable (plan §5.3)
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles(id) on delete cascade,
  rule_id     text not null,          -- 'salida','util','comentario',...
  delta       int not null,
  ref_type    text,                   -- 'post' | 'comment' | 'challenge' | 'system'
  ref_id      uuid,
  created_at  timestamptz not null default now(),
  unique (user_id, rule_id, ref_id)   -- idempotencia anti-farmeo
);

create table challenges (
  id           text primary key,      -- ch1..ch4 (o uuid en producción)
  title        text not null,
  description  text not null,
  target       numeric not null,
  unit         text not null check (unit in ('salidas','km','fotos','reportes')),
  reward_points int not null,
  reward_label text not null,
  month        text not null,         -- 'YYYY-MM'
  ends_at      timestamptz not null
);

create table challenge_progress (
  challenge_id text not null references challenges(id) on delete cascade,
  user_id      uuid not null references profiles(id) on delete cascade,
  current      numeric not null default 0,
  claimed      boolean not null default false,
  primary key (challenge_id, user_id)
);

-- ============ Moderación ============
create table moderation_reports (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('post','user')),
  target_id   uuid not null,
  target_label text not null,          -- copia legible (plan de cola)
  reason      text not null check (char_length(reason) between 3 and 120),
  reporter_id uuid not null references profiles(id) on delete cascade,
  status      text not null default 'pendiente' check (status in ('pendiente','oculto','descartado')),
  created_at  timestamptz not null default now(),
  unique (target_id, reporter_id)      -- sin duplicados activos
);

create table moderation_actions (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references moderation_reports(id) on delete cascade,
  actor_id    uuid not null references profiles(id),
  action      text not null check (action in ('ocultar','descartar','restaurar')),
  note        text,
  created_at  timestamptz not null default now()
);

-- ============ Cuaderno ============
create table notebook_entries (
  user_id    uuid not null references profiles(id) on delete cascade,
  kind       text not null check (kind in ('route','place')),
  ref_id     text not null,            -- id del catálogo
  note       text not null default '' check (char_length(note) <= 600),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, ref_id)
);

-- ============ Credencial / aval de guía ============
create table guide_applications (
  id            text primary key,      -- NAT-AAAA-NNNN
  user_id       uuid not null unique references profiles(id) on delete cascade,
  kind          text not null check (kind in ('persona_natural','persona_juridica')),
  legal_name    text not null,
  document_id   text not null,         -- cédula/NIT (PII: restringir en API)
  email         text not null,
  phone         text,
  rnt_number    text, rnt_expires_at date,
  professional_card_number text, professional_card_expires_at date,
  first_aid_expires_at date, repse_completed_at date,
  ruia_clear    boolean not null default false,
  insurance_expires_at date,
  specialties   text,
  area_id       text not null default 'pnn-los-nevados',
  status        text not null default 'sin_solicitud'
                check (status in ('sin_solicitud','borrador','en_revision','avalado','rechazado','vencido')),
  submitted_at  timestamptz, reviewed_at timestamptz, review_note text,
  reviewed_by   uuid references profiles(id),
  valid_until   date,
  created_at    timestamptz not null default now()
);

create table guide_documents (
  application_id text not null references guide_applications(id) on delete cascade,
  doc_id         text not null,         -- 'tarjeta','rnt','rnt',...
  storage_path   text not null,         -- bucket privado
  uploaded_at    timestamptz not null default now(),
  primary key (application_id, doc_id)
);

-- ============ RLS (esquema de policies, resumen) ============
alter table profiles            enable row level security;
alter table posts               enable row level security;
-- ... (todas las tablas)
-- profiles:  select público (o solo perfiles con posts), update solo del dueño.
-- posts:     select where not hidden
--              and (visibility='publico' or author_id=auth.uid()
--                   or exists (select 1 from follows f
--                              where f.followee_id=posts.author_id and f.follower_id=auth.uid()));
--            insert con author_id = auth.uid();
--            update/delete solo del autor; hidden solo por rol moderador.
-- comments:  select hereda la visibilidad del post; insert/update/delete por autor.
-- post_reactions: insert con user_id = auth.uid(); el servidor cobra huellas.
-- follows:   insert con follower_id = auth.uid(); delete propio o del followee.
-- notifications: user_id = auth.uid() (select/insert/update propias).
-- moderation_reports: insert cualquiera; update/estado solo moderador (ver abajo).
-- moderation_actions / point_events: insert solo service_role o RPC.
-- guide_applications: select/insert propio + revisores con rol; columnas PII
--   con column-level privileges o vista pública restringida.
-- guide_documents: solo dueño y revisor (URL firmada).

-- Moderador por rango (la misma puerta de hoy: índice ≥ 2 ≈ ≥100 huellas)
create function is_moderator() returns boolean language sql stable as $$
  select exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.huellas >= 100
  );
$$;

-- Economía de huellas idempotente en servidor (plan §8: award_points())
create function award_points(p_user uuid, p_rule text, p_ref uuid, p_delta int)
returns int language plpgsql as $$ ... $$;  -- respeta topes por regla/día/entrada
```

### 5.1 Migración de los datos demo (decisión de producto)

Hoy hay **9 usuarios sembrados y 23 entradas** (`src/data/social.ts:20-138`,
`:140-815`) más 4 retos y 5 notificaciones. Propuesta:

1. **Semilla en SQL** de la comunidad simulada (`seed_demo.sql`) con una columna
   `is_demo boolean` — se puede distinguir de los usuarios reales y filtrarla
   cuando la red arranque de verdad. Respeta los tests de catálogo.
2. **Importación asistida del «yo» local**: al primer login, la app detecta
   `native.social.v2` en el navegador y ofrece *«Importar mis entradas,
   huellas y cuaderno»* (solo lo escrito por `CURRENT_USER_ID = 'me'`, no las
   entradas ajenas que son de la demo). El usuario confirma; después se limpia
   la clave local para evitar duplicados. Quien no importa, empieza en limpio.
3. **Aval de guía y notas del cuaderno**: se importan en la misma pasada (son
   pocos campos) — la solicitud de aval no debería perderse.
4. **Nada se borra sin consentimiento**: antes de limpiar, ofrecer exportación
   JSON (el cuaderno ya tiene `exportPayload()`,
   `src/stores/cuaderno.ts:182-199`; extender al estado social).

---

## 6. Plan de fases de migración

> Orden: **identidad → contenido → grafo → confianza → territorio privado →
> offline**. Cada fase deja la app funcionando en modo demo si no hay sesión
> (el adapter decide la fuente), cumpliendo «el cliente no debe saber si la
> fuente es local o remota» (`ESTUDIO-FRONTEND.md:175-176`).

**Precondición transversal (antes de Fase 0):** esperar a que el pase de
**uiux** sobre `src/` aterrice, congelar el contrato de stores y crear la capa
`src/lib/api/` con un adaptador por store (fuente local | remota). Sin tocar
vistas.

| Fase | Alcance | Entregable | Depende de | Esfuerzo |
|---|---|---|---|---|
| **0 · Cimientos** | Proyecto Supabase, `profiles`, migraciones + RLS base, Google OTP/SMTP, adapter `src/lib/api/`, flag `VITE_SUPABASE_*`, modo demo intacto | Un usuario real se registra, edita perfil y ve el feed demo | **uiux**: pantallas de entrar/salir y estados de carga. **qa**: smoke de RLS (usuario A no ve filas de B) | 2-3 días |
| **1 · Perfiles y posts** | `posts`, `post_photos`, bucket `posts`/`avatars`, CRUD de entradas, **paginación por cursor** (`created_at,id`), seed SQL de la demo, importación del estado local del «yo» | Entradas reales en el feed con fotos en Storage; la demo local sigue disponible sin sesión | **uiux**: feed con contrato paginado + composer con estado «pendiente de sincronizar». **qa**: test de migración localStorage → remoto, subida de foto, RLS de visibilidad | 3-5 días |
| **2 · Comentarios, reacciones, guardados, seguimientos, notificaciones** | Tablas del grafo + interacciones, listas de seguidores/siguiendo, «Le sirvió a…», centro de notificaciones, **Realtime** en feed/comentarios/notificaciones con píldora «Nuevas entradas» | Grafo real con caras; notificaciones en vivo | **uiux**: pestaña Gente del perfil, popover «Le sirvió a…», `/notificaciones` (P0.4/P1.6). **qa**: pruebas de realtime y de notificación no leída | 4-6 días |
| **3 · Reputación y confianza** | `point_events` + RPC `award_points()` server-side, liga con corte `America/Bogota`, retos, **cola de moderación** (`moderation_reports`/`actions`), rol moderador `is_moderator()` | Economía de huellas no truqueable y cola de moderación real con auditoría | **uiux**: cola `/moderacion` ya existe — adaptar a estados remotos; aviso de ascenso. **qa**: tests de topes anti-abuso y de políticas de moderación | 4-6 días |
| **4 · Territorio privado** | Cuaderno (`notebook_entries`), aval de guías (`guide_applications`/`guide_documents`, bucket privado, revisor con rol), bloqueo de publicación en PNN según aval vigente | Aval con estados reales y documentos almacenados con PII protegida | **uiux**: `/aval` con estados y avisos de vencimiento. **qa**: permisos del bucket privado, URL firmada, pruebas de rol revisor. **Requiere decisión del dueño** (¿documentos reales en esta fase o sigue demo?) | 3-5 días |
| **5 · Offline real** | Outbox en IndexedDB, reintentos, banda «pendiente de sincronizar», lectura desde caché, resolución de conflictos simple (uuid del cliente + última escritura gana en texto) | «Funciona en el monte» cumple el principio 5 del plan | **uiux**: estados de banda y de fila pendiente. **qa**: pruebas con red cortada y reanudación | 4-7 días |

**Total estimado: 3-4 semanas** de una persona (el plan original estimaba
2-3 semanas para la fase 6, `PLAN-COMUNIDAD-INSTAGRAM-Y-PARQUES.md:315`; lo
subo porque incluye migración de datos demo, cuaderno y aval, que ese plan no
detallaba).

**Dependencias cruzadas a vigilar:**

- `uiux` está editando `src/` ahora: ninguna fase 0-5 debe empezar a tocar
  vistas hasta que ese pase se commitee; primero la capa `src/lib/api/`.
- `qa`: la suite actual (64 tests) debe seguir en verde; añadir tests del
  adapter (fuente local y remota con el mismo contrato) y de migración.
- Sustituir `CURRENT_USER_ID = 'me'` (`src/data/social.ts:5`) por
  `auth.uid()` es un cambio transversal: hacerlo en la Fase 1 con flag de
  compatibilidad (en modo demo sigue siendo `'me'`).

### Diagrama de flujo de datos

```
┌──────────────────────── Navegador (PWA) ────────────────────────┐
│  Vue 3 + Vue Router + Pinia                                     │
│  ┌────────────── stores (contrato único) ───────────────┐       │
│  │  social · cuaderno · guides · theme                  │       │
│  │  adapter: modo DEMO (hoy)  |  modo REMOTO (fase 1+)  │       │
│  └───────┬──────────────────────────────┬───────────────┘       │
│          │                              │                       │
│   localStorage/IndexedDB          src/lib/api (supabase-js)     │
│   (caché, outbox fase 5,                 │                      │
│    fotos comprimidas 1280/320px)         │ HTTPS + WebSocket    │
└──────────────────────────────────────────┼──────────────────────┘
                                           ▼
                     ┌────────────────── Supabase ──────────────────┐
                     │  Auth      Google / OTP (SMTP propio)        │
                     │  Postgres  RLS por autor + is_moderator()    │
                     │  Storage   posts · avatars · guide-docs*     │
                     │  Realtime  feed · comentarios · notificaciones│
                     │  RPC       award_points() idempotente        │
                     └───────────────────┬─────────────────────────┘
                                         │
                        seed SQL: catálogo demo (9 users, 23 posts)
                        y migración asistida del estado local «me»
                        (* bucket privado con URL firmada)
```

---

## 7. Riesgos y mitigaciones

| # | Riesgo | Impacto | Mitigación |
|---|---|---|---|
| R1 | **Pérdida de datos locales** al migrar (el usuario limpia el navegador o la app empieza a leer remoto y olvida lo local) | Alto: es todo lo que hay hoy | Importación asistida con consentimiento + exportación JSON previa (§5.1); no borrar claves locales hasta confirmar la importación |
| R2 | **Los datos demo compiten con usuarios reales** (handles ocupados, «yo» sembrado con 860 huellas) | Medio | Columna `is_demo`, handles reservados en seed, importación solo de lo del usuario local |
| R3 | **Supabase Free se pausa a la 1 semana sin actividad** — la demo «se cae» | Alto para demos | Avisar en el README; script de keep-alive solo para la demo del equipo (*verificar ToS*); pasar a Pro ($25/mes) cuando haya usuarios reales |
| R4 | **Coste de egress/storage con fotos** | Medio | Compresión ya hecha en cliente, límite de 6 fotos/entrada, alertas de cuota (spend cap activado por defecto en Pro) |
| R5 | **RLS mal escrita = «filas que no aparecen»** (bug silencioso) | Alto | Policies solo en migraciones revisadas; suite de pruebas que simula usuario A/B/moderador; revisión en Fase 0 antes de escribir vistas |
| R6 | **Trampa de puntos**: hoy `scorePost` corre en el cliente | Alto si se ignora | `award_points()` server-side con idempotencia (`unique(user_id, rule_id, ref_id)`) desde la Fase 3; el cliente solo muestra |
| R7 | **Conflictos offline/outbox** (doble publicación, texto pisado) | Medio | uuid generado en cliente, reintentos idempotentes, «última escritura gana» solo en texto libre; fase 5 al final, no antes |
| R8 | **PII en la solicitud de aval** (cédulas, póliza) | Muy alto legalmente | Bucket privado + URL firmada + rol revisor + retención/borrado; **decidir con el dueño si los documentos reales entran en esta versión**; asesoría sobre Ley 1581 (habeas data) — *no verificado en este documento* |
| R9 | **Zona horaria de la liga** (hoy la local del dispositivo) | Medio | Calcular el corte en `America/Bogota` en SQL/Edge Function; test en CI (ya es hallazgo P2-3, `ESTUDIO-FRONTEND.md:104`) |
| R10 | **Vendor lock-in** | Medio | Postgres estándar (`pg_dump`), adapter de datos aislado en `src/lib/api/`, sin ORM propietario en el cliente |
| R11 | **Esfuerzo subestimado / solapamiento con uiux** | Medio | Fases pequeñas con congelación de contratos; la capa `src/lib/api/` es lo único que toca `src/` hasta que uiux aterrice |
| R12 | **Cambio de precios/límites** de los proveedores | Bajo-medio | Precios de este documento fechados al 7-dic-2026; revisar en cada hito de pago |
| R13 | **SMTP para OTP**: sin proveedor propio el registro por correo no funciona | Alto si se elige OTP | Elegir Google como vía principal hasta tener SMTP (§4) |

---

## 8. Preguntas abiertas para el dueño del proyecto

1. **Presupuesto**: ¿$0 (Supabase Free con pausa por inactividad) o $25/mes
   desde el lanzamiento (Pro)? ¿Quién paga y con qué medio?
2. **Auth**: ¿Google solamente al inicio, o también email OTP con SMTP propio?
   (si hay SMTP, ¿qué proveedor?)
3. **Destino de la demo**: ¿importamos el estado local de «me» al primer login,
   sembramos la comunidad demo como contenido falso marcado, o ambos? ¿Se
   conservan las 860 huellas locales del usuario actual?
4. **Aval de guía**: ¿entran documentos reales (PII) en esta versión con bucket
   privado y revisión manual, o el aval sigue siendo demo local hasta tener
   asesoría legal y un revisor designado?
5. **Revisor/moderador**: ¿quién recibe el rol de revisor de avales y
   moderador admin? (hoy la puerta es «rango ≥ 2» para moderación y la revisión
   de aval es una función de demo, `src/stores/guides.ts:197-204`)
6. **Realtime desde la fase 2** o empezamos con refresco manual y píldora
   «Nuevas entradas» (más barato en cuota, menos código)?
7. **Hosting del SPA**: ¿dónde se publicará hoy (Pages, Vercel, Netlify)? —
   define los redirect URLs de auth y si conviene el stack Cloudflare como
   alternativa.
8. **Ventana de lanzamiento**: ¿hay fecha (p. ej. convocatoria del PNN o una
   campaña local) que fije el orden de fases? ¿Se espera tráfico de cientos o
   de miles de usuarios en los primeros 3 meses?
9. **¿Polígonos oficiales de Los Nevados?** sigue abierto desde
   `PLAN-COMUNIDAD-INSTAGRAM-Y-PARQUES.md:359` — afecta al catálogo, no al
   backend, pero bloquea la Fase 0 de parques.
10. **Analítica**: ¿aceptamos instrumentar eventos mínimos (activación, D7)
    con la misma fase de backend, o queda para después?

---

### Fuentes consultadas (7-dic-2026)

- Precios/límites: [supabase.com/pricing](https://supabase.com/pricing),
  [firebase.google.com/pricing](https://firebase.google.com/pricing),
  [convex.dev/pricing](https://www.convex.dev/pricing),
  [developers.cloudflare.com/workers/platform/pricing](https://developers.cloudflare.com/workers/platform/pricing),
  [neon.com/docs/introduction/plans](https://neon.com/docs/introduction/plans),
  [pocketbase.io/docs](https://pocketbase.io/docs/) y su FAQ.
- Auth email Supabase: [rate limits](https://supabase.com/docs/guides/auth/rate-limits),
  [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
- Integración Vue de Convex: [docs.convex.dev/quickstart/vue](https://docs.convex.dev/quickstart/vue)
  (paquete `convex-vue`, comunitario).
- Requisitos de aval y modelo de parques: `docs/PLAN-COMUNIDAD-INSTAGRAM-Y-PARQUES.md`
  (MinCIT, Decreto 1379/2021, PNN Los Nevados — ver §9 de ese documento).

*No pude verificar en esta fecha: precios de proveedores SMTP (Resend/SES/Brevo),
condiciones tributarias para Colombia, ni convenios con Parques Nacionales; las
cifras de VPS para PocketBase (~$4-6/mes) son referencias de mercado de los
artículos consultados, no una cotización.*
