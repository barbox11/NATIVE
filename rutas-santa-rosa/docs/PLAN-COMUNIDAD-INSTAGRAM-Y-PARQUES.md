# Plan · Comunidad tipo Instagram y rutas en parques nacionales

> Fecha: 20 de noviembre de 2026.
> Estado: propuesta para aprobar antes de tocar código.
> Base: `docs/ESTUDIO-FRONTEND.md`, `docs/PLAN-RED-SOCIAL.md` y el frontend actual.
> Regla: este documento no sustituye una autorización de Parques Nacionales Naturales
> ni asesoría jurídica. Los requisitos legales deben verificarse con la autoridad antes
> de producción.

## 1. Lo que propongo

Dos frentes que se cruzan:

1. **Parques nacionales con acceso responsable.** Las rutas dentro de un área protegida
   muestran el perímetro, los puntos de entrada y la exigencia de un guía u operador
   avalado. No se puede publicar una salida guiada dentro del parque sin declarar y
   validar ese aval.
2. **Comunidad con gramática de Instagram, identidad NATIVE.** Feed, historias,
   perfiles con cuadrícula, explorar, guardados, compartir y notificaciones. Sin copiar
   la estética ni convertir la montaña en una máquina de vanidad.

La comunidad no debe ser “Instagram de montaña”. Debe sentirse como **el cuaderno de
campo compartido del territorio**, con la fluidez de Instagram.

## 2. Lo que aprendimos de Instagram (2026)

Instagram organiza la experiencia en estas capas:

| Capa | Cómo funciona | Qué adaptar a NATIVE |
| --- | --- | --- |
| Feed de inicio | Ranking por actividad, historial, información del post y del autor; señales como guardados, compartidos, comentarios y tiempo de lectura. | Feed “Reciente” + “Para ti” con ranking explicable; priorizar salidas y reportes útiles. |
| Stories | Contenido efímero de 24 h, destacados, encuestas, stickers y ubicación. | “Estado del sendero” de 24 h: niebla, creciente, basura, paso cerrado; destacados por ruta. |
| Reels | Video corto vertical, descubrimiento, series, remix y prueba A/B. | “Rutas en 30 s”: previa visual de una salida; no es prioridad de la primera fase. |
| Explore / búsqueda | Intereses, ubicación, cuentas sugeridas y búsqueda por lugar o etiqueta. | Explorar por mapa, ruta, vereda, etiqueta y persona; búsqueda con resultados mixtos. |
| Perfil | Cuadrícula, destacados, seguidores/seguidos, etiquetadas, edición y reordenación. | Cuadrícula de entradas, destacados de rutas, insignias y aval de guía. |
| Crear | Carrusel, caption, música, colaboraciones, borradores y programación. | Carrusel de fotos, datos de salida, ruta/lugar, visibilidad y borrador offline. |
| DM / coordinación | Mensajes 1:1 y grupales, notas, contenido efímero, feeds compartidos. | “Quedadas”: coordinar una salida con guía y cupo; no chat abierto en la primera fase. |
| Guardados | Colecciones privadas y búsqueda dentro de guardados. | Cuaderno con colecciones por ruta, vereda y temporada. |
| Notificaciones | Agrupadas por tipo, con preferencias y controles. | Seguir, útil, comentario, mención, aval de guía y reporte confirmado. |
| Seguridad | Reportar, bloquear, silenciar, restringir, filtrar comentarios y cuentas de menores. | Reporte de abuso, bloqueo, moderación por rangos y aviso de riesgo en alta montaña. |

### Lo que NO conviene copiar

- Contadores de “me gusta” como medida principal de valor.
- Recomendación opaca que prioriza rabia o morbo.
- Reels infinitos de desconocidos en una app de seguridad en montaña.
- Ubicación exacta de personas o de especies sensibles.
- Métricas de vanidad sin relación con huellas, salidas verificadas o reportes útiles.

### Principios de adaptación

1. **El territorio manda:** la ruta, el lugar y el estado del sendero son el centro.
2. **La foto es contexto, no producto:** el dato de salida y la advertencia pesan más.
3. **Progreso con consecuencias:** huellas y avales, no solo seguidores.
4. **Comunidad cuidada:** toda interacción social tiene una salida de moderación.
5. **Funciona en el monte:** borradores, cola offline y lectura sin señal.
6. **Identidad propia:** papel, tinta, sello y topografía; nada de neón ni glassmorphism.

## 3. Frente A · Rutas dentro de parques nacionales

### 3.1 Qué debe pasar en el producto

- La ficha de ruta avisa si la ruta está dentro de un área protegida.
- El mapa muestra el **perímetro del parque**, no solo el sendero.
- El mapa tiene un **modo parque** que limita la navegación al perímetro más un margen
  de aproximación, y muestra los **puntos de entrada autorizados**.
- Si la ruta exige guía, la ficha explica por qué y qué documentos debe tener quien
  guía.
- Publicar una salida guiada dentro del parque exige declarar guía u operador avalado.
- Un guía u operador puede **solicitar el aval** y cargar documentos; el estado se ve
  en su perfil.
- Los avales vencidos bloquean nuevas publicaciones y muestran un aviso de renovación.

### 3.2 Modelo de datos propuesto

```ts
type ProtectedAreaKind = 'pnn' | 'sff' | 'rn' | 'distrito'

interface ProtectedArea {
  id: string
  name: string
  kind: ProtectedAreaKind
  authority: string
  /** Polígono oficial o simplificado, con fuente y fecha. */
  boundary: GeoJSON.Polygon | GeoJSON.MultiPolygon
  boundaryQuality: 'official' | 'simplified'
  dataSource: string
  /** Margen visual para el modo parque. */
  bufferKm: number
  entryPoints: ProtectedAreaEntry[]
  requiresAuthorizedGuide: boolean
  bookingLeadDays: number
  maxGroupSize: number
  officialUrl: string
}

interface ProtectedAreaEntry {
  id: string
  name: string
  lat: number
  lng: number
  authorized: boolean
  note: string
}
```

En rutas:

```ts
interface Route {
  // ...
  protectedAreaId?: string
  requiresAuthorizedGuide?: boolean
  entryPointId?: string
  permitRequired?: boolean
  bookingLeadDays?: number
  maxGroupSize?: number
}
```

En credenciales:

```ts
type GuideKind = 'persona_natural' | 'persona_juridica'
type GuideStatus = 'sin_solicitud' | 'en_revision' | 'avalado' | 'rechazado' | 'vencido' | 'suspendido'

interface GuideCredential {
  id: string
  userId: string
  kind: GuideKind
  legalName: string
  documentId: string
  rntNumber: string
  rntExpiresAt: string
  professionalCardNumber?: string
  professionalCardExpiresAt?: string
  firstAidExpiresAt?: string
  repseCompletedAt?: string
  ruiaClear: boolean
  insuranceExpiresAt?: string
  parkAuthorizations: ParkAuthorization[]
  status: GuideStatus
  reviewedBy?: string
  reviewedAt?: string
  documents: GuideDocument[]
}

interface ParkAuthorization {
  areaId: string
  authorizationNumber: string
  validFrom: string
  validUntil: string
  specialties: string[]
  authorizedTrailIds: string[]
}
```

### 3.3 Documentos que debe declarar la solicitud

**Persona natural que guía**

- Cédula de ciudadanía o residencia.
- Tarjeta Profesional de Guía de Turismo vigente (MinCIT).
- Registro Nacional de Turismo (RNT) vigente.
- Certificado de formación en guianza (SENA o institución habilitada).
- Soporte vital básico / primeros auxilios / RCP vigente (no mayor a 2 años).
- Capacitación REPSE del área protegida.
- Certificado de no estar reportado en RUIA.
- Bitácora de experiencia y recorridos.
- Aval o autorización del parque para los senderos que opera.

**Persona jurídica u operador**

- Certificado de existencia y representación legal.
- RNT vigente y RUT.
- Cámara de comercio y póliza de responsabilidad civil.
- Formato de solicitud y compromiso ambiental/calidad.
- REPSE y capacitación del personal.
- RUIA limpio.
- Bitácora de recorridos y personas atendidas.
- Guías vinculados con sus credenciales vigentes.
- Aval del parque y senderos autorizados.

> Los requisitos exactos cambian por área protegida y por convocatoria. La interfaz debe
> mostrar la fuente y la fecha de actualización; nunca inventar un “aval aprobado”.

### 3.4 Flujos

**Visitante**

1. Abre una ruta marcada como PNN.
2. Ve el perímetro, la entrada autorizada y el aviso “Ingreso acompañado de guía avalado”.
3. Puede “Buscar guía” o “Ver requisitos”.
4. Al publicar una salida guiada, selecciona su guía u operador; si no está avalado, no
   puede publicar como salida guiada.

**Guía / operador**

1. Entra a “Mi aval de guía”.
2. Elige persona natural o empresa.
3. Completa checklist, carga documentos y declara el parque.
4. Ve el estado: en revisión, avalado, rechazado o vencido.
5. Recibe alertas de vencimiento y renovación.

**Administrador (modo local/demo primero)**

1. Ve la cola de solicitudes.
2. Revisa documento por documento.
3. Aprueba, rechaza con motivo o pide corrección.
4. Registra la decisión y la fecha.

### 3.5 Mapa: perímetro y entradas

- Nueva capa `protected-areas` con relleno suave, borde discontinuo y etiqueta.
- Nueva capa `park-entries` con pines de entrada autorizada y no autorizada.
- **Modo parque:** `fitBounds` al perímetro + `setMaxBounds` con un buffer de 2–3 km.
- Fuera del buffer, el mapa no permite desplazarse; aparece “Estás fuera del área de
  aproximación. Vuelve al parque o abre el mapa completo”.
- Los trazos de ruta se recortan al polígono; si la geometría sale, se marca para
  revisión.
- Vista alternativa en lista para teclado y lectores de pantalla.
- Si no hay polígono oficial, se usa uno simplificado **etiquetado como tal** y no se
  usa para navegación.

### 3.6 Riesgos legales y de datos

- Los polígonos oficiales deben venir de una fuente autorizada (PNN, IGAC o IDEAM) con
  licencia y fecha. No se deben dibujar “a ojo” y presentarlos como oficiales.
- Un aval de guía no es lo mismo que un permiso de operación; la interfaz debe nombrar
  ambos con precisión.
- La validación automática contra un registro oficial solo es posible si existe una API
  o convenio. Mientras tanto: revisión manual con documentación y fecha de vigencia.
- La ubicación de especies o sitios frágiles no debe publicarse con precisión.

## 4. Frente B · Comunidad con gramática de Instagram

### 4.1 Nueva arquitectura de información

| Ruta | Pantalla | Inspiración | Nota NATIVE |
| --- | --- | --- | --- |
| `/comunidad` | Inicio | Feed de Instagram | Historias arriba, feed, sugerencias. |
| `/explorar` | Explorar | Explore + búsqueda | Cuadrícula y mapa; rutas, etiquetas y personas. |
| `/publicar` | Crear | Crear publicación | Carrusel, datos de salida, aviso de parque. |
| `/comunidad/:id` | Entrada | Post | Carrusel, útil, guardar, compartir, comentarios. |
| `/perfil/:handle` | Perfil | Perfil | Cuadrícula, destacados, seguidores, aval. |
| `/historias/:id` | Historia | Stories | Estado del sendero de 24 h. |
| `/mensajes` | Quedadas | DM | Fase 3, solo coordinación de salidas. |
| `/reels` | Rutas en 30 s | Reels | Fase 4, opcional. |

La barra móvil actual (Comunidad, Rutas, Publicar, Liga, Perfil) se mantiene, pero
“Comunidad” pasa a ser el inicio social y se añade “Explorar” en la cabecera o en el
menú. No se rompe la navegación de la guía.

### 4.2 Formatos de contenido

| Formato | Qué es | Primera fase |
| --- | --- | --- |
| Entrada | Texto + hasta 10 fotos + ruta/lugar + datos. | Sí |
| Carrusel | Fotos con orden, portada y pie por diapositiva. | Sí |
| Historia | Estado de 24 h con condición, clima y ubicación aproximada. | Sí |
| Destacado | Historia fijada en el perfil por ruta o temporada. | Sí |
| Reporte | Estado del sendero con severidad y confirmaciones. | Ya existe |
| Reel | Video vertical de 15–60 s. | Fase 4 |
| Quedada | Coordinación de una salida con cupo y guía. | Fase 3 |

### 4.3 Interacciones

- **Útil** en lugar de “me gusta”, con tope y huellas (ya existe).
- **Guardar** en colecciones del cuaderno.
- **Compartir** enlace, historia o mensaje directo.
- **Comentar** con respuestas de un nivel y menciones.
- **Seguir** con sugerencias por ruta, vereda y salidas en común.
- **Mencionar** personas y rutas con `@` y `#`.
- **Confirmar** reportes y ver vigencia.
- **Reportar** abuso, con motivo y cola de moderación.

### 4.4 Perfil

- Cabecera con avatar, nombre, handle, bio, rango, huellas y aval de guía.
- Cuadrícula de 3 columnas con portada de cada entrada.
- Pestañas: Entradas · Guardadas · Etiquetadas.
- Destacados circulares: rutas, temporadas, reportes.
- Seguidores y seguidos, sin convertir la cifra en el centro.
- Botón Seguir / Siguiendo y “Mensaje” solo si se aprueba la fase 3.

### 4.5 Descubrimiento y ranking

- **Reciente** por defecto: orden cronológico honesto.
- **Para ti** opcional, con una fórmula explicable:
  `recencia + seguidos + cercanía + utilidad + autoridad de guía`.
- Cada bloque recomendado puede explicar “Por qué lo ves”.
- Filtros: cerca de mí, reportes sin resolver, con fotos, guías avalados, dificultad.
- Búsqueda por texto, etiqueta, ruta, lugar y persona.
- Etiquetas navegables; nada de `#tags` como texto muerto.

### 4.6 Seguridad y moderación

- Reportar publicación, comentario, perfil o historia.
- Bloquear y silenciar.
- Filtrar comentarios y palabras.
- Cola de moderación para Guía de Montaña / Guardián del Bosque.
- Estado de la solicitud de aval visible y apelable.
- Avisos de riesgo en alta montaña y en zonas con restricción.

## 5. Fases, esfuerzo y dependencias

| Fase | Alcance | Esfuerzo | Depende de |
| --- | --- | --- | --- |
| 0 · Auditoría de parques | Verificar qué rutas tocan áreas protegidas; conseguir polígonos y requisitos oficiales. | 2–3 días | Fuente oficial y revisión legal. |
| 1 · Aval de guías | Modelo, checklist, solicitud, estados, perfil y bloqueo de publicación. | 1 semana | Fase 0. |
| 2 · Mapa de parques | Perímetro, entradas, modo parque, lista accesible. | 4–5 días | Polígonos oficiales. |
| 3 · Núcleo Instagram | Inicio, historias, perfil con cuadrícula, explorar, guardados, compartir. | 2 semanas | Fase 1 para el aviso de parque. |
| 4 · Crear y ranking | Carrusel, portada, borradores, ranking explicable, notificaciones. | 1.5 semanas | Fase 3. |
| 5 · Confianza | Reporte de abuso, bloqueo, moderación, filtros. | 1 semana | Fase 3. |
| 6 · Backend | Supabase, storage, RLS, aval real y sync offline. | 2–3 semanas | Aprobación de arquitectura. |
| 7 · Opcional | Quedadas/DM y Reels. | 2 semanas | Fase 6 y decisión de producto. |

**Orden recomendado:** parques primero (legal y seguridad), luego el núcleo social.
Así la comunidad no crece sobre una ruta que no debería publicarse sin aval.

## 6. Skills que voy a usar

| Skill | Uso |
| --- | --- |
| `impeccable` | Dirección visual, crítica, adaptación responsive, pulido y endurecimiento. |
| `frontend-design` | Traducir la gramática de Instagram sin perder la identidad NATIVE. |
| `accessibility` | WCAG 2.2 AA en formularios de aval, mapas, historias y modales. |
| `vue-best-practices` | Componentes, composables, estado y tipado en Vue 3. |
| `ui-ux-pro-max` | Patrones de feed, perfil, explorar, mapas y formularios multi-paso. |
| `seo` | Metadatos de perfiles y entradas públicas, OG y datos estructurados. |

No voy a usar `cloudflare` ni `agents-sdk` en esta fase: el backend propuesto es
Supabase. Si se decide otro proveedor, se reevalúa.

## 7. Criterios de aceptación

**Parques**

- [ ] Una ruta dentro de un área protegida se ve marcada en ficha y mapa.
- [ ] El mapa muestra perímetro y entradas autorizadas.
- [ ] El modo parque limita el desplazamiento al perímetro + buffer.
- [ ] Publicar una salida guiada sin aval muestra un bloqueo claro y una salida.
- [ ] Un guía puede solicitar aval, ver estado y vencimiento.
- [ ] Los documentos y la fuente legal son visibles y verificables.
- [ ] La lista alternativa del mapa funciona con teclado y lector de pantalla.

**Comunidad**

- [ ] Inicio con historias, feed y sugerencias; sin perder el feed infinito.
- [ ] Perfil con cuadrícula, pestañas y destacados.
- [ ] Explorar con búsqueda, etiquetas y mapa.
- [ ] Guardar en colecciones y compartir.
- [ ] Reportar, bloquear y silenciar.
- [ ] Ranking “Para ti” explicable o feed “Reciente” honesto.
- [ ] 320–1440 px, claro/oscuro, sin desbordes, con tests y build en verde.

## 8. Decisiones que necesito de ti

1. **Alcance de parques:** ¿solo PNN Los Nevados o todas las áreas protegidas de la
   región? ¿Tenemos polígonos oficiales o autorización para usarlos?
2. **Mapa:** ¿bloqueo el desplazamiento al perímetro + buffer (modo parque), o solo
   muestro el perímetro y las entradas dejando el mapa libre?
3. **Instagram:** ¿núcleo (feed, historias, perfil, explorar, guardados) o también
   Quedadas/DM y Reels desde la primera entrega?
4. **Aval:** ¿lo resolvemos primero como demo local con revisión manual, o esperamos
   Supabase para documentos reales?

## 9. Fuentes consultadas

- MinCIT, Tarjeta Profesional de Guía de Turismo:
  <https://www.mincit.gov.co/prensa/noticias/turismo/plataforma-tarjeta-profesional-guia-de-turismo>
- Decreto 1379 de 2021, obligaciones y requisitos del guía de turismo:
  <https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=172994>
- RNT y guías de turismo, Cámara de Comercio de Medellín:
  <https://www.camaramedellin.com.co/Portals/0/Documentos/Normatividad-RNT/Guia_38_RNT.pdf>
- PNN Los Nevados, reglamentación transitoria de actividad ecoturística:
  <https://www.parquesnacionales.gov.co/wp-content/uploads/2023/12/ANEXO-PNN-NEVADOS.pdf>
- Requisitos de aval para guías y operadores en Los Nevados:
  <https://www.catorce6.com/actualidad-ambiental/regionales/18568-pnn-los-nevados-abrio-proceso-para-que-guias-e-interpretes-ambientales-obtengan-aval-de-operacion>
- Instagram, funciones oficiales:
  <https://about.instagram.com/features>
- Instagram, guía de Stories:
  <https://about.instagram.com/blog/tips-and-tricks/how-to-use-instagram-stories>
- Análisis de ranking 2026 (Buffer y Sprout Social):
  <https://buffer.com/resources/instagram-algorithms/> ·
  <https://sproutsocial.com/insights/instagram-algorithm/>
