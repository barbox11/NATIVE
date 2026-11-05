# Plan de proyecto — Rutas de Santa Rosa de Cabal
### PWA colaborativa de senderos, ríos, ciclorrutas y zonas de acampada

> Documento de planificación técnica. Base: 19 flujos de usuario + modelo de datos Supabase/PostgreSQL con PostGIS.
> Stack decidido: **Vue 3 + TypeScript + Vite**.

---

## 1. Resumen y alcance

| Aspecto | Decisión |
|---|---|
| Tipo de producto | PWA instalable (móvil primero) |
| Costo | Gratis para usuarios |
| Mapa | OpenStreetMap (MapLibre GL + PMTiles para offline) |
| Backend | Supabase (Auth + PostgreSQL + PostGIS + Storage + Realtime) |
| Hosting | Cloudflare Pages (recomendado) / Vercel / Netlify |
| Contenido inicial | 15–20 lugares reales con fotos antes de abrir |
| Idioma | Español (Colombia), preparado para i18n |

**Roles:** visitante, usuario, moderador/guía local, administrador.

---

## 2. Stack técnico recomendado

### Núcleo
| Área | Tecnología | Motivo |
|---|---|---|
| Framework | **Vue 3 + `<script setup lang="ts">`** | Composition API, tipado fuerte, reactividad simple |
| Build | **Vite 6+** | Rápido, estándar en Vue, ecosistema PWA |
| Lenguaje | **TypeScript estricto** | Contratos claros en 19 flujos y datos geoespaciales |
| Router | **Vue Router 4** | Rutas por flujo + deep links (compartir rutas) |
| Estado | **Pinia** (setup stores) | Estado global: sesión, filtros, cola offline |
| PWA | **vite-plugin-pwa (Workbox)** | Instalación, caché, service worker, background sync |
| Datos offline | **Dexie (IndexedDB)** | Cola local, rutas descargadas, sync |
| Backend | **@supabase/supabase-js** | Auth, PostgREST, Storage, Realtime |
| Mapa | **MapLibre GL JS + PMTiles** | Vectorial, offline real, sin API key |
| Geo utilidades | **@turf/turf** | Distancia, elevación, punto en polígono, buffers |
| GPX | **@tmcw/togeojson + fast-xml-parser** | Parsear GPX/TCK/KML con validación |
| Gráficas | **Chart.js 4** (informe) + SVG propio (perfil de elevación) | Ligero, accesible |
| Exportar PDF/imagen | **html-to-image + jsPDF** | Informe mensual exportable |
| Iconos | **lucide-vue-next** | SVG, sin emojis, accesible |
| Validación | **vee-validate + zod** | Formularios y esquemas compartidos |
| Tests | **Vitest + @vue/test-utils + Playwright** | Unit, componente y E2E |
| Lint/format | **ESLint + Prettier** (o Biome) | Consistencia |

### Por qué no otras opciones
- **Leaflet**: más simple, pero el offline vectorial con PMTiles es más limpio en MapLibre.
- **Maps propios/Google**: costo y dependencia de API key; OSM + MapLibre es gratis.
- **Nuxt**: no se necesita SSR; una SPA + PWA es más simple y barata de hospedar.
- **React/Svelte**: pediste Vue; además Vue encaja bien con equipos pequeños.

---

## 3. Decisión: Tailwind CSS vs CSS plano

### Recomendación: **Tailwind CSS v4 + variables CSS + CSS con `scoped` para piezas complejas**

No es "Tailwind *o* CSS": la mejor opción para este proyecto es un **híbrido**, donde Tailwind es la capa base y el CSS propio se reserva para lo que Tailwind no cubre bien.

| Criterio | Tailwind v4 | CSS plano/SCSS | Veredicto |
|---|---|---|---|
| Velocidad para 19 flujos y decenas de componentes | Alta | Media | Tailwind |
| Consistencia de espaciado/tipografía/color | Alta (tokens) | Depende del equipo | Tailwind |
| Modo oscuro y responsive | Nativo (`dark:`, breakpoints) | Manual | Tailwind |
| Curva de aprendizaje | Media (clases largas) | Baja | CSS |
| Control fino en mapa, perfil de elevación, animaciones | Limitado | Total | CSS scoped |
| Peso final | Muy bajo (purga) | Bajo | Empate |
| Mantenibilidad a largo plazo | Buena si se extraen componentes | Buena si hay design system | Empate |

**Conclusión:** adoptar **Tailwind v4** como capa principal, definiendo un **design system propio con `@theme` y variables CSS** (para no caer en estética genérica), y usar **`<style scoped>`** para: estilos internos de MapLibre, perfil de elevación, animaciones complejas y overrides de terceros.

**Configuración base (Vite):**
```bash
npm install tailwindcss @tailwindcss/vite
```
```ts
// vite.config.ts
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({ plugins: [vue(), tailwindcss()] })
```
```css
/* src/styles/main.css */
@import "tailwindcss";
@theme {
  --color-primary: #15803D;      /* verde naturaleza */
  --color-secondary: #059669;
  --color-accent: #D97706;       /* ámbar sol */
  --color-background: #F0FDF4;
  --color-foreground: #0F172A;
  --font-display: "Fraunces", serif;
  --font-sans: "Plus Jakarta Sans", sans-serif;
}
```

> Cuándo elegir CSS puro: si el equipo es pequeño, no hay diseñador y se prefiere cero dependencias. Aun así, para 19 flujos recomiendo Tailwind por velocidad y consistencia.

---

## 4. Sistema de diseño

**Dirección estética:** *natural / editorial de montaña* — verde profundo, ámbar sol, superficies limpias, textura sutil. Nada de gradientes morados genéricos.

| Token | Valor |
|---|---|
| Primario | `#15803D` (verde sendero) |
| Secundario | `#059669` (verde agua) |
| Acento/CTA | `#D97706` (ámbar sol) |
| Fondo | `#F0FDF4` |
| Texto | `#0F172A` |
| Peligro | `#DC2626` |
| Display | **Fraunces** (serif orgánica, con carácter) |
| Body | **Plus Jakarta Sans** (legible, moderna) |

**Reglas transversales (flujo 19):**
- Contraste mínimo 4.5:1; foco visible; navegación por teclado.
- Objetivos táctiles ≥ 44×44 px; feedback de carga; `prefers-reduced-motion`.
- Iconos SVG (Lucide), nunca emojis como iconos.
- Responsive en 375, 768, 1024, 1440 px.
- Modo claro/oscuro con tokens semánticos.

---

## 5. Arquitectura del frontend

```
rutas-santa-rosa/
├─ public/
│  ├─ icons/                 # iconos PWA
│  └─ tiles/                 # PMTiles de la zona (offline)
├─ src/
│  ├─ main.ts
│  ├─ App.vue
│  ├─ router/
│  │  └─ index.ts            # rutas + guards de sesión/rol
│  ├─ stores/
│  │  ├─ auth.ts
│  │  ├─ map.ts
│  │  ├─ offline.ts          # cola de sincronización
│  │  └─ notifications.ts
│  ├─ composables/
│  │  ├─ useGeolocation.ts
│  │  ├─ useGpx.ts
│  │  ├─ useOfflineQueue.ts
│  │  ├─ useRouteStats.ts
│  │  └─ useElevationProfile.ts
│  ├─ lib/
│  │  ├─ supabase.ts
│  │  ├─ db.ts               # Dexie
│  │  ├─ map.ts              # MapLibre + PMTiles
│  │  └─ turf.ts
│  ├─ features/
│  │  ├─ auth/               # flujo 1
│  │  ├─ explore/            # flujo 2
│  │  ├─ place-detail/       # flujo 3
│  │  ├─ reviews/            # flujo 4
│  │  ├─ routes-upload/      # flujo 5
│  │  ├─ offline-download/   # flujo 6
│  │  ├─ activities/         # flujo 7
│  │  ├─ moderation/         # flujo 8
│  │  ├─ profile/            # flujo 9
│  │  ├─ onboarding/         # flujo 10
│  │  ├─ propose-place/      # flujo 11
│  │  ├─ suggest-edit/       # flujo 12
│  │  ├─ gps-recording/      # flujo 13
│  │  ├─ safety/             # flujo 14
│  │  ├─ sync/               # flujo 15
│  │  ├─ notifications/      # flujo 16
│  │  └─ admin/              # flujo 17
│  ├─ components/            # UI compartida (botones, cards, modales)
│  ├─ styles/                # tokens + Tailwind
│  └─ types/                 # tipos TS + tipos generados de Supabase
├─ supabase/
│  ├─ migrations/
│  │  └─ 0001_esquema_inicial.sql
│  └─ seed.sql               # 15–20 lugares iniciales
├─ tests/
│  ├─ unit/
│  ├─ components/
│  └─ e2e/
├─ .env.example
├─ vite.config.ts
├─ tsconfig.json
└─ package.json
```

**Principios Vue (skill aplicada):**
- `<script setup lang="ts">` siempre.
- Estado mínimo con `ref`/`reactive`; derivar con `computed`.
- Componentes pequeños; contenedor + formulario + lista + acciones.
- Lógica reutilizable en `composables/`; Pinia con setup stores.
- Contratos tipados con `defineProps` / `defineEmits`.

---

## 6. Modelo de datos (Supabase / PostGIS)

Se generará el archivo **`supabase/migrations/0001_esquema_inicial.sql`** con:

- **Enums:** `user_role`, `place_type`, `route_category`, `difficulty`, `visibility`, `review_state`, `access_type`, `activity_type`, `alert_kind`, `report_state`.
- **Tablas:** `profiles`, `emergency_contacts`, `places`, `routes`, `reviews`, `review_helpful`, `photos`, `favorites`, `downloads`, `activities`, `alerts`, `reports`, `suggestions`, `notifications`, `badges`, `user_badges`.
- **Vistas:** `monthly_km`, `route_stats`, `places_public`.
- **Índices:** GIST en `places.location` y `routes.geom`; índices FK; únicos en `reviews` (user+route / user+place), `activities.client_uuid`.
- **RLS:** políticas para perfiles, contenido aprobado vs pendiente, moderación, datos privados, reseñas, alertas, reportes.
- **Triggers:** recalcular promedio (`route_stats`), crear perfil al registrarse, `updated_at`.
- **Storage:** buckets `gpx` y `fotos` (límite 2 MB por imagen).
- **Seed:** 15–20 lugares reales verificados.

**Nota:** el documento original decía que el script estaba en `esquema-rutas-santa-rosa.sql`, pero ese archivo no existe en el sistema; se generará desde cero respetando el modelo descrito.

---

## 7. Fases de construcción (según orden sugerido)

### Fase 0 — Fundaciones (1–2 semanas)
- Scaffold Vue 3 + TS + Vite.
- Tailwind v4 + design tokens + tipografía.
- PWA (manifest, service worker, iconos).
- Cliente Supabase + `.env`.
- Migración SQL inicial + seed.
- Router, layout, sistema de componentes base.
- CI: lint, typecheck, tests.

### Fase 1 — Versión inicial (flujos 1, 2, 3, 4, 10, 18)
- Auth (correo/Google, verificación, recuperar clave).
- Mapa con pines, filtros, búsqueda, "cerca de mí".
- Detalle con fotos, alertas, reviews.
- Calificar/comentar con fotos.
- Onboarding de 3 pantallas + permisos contextuales.
- Estados vacíos y errores.

### Fase 2 — Rutas y offline (flujos 5, 6, 13)
- Subir ruta (GPX / dibujar / grabar).
- Cálculo de distancia, desnivel, tiempo.
- Descarga offline (GPX + fotos + PMTiles) en IndexedDB.
- Grabación GPS con recuperación de sesión.

### Fase 3 — Contribución y seguridad (flujos 11, 12, 14, 15)
- Proponer lugar (con zonas frágiles ocultas).
- Sugerir corrección.
- Seguridad: alertas, clima, compartir ubicación, emergencia.
- Sincronización con cola y resolución de conflictos.

### Fase 4 — Comunidad y administración (flujos 7, 8, 9, 16, 17)
- Registrar actividad + informe mensual (gráficas, insignias, exportar).
- Moderación, reportes y alertas.
- Perfil, privacidad y cuenta.
- Notificaciones.
- Panel de administración.

### Transversal — Flujo 19
- Términos, privacidad, habeas data (Ley 1581).
- Aviso de riesgo y reglas "no dejar rastro".
- Sostenibilidad (límites free tier, aliados, donaciones).

---

## 8. Calidad y criterios de aceptación

- **Accesibilidad:** WCAG 2.2 AA; foco visible; contraste 4.5:1; teclado.
- **Rendimiento:** LCP < 2.5 s; CLS < 0.1; mapa interactivo < 3 s en 3G rápido.
- **Offline:** la app abre sin red y muestra lo descargado; cola sincroniza al reconectar.
- **Tests:** unit + componente + E2E en flujos críticos; cobertura objetivo 80% en lógica de negocio.
- **Seguridad:** RLS en todas las tablas; sin secretos en el cliente salvo `anon key`.
- **Privacidad:** ocultar inicio/fin cerca de casa; redondear ubicación de zonas frágiles (~1 km).

---

## 9. Riesgos y pendientes

| Riesgo | Mitigación |
|---|---|
| Límites del plan free de Supabase | Cuantificar storage (fotos/GPX) y ancho de banda; comprimir imágenes; evaluar plan pago |
| Tamaño de tiles offline | Usar PMTiles por zona; limitar zoom; descarga bajo demanda |
| Precisión GPS y batería | Filtro de puntos, modo ahorro, recuperación de grabación |
| Push notifications | Requiere backend (Supabase Edge Function + Web Push) |
| Documentos legales | Redactar con asesoría legal (Ley 1581) |
| Moderación inicial | Asignar primer admin manualmente y definir SLA |
| Insignias automáticas | Implementar función/trigger tras estabilizar actividades |

---

## 10. Próximos pasos

1. **Aprobar este plan** (stack, Tailwind, arquitectura).
2. Crear el scaffold del proyecto y la migración SQL.
3. Cargar 15–20 lugares reales (seed).
4. Implementar Fase 1 y desplegar una preview en Cloudflare Pages.

> Una vez aprobado, empiezo por el scaffold + esquema SQL + mapa base.

---

## 11. Estado de la implementación — Flujo 2 (Explorar el mapa)

**Proyecto:** `rutas-santa-rosa/` · Vue 3.5 + TS + Vite 8 + Pinia + Vue Router + MapLibre GL v6.

### Lo que ya funciona

| Pieza | Detalle |
|---|---|
| Panel de guía (escritorio) | Marca, titular editorial, buscador, chips de categoría, listado con orden y filtros. |
| Mapa a pantalla completa | Basemap topográfico, pines por categoría, zoom, escala, lectura de coordenadas del centro. |
| Ficha del lugar | Tarjeta flotante sobre el mapa en escritorio; dentro de la hoja inferior en móvil (`Teleport`). |
| Hoja inferior (móvil) | Arrastrable / con clic: 58dvh → 88dvh; al expandir se ocultan buscador y chips. |
| Filtros avanzados | Cajón lateral (escritorio) / bottom sheet (móvil): dificultad, distancia, niños, mascotas, sin señal. |
| Buscador | Filtra por nombre, descripción y municipio; atajo `/`; estado vacío con acciones. |
| Geolocalización | Botón «Cerca de mí»: ordena por cercanía, marcador propio y reencuadre. |
| Enlaces profundos | `/?lugar=<id>` sincronizado con la selección (`router.replace`). |
| Accesibilidad | Foco visible, `aria-pressed`, roles de diálogo, textos `sr-only`, cierre con `Esc`, `prefers-reduced-motion`. |

### Decisiones técnicas anotadas

- **Tailwind v4 instalado** (tokens en `@theme`), pero la mayoría del acabado va en CSS `scoped` con variables: menos clases en plantilla y control fino de detalles.
- **Basemap:** OpenTopoMap (libre, con atribución). Solo para desarrollo; en producción hace falta un proveedor con contrato o PMTiles propios.
- **Worker de MapLibre:** se fuerza `setWorkerUrl()` con `?worker&url` y `worker.format: 'es'` en Vite, porque la ruta por `import.meta.url` se rompe en el build de producción.
- **Datos:** 14 lugares de muestra en `src/data/places.ts` hasta conectar Supabase.

### Pendientes conocidos

- Bundle de ~1,2 MB (MapLibre); conviene cargar el mapa con `defineAsyncComponent` para acelerar el primer pintado.
- Buscar, guardar y filtrar son locales: falta persistencia (Supabase) y la ficha completa (Flujo 3).
- Falta auditar contraste real con herramienta automática y probar en Safari/iOS.

