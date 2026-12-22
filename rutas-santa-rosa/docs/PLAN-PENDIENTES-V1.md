# NATIVE · Plan de pendientes (parte del agente)

> Todo lo que le toca al agente para dejar el proyecto terminado. Lo que depende
> del propietario vive en su propia sección al final (Fase 0 del
> `PLAN-BACKEND-V2.md`).
> **Reglas fijas:** coste **0 USD**, paleta y tipografías sin tocar, nada a
> Cloudflare sin el visto bueno «está bien», comunicación en español.
> **Fecha:** 22 de diciembre de 2026.

---

## 1. Estado real (verificado en el código hoy)

| Fase (PLAN-BACKEND-V2) | Estado | Evidencia |
|---|---|---|
| 1 · Esquema en español | ✅ Hecha | 16 tablas en español, 52 políticas RLS, migraciones `0001`–`0005` |
| 2 · Auth y cuentas | ✅ Hecha | Login con contraseña (`AccesoView`, `stores/sesion.ts`), perfil al registrar (`0003`), avatares en Storage (`0004`), eliminar cuenta (`0005`) |
| 3 · Capa de datos + datos demo | ❌ **Pendiente** | No existe `src/lib/api/`; `supabase` solo se usa en `sesion.ts`; todo el contenido sigue en `localStorage` |
| 4 · Reglas de negocio en SQL | ❌ **Pendiente** | Solo `es_moderador()` y `al_crear_usuario()`; sin límites diarios, sin recálculo de huellas, sin triggers de notificación |
| 5 · Moderación e integridad | ⬜ Parcial | Tablas `denuncias`/`registro_moderacion` creadas con RLS; falta la cola `cola_moderacion`, dedup y append-only |
| 6 · Privacidad y legal | ⬜ Parcial | `/privacidad` ✅, `consentimientos` ✅, `export-data.ts` ✅, `eliminar_mi_cuenta()` ✅; **falta `/terminos`** y confirmar el aviso de privacidad en el registro |
| 7 · QA + despliegue + rotación | ⬜ Parcial | QA frontend ✅ (98 tests, Lighthouse 100/100/100, axe 0); **rotación de credenciales pendiente** |
| Frontend · Animaciones/UX | ✅ Hecha (22 dic) | GSAP + `v-reveal`, icono de sesión, hoja del mapa con arrastre — desplegado en `4f212f91` |

---

## 2. Tareas de mi parte (por orden)

### T1 · Mapa en vivo con GPS — *prioridad alta, esfuerzo S*

**Qué:** capa de «estás aquí» en los mapas de NATIVE (`/mapa` y `/explorar`).

- `navigator.geolocation.watchPosition` con permiso explícito y botón propio
  (nunca se pide solo: la PTI dice que la geolocalización **no se almacena**).
- Marcador con halo pulsante + brújula opcional; ajuste de la vista del mapa
  (`easeTo`) solo la primera vez, para no pelear con el dedo del usuario.
- Círculo de precisión (`accuracy`), estados de error claros en español
  (permiso denegado, sin señal, GPS apagado) y opción «centrar en mí».
- Solo MapLibre + API del navegador → **coste 0** y sin dependencias nuevas.
- Al salir de la vista se detiene el `watchPosition` (limpieza SPA, igual que
  con los ScrollTriggers).

**Criterio de aceptación:** en `/mapa` el marcador sigue la posición real; si
se deniega el permiso, la app sigue íntegra y explica cómo habilitarlo;
`vue-tsc` + 98 tests + build en verde; captura en producción aprobada.

### T2 · Fase 3 — Capa de datos y datos demo — *prioridad alta, esfuerzo L*

**Qué:** que la comunidad sea real (multiusuario) en vez de `localStorage`.

- `src/lib/api/` con la interfaz `FuenteDatos` del plan: `local.ts` (lo que ya
  hay) y `remota.ts` (PostgREST), selector en `index.ts`.
- Pasos incrementales 3a→3e, cada uno commiteado con todo en verde:
  1. **3a** lectura remota de `entradas` con caída a local si falla la red.
  2. **3b** `auth.uid()` sustituye a `CURRENT_USER_ID = 'me'`.
  3. **3c** escrituras de entradas/comentarios/seguidos.
  4. **3d** notificaciones, retos, moderación, guías, métricas.
  5. **3e** `localStorage` pasa a caché offline (la PWA no se rompe sin red).
- **Migración de datos demo** (`scripts/migrar-demo.mjs`): `SEED_USERS` →
  `perfiles` con `demo = true`, `SEED_POSTS` → `entradas` demo, retos y
  credenciales (`NAT-2026-0184` real para poder probar el aval de guía).
- Tests nuevos del adaptador con PostgREST simulado.

**Criterio de aceptación:** dos cuentas reales ven y comentan la misma entrada;
con la red caída la app sigue funcionando en local; 98 tests + nuevos en verde.

### T3 · Fase 4 — Reglas de negocio en la BD — *esfuerzo M (tras T2)*

- Migración `0006_reglas_negocio.sql`: `CHECK` de título/cuerpo/comentario,
  **2 publicaciones con puntos al día**, **20 comentarios/semana**,
  «útil» único por persona, apodo/handle con `UNIQUE` y sanitización.
- `recalcular_huellas(uid)` por triggers → el rango deja de ser manipulable
  desde el cliente.
- **Triggers de notificación** (§8.3 del plan): comentario, útil, seguir,
  subida de rango, moderación → tabla `notificaciones` con recorte a 40.
- Todas las funciones con `security definer` y `search_path` fijo; errores en
  español.

**Criterio de aceptación:** script SQL de pruebas con `auth.uid()` simulado que
verifica cada regla (lectura, denegación 42501, límite diario).

### T4 · Fase 5 — Moderación e integridad — *esfuerzo M*

- Vista `cola_moderacion` filtrada por `es_moderador()`.
- `denuncias`: sin auto-denuncia, dedup `UNIQUE` parcial mientras está
  pendiente, motivo 3..120.
- `registro_moderacion` **append-only** (`USING (false)` en UPDATE/DELETE).
- Borrado en cascada de la cuenta respetando lo legal (se conservan
  `consentimientos` y `registro_moderacion`).

### T5 · Fase 6 — Lo que falta de legal — *esfuerzo S*

- **`/terminos`** (Términos y Condiciones): reglas de la comunidad, moderación,
  contenido, mayoria de 14 años, prohibición de datos de terceros.
- Confirmar/instalar el **aviso de privacidad + casilla no premarcada** en el
  registro (`WelcomeView`) y que no avanza sin consentimiento.
- Revisar que la PTI de `/privacidad` refleje el estado actual (login con
  contraseña, geolocalización no almacenada, Storage de fotos).

### T6 · Imágenes con la skill instalada — *prioridad media, esfuerzo S*

- Conseguir la clave **gratuita** de `inference.sh` (necesita registro; si el
  registro exige tarjeta, se descarta y se avisa).
- Usar `ai-image-generation` para: portadas de rutas sin foto, arte de la
  sección de comunidad o imágenes de la PWA — siempre comprimidas
  (≤1280 px, calidad 0.72) y sin romper la estética de la paleta.
- Aplicar lo aprendido con **`maplibre-cartography`** al estilo del mapa
  (legibilidad de etiquetas y jerarquía), solo si mejora lo actual.

### T7 · Cierre — QA final y rotación de credenciales — *al final*

- QA E2E completo (registro, login, publicar, comentar, moderar, exportar,
  eliminar cuenta) + móvil.
- **Rotar credenciales** que pasaron por el chat: contraseña Postgres, token
  Cloudflare, token Supabase, token de Resend cuando exista.
- `npm audit` + revisión de que no queden secretos en el repo.

---

## 3. Bloqueado por el propietario (no puedo hacerlo yo)

| # | Acción | Desbloquea |
|---|---|---|
| 0.1 | Cambiar NS de `native.com` en IONOS → `aisha.ns.cloudflare.com` / `gerardo.ns.cloudflare.com` | Resend (0.2) |
| 0.2 | Cuenta Resend (gratis) + verificar el dominio | Correos de acceso (OTP) |
| 0.3 | Proyecto Google Cloud → OAuth Client Web | «Entrar con Google» |
| — | Decidir si seguimos con OTP además de la contraseña | Fase 2 completa |

---

## 4. Orden propuesto y estimación

| Orden | Tarea | Esfuerzo | Depende de |
|---|---|---|---|
| 1 | **T1** Mapa en vivo con GPS | S | — |
| 2 | **T2** Fase 3: capa de datos | L | — |
| 3 | **T3** Fase 4: reglas en SQL | M | T2 |
| 4 | **T4** Fase 5: moderación | M | T2, T3 |
| 5 | **T5** Términos + consentimiento | S | — |
| 6 | **T6** Imágenes con skill | S | Clave gratuita |
| 7 | **T7** QA + rotación | S | Todas |

*Cada tarea se presenta con captura y espera el «está bien» antes de
commit + deploy, como hasta ahora.*

---

*Documento vivo. Fuente de verdad del estado: este plan, las migraciones de
`supabase/migrations/` y los tests.*
