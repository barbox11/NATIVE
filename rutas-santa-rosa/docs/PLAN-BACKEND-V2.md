# NATIVE · Plan de implementación del backend (v2)

> Plan definitivo para pasar NATIVE de demo local (localStorage) a producto con
> cuentas reales: autenticación, bases de datos, privacidad y despliegue.
> Elaborado por el agente **DEV** a partir de la lectura completa del código,
> investigación web y las decisiones tomadas con el propietario.
> **Fecha de consulta de precios y límites: 14 de diciembre de 2026** (fuentes
> oficiales citadas; los precios y límites cambian — verificar antes de contratar).
> Documento previo: `docs/BACKEND-PLAN.md` (investigación original, se mantiene
> como anexo histórico; este plan lo reemplaza).

---

## 1. Decisiones ya tomadas (resumen ejecutivo)

| Área | Decisión | Por qué |
|---|---|---|
| Infraestructura | **Supabase** (proyecto existente del usuario) para datos + Auth | Plan gratis, ya creado, RLS integrado; el usuario no quiere más servicios de pago |
| Frontend | **Cloudflare Workers con assets** (ya desplegado en `native.bcandamil5.workers.dev`) | Gratis, CDN global, ya funciona y no expone código fuente |
| Dominio | `native.com` agregado en Cloudflare (pendiente cambiar NS en IONOS) | Dominio propio gratis con CDN |
| Registro / login | **Google + código de 6 dígitos al correo** (sin contraseñas) | Cero olvido de contraseñas, cero tablas de contraseñas, UX moderna |
| Correo transaccional | **Resend** (plan gratis) vía SMTP de Supabase | 3.000 correos/mes, 100/día, sin tarjeta |
| Guías | **Credencial `NAT-2026-XXXX` validada en el registro** contra tabla `guias` | Verificación instantánea sin trabajo manual |
| Datos demo | **Migrados al backend** como datos de ejemplo marcados | La comunidad no arranca vacía |
| Legal | **Política de Tratamiento (Ley 1581 de 2012)** + aviso de privacidad + exportación/borrado de datos | Obligación legal colombiana y buena práctica |
| Costo total | **0 USD/mes** dentro de los límites gratis | — |

---

## 2. Estado actual

### 2.1 Frontend (terminado y desplegado)

- SPA **Vue 3 + Vite + TypeScript + Pinia** en `rutas-santa-rosa/`.
- 89 tests (Vitest), `vue-tsc` limpio, build OK, PWA (service worker + manifest).
- Desplegado como Worker de Cloudflare con assets estáticos (`wrangler.jsonc` → `dist/`).
- Lighthouse en producción: Accesibilidad **100**, Buenas prácticas **100**, SEO **100**.
- Rendimiento medido: TTFB 118 ms, FCP 896 ms, 271 KB iniciales, 0 errores de consola.
- **Todo el estado vive en el navegador** (localStorage `native.social.v2`,
  `native.metrics.v1`, IndexedDB de fotos): sin una sola llamada de red de datos.
- Usuario actual simulado (`CURRENT_USER_ID = 'me'`), credenciales demo
  `NAT-2026-0001` / `NAT-2026-0184`, moderación por `myRank.index >= 2`.

### 2.2 Base de datos (creada, vacía)

Proyecto Supabase `jcjfoxqqaaexofreqtvf` (PostgreSQL 17.12):

- **10 tablas públicas** con RLS habilitado y **31 políticas**: `profiles`,
  `posts`, `comments`, `follows`, `post_useful`, `reports`, `moderation_log`,
  `notifications`, `metric_events`, `guides`.
- Función `is_moderator()` (security definer): rango índice ≥ 2.
- **0 filas** (vacía) → se puede reescribir el esquema en español sin romper nada.
- ⚠️ **Pendiente**: el esquema actual está en **inglés**; el propietario pidió
  **todo en español** (ver Fase 1).

### 2.3 Lo que falta (inventario de trabajo)

1. Esquema de BD en español (reescritura total).
2. Supabase Auth: Google + OTP de correo, Site URL, redirect URLs.
3. SMTP con Resend (el SMTP integrado de Supabase solo envía al equipo y limita a 2 correos/hora).
4. Tabla de verificación de guías y flujo de credencial.
5. Capa de datos en el frontend (`src/lib/api/`) con fuente local | remota.
6. Migración de los datos demo al backend.
7. Vistas de login/registro/perfil en la SPA.
8. Documentos legales (PTI, aviso de privacidad, términos) y pantallas de consentimiento.
9. Exportación y borrado de datos del usuario (derechos Ley 1581).
10. QA end-to-end y despliegue.

---

## 3. Arquitectura objetivo

```
┌─────────────────────────────────────────────────────────┐
│  NAVEGADOR (SPA Vue 3)                                  │
│  ├─ supabase-js  → Auth (Google / OTP) + PostgREST      │
│  ├─ adaptador src/lib/api/  (fuente: local | remota)    │
│  └─ localStorage solo como caché offline (PWA)          │
└───────────────┬─────────────────────────────────────────┘
                │ HTTPS (anon key + RLS)
┌───────────────▼─────────────────────────────────────────┐
│  SUPABASE (proyecto existente)                          │
│  ├─ Auth: usuarios, sesiones, OAuth Google, OTP correo  │
│  ├─ PostgREST: 10+ tablas con RLS (todo el control aquí)│
│  ├─ SMTP → Resend (correos de verificación)             │
│  └─ Storage: fotos de perfil / publicaciones (opcional) │
└─────────────────────────────────────────────────────────┘

CLOUDFLARE: sirve el build estático (Worker "native") + DNS de native.com
```

**Principio rector:** *el navegador nunca toca datos sin pasar por RLS*. No hay
API intermedia propia: las reglas viven en la base de datos (políticas + funciones
`security definer`), lo que elimina una capa entera de superficie de ataque y de
mantenimiento.

---

## 4. Fase 0 — Requisitos previos (cuentas y configuración)

Nada de código hasta tener esto. Todo gratis.

| # | Tarea | Quién | Estado |
|---|---|---|---|
| 0.1 | Cambiar NS de `native.com` en IONOS → `aisha.ns.cloudflare.com` / `gerardo.ns.cloudflare.com` | Usuario (5 min) | ⬜ |
| 0.2 | Cuenta **Resend** + verificar dominio `native.com` (registros DNS en Cloudflare) | Usuario + agente | ⬜ |
| 0.3 | Proyecto **Google Cloud** → OAuth Client (Web) con redirect `https://jcjfoxqqaaexofreqtvf.supabase.co/auth/v1/callback` | Usuario + agente | ⬜ |
| 0.4 | Supabase → Authentication: habilitar Google, pegar Client ID/Secret | Agente | ⬜ |
| 0.5 | Supabase → URL Configuration: Site URL `https://native.bcandamil5.workers.dev` (+ `https://native.com` cuando active) y redirect `/auth/callback` | Agente | ⬜ |
| 0.6 | Supabase → Auth SMTP: host/puerto/usuario/password de Resend, remitente `NATIVE <no-reply@native.com>` | Agente | ⬜ |
| 0.7 | Rotar credenciales que pasaron por el chat (contraseña Postgres, tokens Cloudflare) | Usuario | ⬜ |

**Dependencia clave:** Resend exige verificar el dominio → necesita el NS en
Cloudflare (0.1) antes que 0.2. Sin dominio propio, Resend solo envía al correo
de la propia cuenta (dominio de prueba `resend.dev`).

**Google OAuth — pasos exactos** (documentados por Supabase, dic 2026):
1. Google Cloud → proyecto → *Google Auth Platform* → Audience: **External**.
2. Scopes: añadir `openid` a mano (`userinfo.email` y `userinfo.profile` ya están).
3. Clients → Create client → **Web application**:
   - *Authorized JavaScript origins*: `https://native.bcandamil5.workers.dev`, `https://native.com`, `http://localhost:5173`.
   - *Authorized redirect URIs*: `https://jcjfoxqqaaexofreqtvf.supabase.co/auth/v1/callback`.
4. Copiar Client ID/Secret → Supabase → Authentication → Sign in / Providers → Google → Enable.
5. La pantalla de consentimiento de Google debe enlazar a nuestra política de privacidad (Fase 6).

---

## 5. Fase 1 — Esquema de base de datos **en español**

> Petición explícita del propietario: *«las tablas de la base de datos ponla en
> español, todo va en español»*. La BD está vacía, así que se reescribe entera.

### 5.1 Nomenclatura

| Inglés (actual) | Español (nuevo) |
|---|---|
| `profiles` | `perfiles` |
| `posts` | `entradas` |
| `comments` | `comentarios` |
| `follows` | `seguidos` |
| `post_useful` | `entradas_utiles` |
| `reports` | `denuncias` |
| `moderation_log` | `registro_moderacion` |
| `notifications` | `notificaciones` |
| `metric_events` | `eventos_metricas` |
| `guides` | `guias` |
| `is_moderator()` | `es_moderador()` |

Columnas también en español (`autor_id`, `contenido`, `publicado_en`,
`visibilidad`, `tipo`, `creado_en`…). Índices y políticas con nombres
autoexplicativos (`entradas_visibles_para_lector`, `solo_moderadores_editan`…).

**Valores de dominio en español** (ya los usa el frontend):
`tipo`: `salida | hallazgo | reporte | pregunta | nota` ·
`visibilidad`: `publico | seguidores` ·
`estado_moderacion`: `pendiente | oculto | descartado` ·
`acción`: `ocultar | descartar | restaurar | reportar` ·
rango/rol de notificación: `util | comentario | seguir | rango | reto | entrada`.

*(El frontend ya usa estos literales en español, así que el esquema nuevo
**coincide** con los tipos de `src/types/social.ts` en lugar de chocar con ellos.)*

### 5.2 Entregables

1. `supabase/migrations/0001_init_es.sql` — esquema completo en español
   (reemplaza al inglés; se dropean las tablas inglesas, que están vacías).
2. **Tablas nuevas** (hoy no existen en la BD pero sí en el frontend):
   - `consentimientos` (prueba de autorización Ley 1581 — §10.4)
   - `retos` (challenges de `stores/social.ts`)
   - `rutas_guardadas`, `lugares_guardados`, `notas` (el cuaderno, `stores/cuaderno.ts`)
   - `demo` (flag en `perfiles`/`entradas` para los datos de ejemplo)
3. Credencial de guía: columna `credencial` (`NAT-2026-XXXX`, `UNIQUE`,
   `CHECK` de formato) en `guias` + `verificado_en` / `verificado_por`.
4. Función `es_moderador(uid)` + trigger `al_crear_perfil` (inserta el perfil
   al registrarse, con rangos iniciales) + función de rangos por huellas.
5. Tipos compartidos: generar desde la BD hacia `src/types/backend.ts`
   (a mano, sin dependencias extra) para que frontend y BD no se desincronicen.

### 5.3 Criterio de aceptación

- [x] `select * from information_schema.tables` muestra **0 tablas con nombres en inglés** en `public`.
- [x] Todas las tablas con RLS y sus políticas en español (16 tablas, 46 políticas).
- [x] Migración ejecutable de cero en una BD nueva (script reproducible: `0001_init.sql` → `0002_esquema_espanol.sql`).
- [x] Los literales de los tipos del frontend coinciden con los `check` de la BD.
- [x] RLS verificado con rol `anon` y `authenticated` simulados (lecturas a 0 filas, INSERT denegado 42501).

---

## 6. Fase 2 — Autenticación y cuentas

### 6.1 Métodos de acceso (decidido)

**A. Entrar con Google** — `supabase.auth.signInWithOAuth({ provider: 'google' })`
con `redirectTo: ${origin}/auth/callback`. Flujo PKCE en el navegador.

**B. Código al correo (OTP)** — `signInWithOtp({ email })` → el usuario recibe
un código de 6 dígitos → `verifyOtp({ email, token, type: 'email' })`.
Sin contraseña que olvidar, sin tabla de contraseñas, sin fuerza bruta.

**No se ofrece** correo+contraseña (menos superficie de seguridad).

### 6.2 Configuración de Supabase Auth

| Ajuste | Valor |
|---|---|
| Site URL | `https://native.bcandamil5.workers.dev` (y `https://native.com` luego) |
| Redirect URLs | `…/auth/callback`, `http://localhost:5173/**` |
| Confirmar correo | Sí (con OTP es el propio código) |
| OTP expiration | 600 s (10 min) — por defecto 3600 s, mejor más corto |
| Rate limits | por defecto: 30 peticiones/5 min por IP, 60 s entre códigos por usuario |
| SMTP | Resend (Fase 0.6) — sin él, solo 2 correos/hora y solo al equipo |

### 6.3 Flujo de registro completo

```
1. Usuario pulsa «Entrar con Google» o escribe su correo
2. (OTP) Llega código de 6 dígitos → lo ingresa
3. Auth crea el usuario en auth.users
   └─ trigger `al_crear_perfil` → INSERT en perfiles (nick provisional, rango «Andante»)
4. Pantalla de bienvenida (WelcomeView ya existe):
   ├─ Apodo público
   ├─ [Opcional] Código de guía NAT-2026-XXXX → valida contra tabla guias
   ├─ [Opcional] Aceptación explícita de PTI + Términos  ← obligatorio por Ley 1581
   └─ Consentimiento guardado con fecha/hora + versión del texto (prueba legal)
5. Usuario queda en /comunidad con su perfil real
```

**Verificación de guía:** función `validar_credencial_guia(codigo)` que compara
con `guias.credencial`; si coincide → `guias.verificado_en = now()` y el perfil
recibe el distintivo. Si no → error genérico (sin revelar si el código existe).

**Sesión:** supabase-js guarda el token en `localStorage` (implícito/PKCE en SPA).
`supabase.auth.getSession()` al arrancar → hidrata el store de usuario.

### 6.4 Mapeo usuario ↔ datos existentes

- `CURRENT_USER_ID = 'me'` → `auth.uid()`.
- Los datos demo locales quedan asociados al primer usuario real (el propietario)
  o se marcan como `demo = true` con autor ficticio (Fase 3).
- `guides.user_id` enlaza la credencial verificada con el perfil.

---

## 7. Fase 3 — Capa de datos del frontend y migración de datos demo

### 7.1 Hallazgos del mapeo (estado real del código)

- **Cero red**: no hay `fetch`/`axios`/`supabase` en `src/` (grep = 0). Única env:
  `VITE_SITE_URL` (`src/composables/usePageMeta.ts:20`).
- **Identidad fantasma**: todo gira en torno a `CURRENT_USER_ID = 'me'`
  (`src/data/social.ts:5`) — se usa en **27 puntos** del store
  (`src/stores/social.ts` líneas 484…1242). No hay sesión ni `Follow` en TS
  (el grafo es `following[]`/`followers[]` en `SocialState`, `:53-55`).
- **Un store gigante**: `src/stores/social.ts` (1.484 líneas) concentra posts,
  usuarios, follows, notificaciones, retos, moderación y onboarding.
- **Persistencia ya abstraída en 3 puntos** → el adaptador se enchufa ahí sin
  tocar vistas: hidratación `readStorage()` (`:245`), escritura `persistNow()`
  (`:367`) y cola `persist()` con debounce 240 ms (`:417`).
- **Almacenamiento en uso**:

| Clave | Store | Contenido |
|---|---|---|
| `native.social.v2` | `stores/social.ts:39` | Estado social completo (legacy `v1` se migra) |
| `native.guides.v1` | `stores/guides.ts:10` | Expediente de aval de guía |
| `native.cuaderno.v1` | `stores/cuaderno.ts:8` | Rutas/lugares guardados + notas |
| `native.metrics.v1` | `lib/metrics.ts:17` | Eventos de métricas (tope 500) |
| `native-theme` | `composables/useTheme.ts:5` | Tema (se queda local) |
| IndexedDB `native-photos` | `lib/photos-db.ts:11` | Fotos en base64 (avatares y entradas) |

- **16 rutas públicas**, **sin guards** (`src/router/index.ts` no tiene `beforeEach`).
- **Tests**: 89 en 14 archivos. Sin tests de `guides.ts`, `photos-db.ts`, vistas
  `.vue` ni router → son los puntos más frágiles.
- **Ya listos para derechos del usuario**: `src/lib/export-data.ts`
  (`buildUserDataExport`, `downloadUserDataExport`) y el export del cuaderno
  (`stores/cuaderno.ts:185`).

### 7.2 Diseño del adaptador

Nueva dependencia: **`@supabase/supabase-js`** (única dependencia nueva del plan).

```
src/lib/supabase.ts            → cliente (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)
src/lib/api/types.ts           → interfaz FuenteDatos (los mismos tipos de dominio)
src/lib/api/local.ts           → implementación actual (localStorage + semillas)
src/lib/api/remota.ts          → implementación Supabase (PostgREST + auth)
src/lib/api/index.ts           → selector: remota si hay sesión, local si no
```

**Interfaz** (por dominio, no un monstruo): `fuenteUsuarios`, `fuenteEntradas`,
`fuenteComentarios`, `fuenteSeguimientos`, `fuenteNotificaciones`,
`fuenteModeracion`, `fuenteGuias`, `fuenteMetricas`, `fuenteCuaderno`.

**Estrategia incremental** (cada paso deja la app funcionando y commiteado):

| Paso | Qué | Riesgo |
|---|---|---|
| 3a | Cliente Supabase + `fuenteEntradas` en **solo lectura remota** (feed desde la BD, fallback a local si falla) | Bajo |
| 3b | Sesión: `auth.uid()` sustituye a `'me'`; stores reciben `usuarioId` real | Medio |
| 3c | Escrituras de entradas/comentarios/seguidores contra PostgREST | Medio |
| 3d | Resto: notificaciones, retos, moderación, guías, métricas | Medio |
| 3e | **Modo offline**: localStorage pasa a ser *caché* (lee remoto → guarda copia), la PWA mantiene el comportamiento actual sin red | Bajo |

**Regla**: si `fuenteRemota` lanza error de red, se cae a local (como hoy). La
app **nunca** se rompe por falta de backend.

### 7.3 Migración de datos demo (decidido: se migran)

Script `supabase/seed.sql` (o `scripts/migrar-demo.mjs`) que carga:

- Los `SEED_USERS` de `src/data/social.ts:20` → `perfiles` con `demo = true`
  y `auth_id = null` (no son cuentas reales, nadie puede entrar como ellos).
- `SEED_POSTS` (`:141-815`) → `entradas` con `demo = true`.
- `SEED_CHALLENGES` → `retos`.
- El expediente `NAT-2026-0001` → `guias` como **crédito demo** (no verificable
  contra el flujo real hasta que existan credenciales oficiales).
- La credencial real `NAT-2026-0184` (semilla del post de PNN, `:811`) → fila en
  `guias.credencial` para que el propietario pueda probar el registro de guía.
- **Fotos**: no se migran (base64 pesado); las entradas demo quedan sin foto o
  con fotos de marcador comprimidas ≤ 100 KB.

> **Decisión sobre fotos (proprietario, dic-2026): se usará Supabase Storage**
> (5 GB gratis) para avatares y fotos de entradas, ya que en una red social las
> fotos deben verse desde cualquier dispositivo. Se suben ya comprimidas
> (≤1280 px, calidad 0.72 — `src/utils/image.ts:27`), en carpetas por usuario,
> con RLS: solo el dueño sube/borra, todos leen. Si se agota la cuota, el plan
> degrada a guardar solo en el dispositivo (comportamiento actual).

**Limpieza**: al primer login real, el usuario puede borrar la demo con el botón
«reiniciar demo» que ya existe (`ProfileView.vue:198` → `resetDemo()`, `social.ts:1385`).

### 7.4 Variables de entorno

| Variable | Valor | ¿Secreto? |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://jcjfoxqqaaexofreqtvf.supabase.co` | No (pública) |
| `VITE_SUPABASE_ANON_KEY` | clave pública del proyecto (`sb_publishable_…`) | **No** — está pensada para el navegador; la protege RLS |
| `VITE_SITE_URL` | URL del sitio (ya existe) | No |
| Service role key / SMTP / API keys | **Solo** en Supabase y en `.env` local **gitignore** | **Sí** |

`.env.local` (gitignore) para dev; `.env.production` solo con las públicas.

---

## 8. Fase 4 — Reglas de negocio en la base de datos

### 8.1 Toda la validación client-side pasa a SQL

Hoy la validación vive solo en el frontend (hay que replicarla porque RLS es la
única garantía real):

| Regla | Hoy en | Réplica en BD |
|---|---|---|
| Título 4..120, cuerpo 10..1200, ≤6 fotos | `stores/social.ts:979-986`, `ComposeView.vue:156` | `CHECK` en `entradas` + función `crear_entrada()` |
| Comentario 2..500, un solo nivel | `stores/social.ts:864-875` | `CHECK` en `comentarios` + trigger sin respuestas anidadas |
| **2 publicaciones con puntos al día** | `lib/points.ts:157-163` | función `puede_publicar_hoy(uid)` + `CHECK` por conteo diario |
| **20 comentarios/semana** que puntúan | `stores/social.ts:890` | trigger de conteo en `comentarios` |
| **Máx. 20 «útil» por entrada**, 1 por persona | `stores/social.ts:768-792` | `UNIQUE (entrada_id, usuario_id)` en `entradas_utiles` + trigger de conteo |
| Apodo 2..40, handle ≤24 `[a-z0-9._]` único, bio ≤160 | `stores/social.ts:292-1077` | `CHECK` + `UNIQUE` en `perfiles` + sanitizador en SQL |
| Avatar `data:image/*` ≤400.000 chars | `stores/social.ts:1089` | Límite en la función; compresión sigue en cliente |
| Denuncia: motivo 3..120, no auto-denuncia, dedup | `stores/social.ts:1202-1233` | `CHECK` + `UNIQUE` parcial (ver §9) |
| Notificaciones: máx. 40 | `stores/social.ts:843` | trigger que recorta a 40 por usuario |
| Métricas: 500 eventos, strings ≤120, sin PII | `lib/metrics.ts:41-104` | `CHECK` de longitud + `INSERT` solo propio |
| Credencial de guía `NAT-2026-XXXX` | **hoy no valida nada** | función `validar_credencial_guia()` con `CHECK` de formato |

### 8.2 Rangos y moderación

- `es_moderador(uid)` = rango índice ≥ 2 (**Caminante**, ≥100 huellas) — ya
  existe `is_moderador()`; se conserva la semántica de `src/data/ranks.ts:73-76`.
- Las huellas se recalculan en la BD (funión `recalcular_huellas(uid)` llamada
  por triggers al crear entrada/comentar/seguir) para que el rank **no sea
  editable por el cliente**. Hoy `huellas` es un número del cliente = manipulable.
- El gate de moderación actual es de UI (`myRank.index >= 2`,
  `stores/social.ts:1177`): pasa a ser RLS (`es_moderador(auth.uid())`).

### 8.3 Notificaciones por evento (triggers)

| Evento | Notificación |
|---|---|
| Alguien comenta tu entrada | `comentario` |
| Alguien marca «útil» | `util` |
| Alguien te sigue | `seguir` |
| Subes de rango | `rango` |
| Moderador oculta tu entrada | `entrada` (con motivo) |

### 8.4 Cuaderno y métricas

- **Cuaderno** (`native.cuaderno.v1`): rutas/lugares guardados → tablas
  `rutas_guardadas` / `lugares_guardados` + `notas`; las notas ≤600 ya validadas
  (`stores/cuaderno.ts:154`).
- **Métricas**: tabla `eventos_metricas` ya existe; se inserta con
  `security definer` limitado y sin PII (los 8 eventos de `lib/metrics.ts:31-39`).
- **Fotos**: decisión de Fase 0.6/10.6 — si hay Storage, subir comprimidas
  (≤1280 px, calidad 0.72, ya implementado en `utils/image.ts:27`); si no,
  seguir en IndexedDB del dispositivo (la PTI debe decirlo con claridad).

---

## 9. Fase 5 — Moderación, reportes e integridad

### 9.1 Denuncias (`denuncias`)

- `CHECK (reportado_por <> usuario_afectado)` — no auto-denuncias (`social.ts:1214`).
- `UNIQUE (entrada_id, reportado_por) WHERE estado = 'pendiente'` — dedup
  exacto al de `social.ts:1227-1233`.
- Motivo `CHECK (length(motivo) BETWEEN 3 AND 120)`.
- La cola de moderación (`moderationQueue`, `social.ts:1179`) pasa a ser una
  vista SQL `cola_moderacion` filtrada por `es_moderador()`.

### 9.2 Registro de moderación (`registro_moderacion`)

- **Append-only**: sin `UPDATE`/`DELETE` (política `USING (false)` para esas
  acciones) — coherente con el test de inmutabilidad
  (`social.moderation-log.test.ts`).
- Acciones válidas: `ocultar | descartar | restaurar | reportar` (ya las usa el frontend).
- Solo `es_moderador(auth.uid())` inserta; cualquiera autenticado lee lo suyo.

### 9.3 Integridad y estados

- `entradas.estado_moderacion`: `pendiente | oculto | descartado` — oculto
  desaparece del feed para todos salvo autor y moderadores (`hidden` actual).
- `visibilidad`: `publico | seguidores` → RLS: seguidor o propio.
- Borrado en cascada: al eliminar cuenta → entradas, comentarios, seguidores,
  likes y notificaciones; se conservan `registro_moderacion` y `consentimientos`
  (deber legal, art. 17 Ley 1581).
- **Anti-abuso**: funciones de creación con `security definer` y `search_path`
  fijo; límites por usuario (2 entradas/día con puntos, 20 comentarios/semana)
  rechazados con error claro en español.

### 9.4 QA de la Fase 5

Script SQL de pruebas con `set local role` / `auth.uid()` simulado para verificar
cada política (lectura pública, autor ajeno, moderador, seguidor/no seguidor) —
lista concreta en §13.3.

---

## 10. Fase 6 — Privacidad, términos y cumplimiento legal (Ley 1581 de 2012)

> **Marco aplicable:** Ley 1581 de 2012 (hábeas data), Decreto 1377 de 2013,
> Decreto 1074 de 2015 (art. 2.2.2.25.3.1 y siguientes), jurisprudencia de la
> Superintendencia de Industria y Comercio (Resolución 76538 de 2019).

### 10.1 Documentos a crear

| Documento | Contenido mínimo legal | Dónde |
|---|---|---|
| **Política de Tratamiento de la Información (PTI)** | 6 puntos del art. 13 Decreto 1377/2013 (ver 10.2) | `/privacidad` en la SPA |
| **Aviso de Privacidad** | 4 puntos del art. 15 (se muestra al registrarse) | Pantalla de registro |
| **Términos y Condiciones** | Reglas de uso, contenido de la comunidad, moderación | `/terminos` |

### 10.2 PTI — contenido obligatorio (art. 13, Decreto 1377 de 2013)

1. **Responsable:** **NATIVE** — Santa Rosa de Cabal (Risaralda), Colombia ·
   correo de contacto: **contacto@native.com** *(dominio pendiente de crear;
   mientras tanto se usará el correo de la cuenta del propietario y se
   actualizará el texto)*. Nombre completo del propietario: **pendiente** —
   recordatorio abierto (la SIC lo permite como persona jurídica, pero si se
   exige persona natural se reemplaza).
2. **Tratamiento y finalidad:** qué datos se recolectan y para qué.
3. **Derechos del titular** (art. 8 Ley 1581): conocer, actualizar, rectificar,
   suprimir, revocar la autorización, acceder gratis a sus datos, presentar
   quejas ante la SIC.
4. **Área responsable** de atender peticiones, consultas y reclamos.
5. **Procedimiento** para ejercer cada derecho (plazos: consulta 10 días hábiles,
   reclamo 15 días hábiles — art. 14 y 15).
6. **Fecha de entrada en vigencia** y período de vigencia de la base de datos.

### 10.3 Datos que trata NATIVE (inventario para la PTI)

| Dato | Tipo | Finalidad | Obligatorio |
|---|---|---|---|
| Correo electrónico | Personal | Crear cuenta, iniciar sesión, avisos | Sí |
| Nombre de usuario (apodo) | Personal | Identificación en la comunidad | Sí |
| Contenido de publicaciones/comentarios | Personal (voluntario) | Función social de la app | No |
| Foto de perfil | Personal (voluntario) | Identificación | No |
| Código de guía `NAT-2026-XXXX` | Verificación de calidad | Acreditar condición de guía | No |
| Geolocalización (solo si el usuario abre el mapa) | Sensible en algunos casos | Mostrar rutas; **nunca se almacena** | No |
| Métricas de uso anónimas (eventos) | No personal | Mejorar el producto | No |
| Rango y huellas | Derivado | Gamificación de la comunidad | — |

**No se recolectan:** datos sensibles (art. 5), datos de niños/adolescos (la app
es para mayores de 14 años — se informa), ni datos de terceros.

### 10.4 Consentimiento (art. 9 y 12) — cómo lo obtenemos

- **Previo, expreso e informado**: casilla **no premarcada** con enlace a la PTI
  *antes* de crear la cuenta (la SIC sanciona el silencio y las casillas
  premarcadas como consentimiento).
- Se guarda **prueba**: `usuario_id`, `fecha`, `versión del texto`, `ip` en tabla
  `consentimientos` → cumple el deber de conservar copia de la autorización.
- Cambios sustanciales → se notifican a los usuarios antes de aplicarse.
- Menores de 14 años no usan la app (se informa en Términos).

### 10.5 Derechos del titular en el producto (art. 8)

| Derecho | Implementación |
|---|---|
| Conocer / acceder gratis a sus datos | **Exportar mis datos** → JSON descargable (`src/lib/export-data.ts` ya existe, se conecta al backend) |
| Rectificar | Editar perfil (apodo, bio, foto) |
| Suprimir / revocar | **Eliminar cuenta** → borrado en cascada de publicaciones, comentarios y perfil; auth eliminado. Queda el `consentimiento` mínimo y el registro de moderación si hay denuncias (deber legal de conservar) |
| Ser informado del uso | Esta misma PTI |
| Quejarse ante la SIC | Se informa en la PTI: www.sic.gov.co |

### 10.6 Deberes del responsable (art. 17) — checklist

- [ ] Copia de la autorización conservada (tabla `consentimientos`).
- [ ] Información bajo seguridad: RLS + mínimo privilegio + rotación de secretos.
- [ ] Consultas y reclamos atendidos en plazo (10/15 días hábiles) — correo de contacto en la PTI.
- [ ] Manual interno de políticas (este documento).
- [ ] Prohibido publicar datos personales de terceros sin autorización (en Términos).
- [ ] Datos de prueba no contienen información real de personas.

---

## 11. Seguridad (checklist de implementación)

| Área | Medida |
|---|---|
| Secretos | Nunca en el repo ni en el build. `VITE_*` = solo públicos. Service role key **solo** en Supabase |
| RLS | Habilitado en **todas** las tablas desde el día 1; sin políticas de `USING (true)` para escritura |
| Credenciales de guía | No se puede enumerar (mensaje de error genérico) |
| Rate limiting | Límites de Supabase Auth + límites por usuario en tablas (X acciones/día) |
| Inyección SQL | Todo por PostgREST/parametrizado; funciones `security definer` con `search_path` fijo |
| XSS | Vue escapa por defecto; prohibido `v-html` con contenido de usuarios |
| Headers | Cloudflare añade HSTS/CSP básicos; revisar `not_likely` de CSP con la PWA |
| Tokens | Rotar al terminar: contraseña Postgres, tokens Cloudflare |
| Export/borrado | Flujos del10.5 |
| Dependencias | `npm audit` en CI; sin dependencias nuevas innecesarias (coste 0) |

---

## 12. Costos (verificado 14 dic 2026)

| Servicio | Plan | Límite | Coste |
|---|---|---|---|
| Supabase | Free | 500 MB BD, 5 GB storage, 2 correos/h (sin SMTP), Auth ilimitado | $0 |
| Resend | Free | **3.000 correos/mes, 100/día, 3 dominios** | $0 |
| Cloudflare Workers | Free | 100.000 peticiones/día (estáticos, ni se acerca) | $0 |
| Google OAuth | Gratis | Sin coste | $0 |
| Dominio `native.com` | Ya pagado al registrador | — | (ya cancelado) |
| **Total** | | | **$0/mes** |

---

## 13. Plan de pruebas

1. **Unitarios existentes:** los 89 tests siguen en verde tras cada fase (CI local antes de cada commit).
2. **Nuevos tests de la capa de datos:** adaptador con fuente local (mock) y remota (mock de PostgREST).
3. **RLS (SQL):** script que, con `auth.uid()` simulado, verifica:
   lectura pública de `entradas`, que un usuario no edita la de otro, que solo moderadores ocultan, que un seguidor ve `seguidores`.
4. **Auth E2E manual:** Google login, OTP login, código de guía válido/inválido, sesión persistente, logout.
5. **Legal:** verificar que el registro **no avanza** sin consentimiento y que la exportación/eliminación funciona.
6. **QA en navegador real** (headless Chrome) como hasta ahora, + móvil.

---

## 14. Cronograma por fases y preguntas abiertas

| Fase | Contenido | Dependencias |
|---|---|---|
| **0** | Cuentas: NS IONOS, Resend, Google OAuth, SMTP | Usuario (NS + Google) |
| **1** | Esquema en español + migración limpia | — |
| **2** | Auth (Google + OTP) + vistas de login/registro | Fase 0 |
| **3** | Adaptador de datos + migración de datos demo | Fase 1 |
| **4** | RLS de negocio, rangos, notificaciones | Fase 1-3 |
| **5** | Moderación, reportes, métricas | Fase 3-4 |
| **6** | PTI, aviso, términos, export/borrado | Fase 2 (registro) |
| **7** | QA completo + despliegue + rotación de secretos | Todas |

**Preguntas resueltas (14 dic-2026, decisiones del propietario):**

1. ~~¿Correo de contacto público?~~ → **contacto@native.com** (se crea el correo
   con el dominio; hasta entonces, el correo del propietario como sustituto).
2. ~~¿Responsable de la PTI?~~ → **NATIVE · Santa Rosa de Cabal (Risaralda)**.
   *Recordatorio abierto: falta el nombre completo del propietario si la SIC lo exige.*
3. ~~¿Fotos en Storage o en el dispositivo?~~ → **Supabase Storage** (ver §7.3).
4. ~~¿Cuándo se activa `native.com`?~~ → **Al final del proyecto**. *Pendiente:
   cambiar NS en IONOS a `aisha.ns.cloudflare.com` / `gerardo.ns.cloudflare.com`
   (gratis) — es el paso que desbloquea Resend y, con él, el envío de códigos
   de acceso a los usuarios.*

---

*Documento vivo: se actualiza en cada fase. Fuente de verdad del estado del
código: los tests y el propio repositorio.*
