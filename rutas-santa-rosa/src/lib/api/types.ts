import type {
  Challenge,
  ModerationLogEntry,
  ModerationReport,
  Post,
  PostComment,
  SocialNotification,
  SocialUser,
} from '@/types/social'

/** De dónde salieron las entradas de una lectura del feed. */
export type OrigenEntradas = 'remoto' | 'local'

/**
 * Resultado de una lectura del feed: entradas listas para el store, los
 * perfiles de sus autores (solo llegan del remoto) y el origen, para que el
 * consumidor decida si hay algo que fusionar.
 */
export interface FeedEntradas {
  entradas: Post[]
  autores: SocialUser[]
  origen: OrigenEntradas
  /** true solo si la consulta remota respondió OK (aunque venga vacía):
   *  distingue «remoto vacío de verdad» de «fallo de red» (que cae a local). */
  vacioEsReal?: boolean
}

/** Fuente de entradas de un dominio. Lectura del feed. */
export interface FuenteEntradas {
  listar(): Promise<FeedEntradas>
}

/* ---------------- Escrituras (paso 3c) ----------------
   Mismo diseño por dominios que la lectura: cada fuente declara solo lo
   suyo. El store actualiza el estado local PRIMERO y luego llama aquí en
   segundo plano; estas fuentes nunca lanzan: devuelven `ok: false` si no
   hay sesión, backend, red o permiso (RLS 42501). */

/** Quién hace una escritura: `perfiles.id`, que ES `auth.uid()`. */
export interface ContextoEscritura {
  /** Id real de la persona (nunca `'me'` ni un id local de demo). */
  usuarioId: string
}

/** Resultado de una escritura: si el backend la confirmó y su id final. */
export interface ResultadoEscritura {
  /** true solo si el backend confirmó la escritura. */
  ok: boolean
  /**
   * Id definitivo en el backend. El store lo compara con el local y
   * reconcilia si difiere (evita duplicados al releer el feed).
   */
  id?: string
}

/** Escrituras de entradas: publicar y marcar/desmarcar «útil». */
export interface EscriturasEntradas {
  crear(entrada: Post, contexto: ContextoEscritura): Promise<ResultadoEscritura>
  marcarUtil(
    entradaId: string,
    activo: boolean,
    contexto: ContextoEscritura,
  ): Promise<ResultadoEscritura>
}

/** Escrituras de comentarios: añadir uno (raíz o respuesta de un nivel). */
export interface EscriturasComentarios {
  crear(
    entradaId: string,
    comentario: PostComment,
    contexto: ContextoEscritura,
  ): Promise<ResultadoEscritura>
}

/** Escrituras del grafo social: seguir o dejar de seguir. */
export interface EscriturasSeguimientos {
  seguir(
    seguidoId: string,
    activo: boolean,
    contexto: ContextoEscritura,
  ): Promise<ResultadoEscritura>
}

/** Escrituras por dominio (paso 3c), con la misma forma que las lecturas. */
export interface FuenteEscrituras {
  entradas: EscriturasEntradas
  comentarios: EscriturasComentarios
  seguimientos: EscriturasSeguimientos
}

/**
 * Cargador del feed local: el store presta su estado ya hidratado
 * (localStorage + semillas) para que este módulo no tenga que importarlo.
 */
export type CargadorEntradasLocal = () => Post[]

/* ---------------- Guías avalados (lectura) ----------------
   Lectura de `guias` para aconsejar acompañamiento en rutas de nivel
   medio o medio alto. A diferencia del feed, esta fuente **nunca lanza**:
   sin backend, sin red o sin permiso devuelve lista vacía y el bloque
   simplemente no recomienda a nadie (sin inventar datos). */

/** Tipo de quien tiene el aval: persona natural = guía, jurídica = empresa. */
export type GuiaTipo = 'persona_natural' | 'persona_juridica'

/** Guía o empresa con aval vigente, listo para enseñar en la ficha de ruta. */
export interface GuiaAvalado {
  id: string
  /** Credencial NATIVE, p. ej. `NAT-2026-0001`. */
  credencial: string
  tipo: GuiaTipo
  razonSocial: string
  areaId: string
  /** Fecha `YYYY-MM-DD` hasta la que el aval sigue vigente. */
  validoHasta: string
  verificadoEn: string | null
  /** Apodo del perfil vinculado en `perfiles`, si PostgREST lo trajo. */
  apodo: string | null
  /** Nombre del perfil vinculado, si PostgREST lo trajo. */
  nombrePerfil: string | null
}

/** Fuente de guías aconsejables: solo avalados y vigentes. Nunca lanza. */
export interface FuenteGuias {
  listar(): Promise<GuiaAvalado[]>
}

/* ---------------- Retos y métricas (paso 3d) ----------------
   `retos` es el catálogo mensual de la liga (tabla `retos`, 0002:195) más
   las reclamaciones propias (`retos_reclamados`, 0002:207). `metricas`
   inserta eventos sin PII en `eventos_metricas` (0002:163). */

/** Reclamación propia de un reto (fila de `retos_reclamados`). */
export interface ReclamacionReto {
  retoId: string
  reclamadoEn: string | null
}

/** Resultado de listar retos: catálogo adaptado al dominio y su origen. */
export interface CatalogoRetos {
  retos: Challenge[]
  origen: OrigenEntradas
  /** true solo si la consulta remota respondió OK (aunque venga vacía). */
  vacioEsReal?: boolean
}

/** Resultado detallado de listar reclamaciones propias y su origen. */
export interface ListadoReclamados {
  reclamados: ReclamacionReto[]
  origen: OrigenEntradas
  /** true solo si la consulta remota respondió OK (aunque venga vacía). */
  vacioEsReal?: boolean
}

/**
 * Fuente de retos de la liga. Nunca lanza: sin backend, sin red o sin
 * sesión devuelve catálogo local / lista vacía y `{ ok: false }`.
 */
export interface FuenteRetos {
  /** Catálogo público (`retos_lectura`). */
  listarRetos(): Promise<CatalogoRetos>
  /** Reclamaciones propias (`retos_reclamados_lectura`). */
  listarReclamados(): Promise<ReclamacionReto[]>
  /** Como `listarReclamados`, pero con origen y éxito de la consulta.
   *  Aditivo y opcional: sin él, el selector conserva el comportamiento
   *  histórico (vacío ambiguo → local). */
  listarReclamadosDetalle?(): Promise<ListadoReclamados>
  /** Insert propio en `retos_reclamados` con `usuario_id = auth.uid()`. */
  reclamarReto(
    retoId: string,
    contexto: ContextoEscritura,
  ): Promise<ResultadoEscritura>
}

/**
 * Tipos de evento de métricas. Reutiliza los 8 eventos de activación de
 * `lib/metrics.ts` (plan §8.4) y añade los dos surgidos en 3d: reclamar
 * reto y ver la ficha de una ruta. Vocabulario corto y enumerado: el
 * payload no admite texto libre ni PII.
 */
export type TipoEventoMetrica =
  | 'profile_registered'
  | 'followed_3'
  | 'published'
  | 'commented'
  | 'replied'
  | 'route_saved'
  | 'report_sent'
  | 'moderation_action'
  | 'challenge_claimed'
  | 'route_viewed'

/** Datos ya saneados de una métrica: solo claves enumeradas e ids. */
export type DatosEventoMetrica = Record<string, string>

/** Escritura de métricas en segundo plano. Nunca lanza ni bloquea la UI. */
export interface FuenteMetricas {
  registrarEvento(
    tipo: TipoEventoMetrica,
    datos?: Record<string, unknown>,
  ): Promise<ResultadoEscritura>
}

/* ---------------- Notificaciones (paso 3d-B) ----------------
   Lectura y «marcar leída» de `notificaciones` (0002:149-158). La
   creación en remoto ya no la hace el cliente: la hacen los
   disparadores `security definer` de la migración 0007, porque la
   RLS `notificaciones_alta` (0002:336) solo deja insertar las
   propias y el destinatario real suele ser otra persona. Aquí solo
   se leen las propias (`notificaciones_lectura`, 0002:335) y se
   marcan leídas las propias (`notificaciones_edita`, 0002:337).
   El tipo de dominio es el mismo `SocialNotification` que ya pinta
   la campana: el adaptador mapea `tipo` en español a `kind`. */

/** Valores de `notificaciones.tipo` (CHECK de 0002:152). */
export type TipoNotificacionRemota =
  | 'util'
  | 'comentario'
  | 'seguir'
  | 'rango'
  | 'reto'
  | 'entrada'

/** `kind` de dominio (`SocialNotification['kind']`, `types/social.ts`). */
export type TipoNotificacion = SocialNotification['kind']

/** Resultado de listar notificaciones: inventario y su origen. */
export interface ListadoNotificaciones {
  notificaciones: SocialNotification[]
  origen: OrigenEntradas
  /** true solo si la consulta remota respondió OK (aunque venga vacía). */
  vacioEsReal?: boolean
}

/**
 * Fuente de notificaciones propias. Nunca lanza: sin sesión, sin
 * backend, sin red o con RLS denegada devuelve lista vacía (la
 * remota) o el inventario local (el selector) y `{ ok: false }`.
 */
export interface FuenteNotificaciones {
  /** Mis notificaciones, más recientes primero (tope 40, 0007). */
  listarNotificaciones(): Promise<ListadoNotificaciones>
  /** Marca una sola como leída (`leida = true` en `notificaciones`). */
  marcarLeida(
    id: string,
    contexto: ContextoEscritura,
  ): Promise<ResultadoEscritura>
  /** Marca todas mis pendientes como leídas. */
  marcarTodasLeidas(contexto: ContextoEscritura): Promise<ResultadoEscritura>
}

/**
 * Cargador del inventario local de notificaciones: lo presta el
 * store (`() => state.value.notifications`, localStorage + semillas).
 */
export type CargadorNotificacionesLocal = () => SocialNotification[]

/* ---------------- Moderación (paso 3d-C) ----------------
   Cola de `denuncias` (0002:116-134) e historial append-only de
   `registro_moderacion` (0002:135-148). RLS:
   - `denuncias_lectura`: propias o todas si `es_moderador()`.
   - `denuncias_alta`: propia (`denunciante_id = auth.uid()`).
   - `denuncias_resuelve_moderador`: UPDATE solo moderador.
   - `registro_moderacion_lectura/alta`: solo moderador; sin
     UPDATE/DELETE (append-only).
   Nunca lanza: sin sesión, backend, red o permiso devuelve lista
   vacía / `{ ok: false }`. */

/** Acción que resuelve una denuncia (las tres del flujo local). */
export type AccionResolucionDenuncia = 'ocultar' | 'descartar' | 'restaurar'

/** Resultado de listar denuncias: cola adaptada al dominio y origen. */
export interface ListadoDenuncias {
  denuncias: ModerationReport[]
  origen: OrigenEntradas
  /** true solo si la consulta remota respondió OK (aunque venga vacía). */
  vacioEsReal?: boolean
}

/** Resultado de listar el registro: historial y origen de la lectura. */
export interface ListadoRegistroModeracion {
  registro: ModerationLogEntry[]
  origen: OrigenEntradas
  /** true solo si la consulta remota respondió OK (aunque venga vacía). */
  vacioEsReal?: boolean
}

/**
 * Fuente de moderación: cola de denuncias e historial append-only.
 * Nunca lanza; cada método se protege por su cuenta.
 */
export interface FuenteModeracion {
  /** Propias si no eres moderador; todas si `es_moderador()` (RLS). */
  listarDenuncias(): Promise<ListadoDenuncias>
  /** Alta propia (`denunciante_id = auth.uid()`); repetida 23505 = ok. */
  crearDenuncia(
    denuncia: ModerationReport,
    contexto: ContextoEscritura,
  ): Promise<ResultadoEscritura>
  /** Resolución solo moderador (`denuncias_resuelve_moderador`). */
  resolverDenuncia(
    id: string,
    accion: AccionResolucionDenuncia,
    contexto: ContextoEscritura,
  ): Promise<ResultadoEscritura>
  /** Historial inmutable (solo `es_moderador()`), reciente primero. */
  listarRegistroModeracion(): Promise<ListadoRegistroModeracion>
}

/** Inventario local de moderación que presta el store. */
export interface InstantaneaModeracionLocal {
  denuncias: ModerationReport[]
  registro: ModerationLogEntry[]
}

/** Cargador del inventario local de moderación (denuncias + registro). */
export type CargadorModeracionLocal = () => InstantaneaModeracionLocal

/**
 * Fuentes por dominio.
 *
 * Lectura: `entradas` (3a), `guias` (ver `guias.ts`), `retos` (3d),
 * `notificaciones` (3d-B).
 * Escrituras: `escrituras` (3c), `metricas` (3d), `notificaciones`
 * (3d-B). Los demás dominios del plan (§7.2: `fuenteUsuarios`,
 * `fuenteComentarios`, `fuenteSeguimientos`, `fuenteModeracion`,
 * `fuenteCuaderno`) se irán añadiendo con esta misma forma, uno a uno.
 */
export interface FuenteDatos {
  entradas: FuenteEntradas
  escrituras: FuenteEscrituras
  retos?: FuenteRetos
  metricas?: FuenteMetricas
  notificaciones?: FuenteNotificaciones
  moderacion?: FuenteModeracion
}
