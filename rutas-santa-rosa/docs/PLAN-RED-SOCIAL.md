# NATIVE · Plan de red social de aventura

> Estado: planeación aprobada para construir el frontend con datos locales.
> Fecha: noviembre de 2026.

## 1. Visión

NATIVE deja de ser solo una guía de rutas y pasa a ser **la bitácora compartida del
territorio**: un lugar donde quien camina, pedalea o acampa en Santa Rosa de Cabal
registra lo que vivió, lo comparte y construye reputación con salidas reales.

No es un Instagram de montaña. La diferencia es la **verificación territorial**:

- Toda publicación se ata a una ruta o lugar del mapa.
- Los datos de la salida (distancia, desnivel, duración) vienen de la ficha, no del ego.
- La comunidad valida lo que reporta peligro, cambios de sendero o nuevos hallazgos.
- El progreso se mide en **huellas**, no en seguidores.

### Promesa

> “Lo que caminaste queda. Lo que reportaste ayuda. Lo que compartes inspira.”

### Principios

1. **El territorio manda.** La ruta y el lugar son el centro; la foto es contexto.
2. **Verificación antes que vanidad.** Publicar una salida exige ruta y datos mínimos.
3. **Progreso con consecuencias.** Los rangos desbloquean capacidades y recompensas
   reales, no solo cosmética.
4. **Comunidad cuidada.** Reportes, moderación por rangos altos y límites anti-abuso.
5. **Funciona en el monte.** Todo lo esencial opera sin señal y se sincroniza después.
6. **Identidad propia.** Cuaderno de campo, no feed genérico.

## 2. Identidad visual

La red social vive dentro del mismo sistema que la guía: papel cálido, tinta verde,
tipografía editorial y trazos topográficos. Lo nuevo es la capa de **club de cumbre**:
sellos, pasaportes, fichas, cintas y marcas de altitud.

- **Paleta base:** papel `#f4f1e8`, tinta `#14261c`, musgo `#1f6f43`, río `#0e7490`,
  ámbar `#c97b2e`, arcilla `#b4553a`.
- **Nuevos acentos de rango:** oro de cumbre `#b8871f`, pizarra de páramo `#3f5a6b`.
- **Tipografía:** Fraunces para titulares y notas manuscritas; IBM Plex Mono para
  datos, fechas y coordenadas; Plus Jakarta Sans para interfaz.
- **Motivos:** ficha de campo, sello de verificación, cinta washi, borde perforado,
  curvas de nivel, coordenadas al pie de foto, barra de altitud para el rango.
- **Tono:** sobrio, sensorial, local. Nada de neón, glassmorphism genérico ni morado.

## 3. Arquitectura de información

```
Rutas (guía)        Mapa          Comunidad         Liga           Perfil
  /                 /mapa         /comunidad        /liga          /perfil/:handle
  /rutas/:slug                    /comunidad/:id    /rangos        /perfil/:handle/rutas
  /cuaderno                       /publicar         /retos
```

Navegación de escritorio: Rutas · Mapa · Comunidad · Liga · [Mi cuaderno] · [Publicar] · avatar.
Navegación móvil (solo secciones sociales): Inicio · Comunidad · Publicar (central) · Liga · Perfil.

### Pantallas nuevas

| Ruta | Pantalla | Función |
| --- | --- | --- |
| `/comunidad` | Feed | Publicaciones, filtros, compositor rápido, rango y liga lateral |
| `/comunidad/:id` | Ficha de publicación | Fotos, comentarios completos, ruta asociada |
| `/publicar` | Nueva entrada | Salida, hallazgo, reporte, pregunta o nota; fotos, ruta, privacidad |
| `/liga` | Liga mensual | Podio, tabla, retos activos y premios |
| `/rangos` | Altímetro de rangos | Los 7 rangos, requisitos, recompensas y estado |
| `/perfil/:handle` | Perfil | Portada, estadísticas, rango, publicaciones e insignias |

## 4. Flujos principales

### 4.1 Onboarding

1. El usuario entra desde la guía y ve “Comunidad”.
2. Se crea un perfil local con nombre, handle y biografía.
3. Elige su primera ruta o lugar favorito.
4. Recibe el rango **Musgo** y 3 misiones de bienvenida:
   guardar una ruta, registrar una salida y comentar una publicación.

### 4.2 Registrar una salida

1. Toca **Publicar**.
2. Elige tipo: salida, hallazgo, reporte, pregunta o nota.
3. Selecciona ruta del catálogo (o lugar para un hallazgo).
4. La app precarga distancia, desnivel, duración y dificultad.
5. Añade título, relato, hasta 3 fotos (6 desde Roble) y visibilidad.
6. Publica: recibe huellas, puede subir de rango y aparece en el feed.
7. Si no hay señal, la entrada queda en cola local y se publica al volver.

### 4.3 Interacción

- **Útil:** reacción principal, una por usuario y publicación. Da 2 huellas al autor, con tope de 20 por entrada; no aplica a la propia entrada.
- **Guardar:** añade la publicación a la bitácora local.
- **Comentar:** conversación de una nivel, con respuestas.
- **Seguir:** filtra el feed “Siguiendo”.
- **Compartir:** enlace directo a la ficha.
- **Reportar:** motivo + nota; entra a la cola de moderación.

### 4.4 Validación comunitaria

- Desde **Cóndor** se puede verificar una salida o un reporte de peligro.
- La verificación requiere ruta, datos y al menos una foto.
- La comunidad puede confirmar o desmentir un reporte; la reputación pesa.
- Un reporte verificado otorga huellas extra y aparece en el mapa.

### 4.5 Subida de rango

1. Al superar un umbral, se abre una tarjeta de **ascenso** con sello animado.
2. Se anuncian las nuevas capacidades y la recompensa.
3. La recompensa digital se activa sola; la física entra a “por canjear”.
4. El ascenso se publica automáticamente en el feed como hito (opcional).

### 4.6 Retos y liga

- **Liga mensual:** reinicia el primer día del mes a las 00:00 (America/Bogota). Los rangos son permanentes.
- **Retos:** 3 o 4 activos por mes; progreso automático según publicaciones.
- **Recompensa:** huellas extra, insignias y una mención en el perfil.
- **Podio:** top 3 del mes con corona de laurel dibujada.

### 4.7 Moderación

- Cualquier usuario reporta publicaciones, comentarios o lugares.
- Desde Páramo se atiende la cola: aprobar, ocultar, pedir edición o expulsar.
- Las decisiones quedan registradas con motivo y fecha.
- Los reportes falsos repetidos restan huellas.

### 4.8 Sin conexión

- Feed y perfil se leen desde caché local.
- Las publicaciones se guardan como borrador y se sincronizan al reconectar.
- El cuaderno, los guardados y las notas siguen disponibles.
- Se avisa con una banda discreta, nunca se bloquea la lectura.

## 5. Economía de huellas

Las huellas son la moneda de reputación. **No se compran, no se transfieren y no
se canjean por dinero.** Solo se ganan con actividad verificada.

### 5.1 Acciones que suman

| Acción | Huellas | Límite |
| --- | ---: | --- |
| Registrar una salida | 40 | 2 al día |
| Bonus por ruta nueva para el usuario | +30 | 1 por ruta |
| Kilómetro recorrido | +1 / km | 40 por salida |
| Desnivel acumulado | +1 / 100 m | 30 por salida |
| Relato de más de 120 caracteres | +10 | 1 por salida |
| Foto adjunta | +5 | 3 por salida |
| Comentario útil | +5 | 20 por semana |
| Reporte de estado | +25 | 2 al día |
| Recibir un “Útil” | +2 | 20 por entrada |
| Reseña de lugar | +15 | 5 por semana |
| Reto del mes completado | +50 | según el reto |
| Invitación que publica | +100 | 1 por invitado |

### 5.2 Acciones que restan

| Acción | Huellas |
| --- | ---: |
| Publicación duplicada | −20 |
| Reporte falso comprobado | −50 |
| Salida sin foto ni relato | −10 |
| Comentario ofensivo | −75 |

### 5.3 Reglas anti-abuso

- Solo cuentan las 2 primeras entradas del día.
- Una misma ruta suma como “nueva” una vez cada 30 días.
- Distancias imposibles para la ruta se marcan para revisión.
- Recibir un “Útil” suma 2 huellas al autor, con tope de 20 por entrada; quitar el “Útil” no las devuelve.
- El rango se calcula al instante con las huellas acumuladas y nunca baja por inactividad.
- El saldo y el historial son auditables por el propio usuario.

## 6. Rangos

Siete niveles con nombres de ecosistema y altitud. Los umbrales son acumulados.

| # | Rango | Desde | Color | Promesa |
| --- | --- | ---: | --- | --- |
| 1 | Musgo | 0 | Verde apagado | Empezar a cubrir la piedra |
| 2 | Helecho | 150 | Musgo | Publicar y conversar |
| 3 | Guadual | 400 | Río | Coleccionar y narrar |
| 4 | Roble | 900 | Ámbar | Proponer y editar |
| 5 | Cóndor | 1.800 | Arcilla | Verificar y convocar |
| 6 | Páramo | 3.200 | Pizarra | Cuidar la comunidad |
| 7 | Cumbre | 6.000 | Oro | Representar a NATIVE |

### 6.1 Recompensas por rango

| Rango | Capacidades | Recompensa |
| --- | --- | --- |
| Musgo | Perfil, guardar rutas y lugares, feed, 1 foto | Sello digital de bienvenida |
| Helecho | Publicar salidas y hallazgos, comentar, 3 fotos, reacciones | Plantilla de bitácora PDF |
| Guadual | Colecciones, historias 24 h, mapa de huellas | Insignia + tema “musgo” |
| Roble | Proponer rutas, 6 fotos, tema noche, editar 24 h | 10 % en café aliado |
| Cóndor | Verificar salidas, destacar 1/mes, crear quedadas | Parche bordado + prioridad en quedadas |
| Páramo | Moderar reportes, rutas privadas, embajador | Salida guiada anual + 20 % camping aliado |
| Cumbre | Consejo NATIVE, acceso beta, mención en portada | Kit de campo + parche de cumbre |

> Las recompensas físicas y los descuentos dependen de convenios locales. En el
> frontend se muestran como “por canjear” o “próximamente” hasta que existan.

## 7. Retos y ligas

### Retos mensuales (ejemplos)

| Reto | Meta | Recompensa |
| --- | --- | --- |
| Tres salidas, tres veredas | 3 salidas | +50 huellas |
| Cien kilómetros | 100 km | +50 huellas |
| La foto de niebla | 1 foto de sendero | +30 huellas |
| Ojo de baquiano | 1 reporte verificado | +40 huellas |
| Vuelve al agua | 1 salida de río | +30 huellas |

### Liga

- Mensual, por huellas ganadas en el mes (no por total).
- El total histórico alimenta el rango permanente; la liga alimenta la temporada.
- Al cerrar el mes, el top 3 recibe insignia y mención; la liga vuelve a cero.
- Los grupos por cercanía quedan como evolución futura, no en la primera versión.

## 8. Modelo de datos (frontend y objetivo backend)

### Frontend local (`localStorage` `native.social.v2`)

```ts
SocialState {
  version: 2
  leagueMonth: string       // 'YYYY-MM'; reinicia la liga al cambiar
  users: SocialUser[]       // 'me' + comunidad simulada
  posts: Post[]
  following: string[]
  challenges: Challenge[]
  notifications: SocialNotification[]
  claimedRewards: string[]
}
```

Entidades principales: `SocialUser`, `Post`, `PostReport`, `PostPhoto`, `Comment`,
`Challenge`, `Rank`, `PointRule`, `Notification`.

### Backend objetivo (Supabase)

- `profiles`, `posts`, `post_photos`, `comments`, `reactions`, `follows`,
  `challenges`, `challenge_progress`, `point_events`, `ranks`, `rewards`,
  `reward_claims`, `reports`, `moderation_actions`.
- Row Level Security por autor y moderador.
- Función `award_points()` idempotente y con límites.
- Storage para fotos con compresión en cliente.
- Realtime solo en feed y comentarios; el resto, bajo demanda.

## 9. Pantallas y componentes

```
src/
  data/
    ranks.ts            // rangos, umbrales, recompensas
    social.ts           // usuarios, publicaciones y retos simulados
    points.ts           // reglas y topes de huellas
  stores/
    social.ts           // estado persistente y acciones
  components/social/
    SocialShell.vue     // layout de dos columnas + nav móvil
    UserAvatar.vue
    RankBadge.vue
    RankProgress.vue
    PostCard.vue
    PostArt.vue
    PostReactions.vue
    CommentList.vue
    ComposerCard.vue
    LeagueTable.vue
    ChallengeCard.vue
    RewardStamp.vue
  views/
    CommunityView.vue
    PostView.vue
    ComposeView.vue
    LeagueView.vue
    RanksView.vue
    ProfileView.vue
```

## 10. Privacidad y seguridad

- Perfil público por defecto; el correo nunca se muestra.
- Ubicación exacta opcional: se publica la vereda, no la casa.
- Fotos con metadatos EXIF eliminados al comprimir en cliente.
- Bloqueo y silencio por usuario.
- Menores: sin mensajes directos en la primera versión.
- Datos locales exportables y borrables desde el cuaderno.

## 11. Fases

### Fase A · Frontend social (esta entrega)

- Sistema de rangos, huellas y recompensas.
- Store persistente con datos simulados.
- Feed, ficha de publicación, compositor, liga, rangos y perfil.
- Navegación nueva, responsive y nav móvil.
- Pruebas de puntos, rangos, feed y persistencia.

### Fase B · Backend real

- Supabase: auth, perfiles, publicaciones, comentarios, reacciones.
- Storage de fotos y moderación.
- Sincronización offline y cola de borradores.

### Fase C · Comunidad operativa

- Verificación de salidas, retos reales, ligas por grupos.
- Convenios de recompensas y canjes.
- Panel de moderación.

### Fase D · Crecimiento

- Historias, quedadas, notificaciones push.
- Rutas propuestas por la comunidad y validación en mapa.
- Temporadas y eventos con aliados locales.

## 12. Criterios de aceptación de la Fase A

- Se puede publicar una salida y verla en el feed y el perfil.
- Los puntos se calculan con topes y se muestra el ascenso de rango.
- Se puede reaccionar, comentar, seguir y guardar.
- La liga y los retos reflejan el estado local.
- La página de rangos explica requisitos y recompensas.
- Todo funciona a 390 px, 768 px, 1024 px y 1440 px.
- Teclado, foco visible, contraste AA y `prefers-reduced-motion`.
- `npm run build` y `npm test` en verde.

## 13. Decisiones pendientes

1. **Nombre de la moneda:** “huellas” queda aprobado como propuesta; alternativa “leguas”.
2. **Recompensas físicas:** requieren convenios y presupuesto.
3. **Auth:** Supabase magic link vs. Google; se decide al iniciar Fase B.
4. **Verificación GPS:** importar GPX real o confiar en la ruta declarada.
5. **Moderación:** manual al inicio; sin IA automática.
6. **Idioma:** español de Colombia; sin multiidioma por ahora.
