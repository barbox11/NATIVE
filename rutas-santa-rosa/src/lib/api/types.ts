import type { Post, PostComment, SocialUser } from '@/types/social'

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

/**
 * Fuentes por dominio.
 *
 * Lectura: `entradas` (3a), `guias` (ver `guias.ts`). Escrituras:
 * `escrituras` (3c). Los demás dominios del plan (§7.2: `fuenteUsuarios`,
 * `fuenteComentarios`, `fuenteSeguimientos`, `fuenteNotificaciones`,
 * `fuenteModeracion`, `fuenteMetricas`, `fuenteCuaderno`) se irán añadiendo
 * con esta misma forma, uno a uno.
 */
export interface FuenteDatos {
  entradas: FuenteEntradas
  escrituras: FuenteEscrituras
}
