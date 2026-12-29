import type { SupabaseClient } from '@supabase/supabase-js'
import { obtenerCliente } from '@/lib/supabase'
import type {
  DatosEventoMetrica,
  FuenteMetricas,
  ResultadoEscritura,
  TipoEventoMetrica,
} from './types'

/**
 * Métricas remotas (tabla `eventos_metricas`, migración 0002:163-170).
 *
 * - RLS: `metricas_alta` (0002:343-344) solo permite insertar con
 *   `usuario_id is null or usuario_id = auth.uid()`; `metricas_lectura`
 *   solo deja leer las propias.
 * - **Sin PII**: el payload se sanea con lista blanca de claves y valores:
 *   solo tipos enumerados e ids cortos. Se descartan nombres, correos,
 *   `handle`, texto libre, etc.
 * - **Nunca lanza**: se usa en segundo plano (fire-and-forget); sin
 *   cliente, red caída, RLS denegada o tabla ausente devuelven
 *   `{ ok: false }` sin interrumpir la UI.
 */

/** Conjunto corto y cerrado de tipos de evento. */
export const TIPOS_EVENTO_METRICA: readonly TipoEventoMetrica[] = [
  'profile_registered',
  'followed_3',
  'published',
  'commented',
  'replied',
  'route_saved',
  'report_sent',
  'moderation_action',
  'challenge_claimed',
  'route_viewed',
]

const TIPOS_ENTRADA = ['salida', 'hallazgo', 'reporte', 'pregunta', 'nota']
const TIPOS_DENUNCIA = ['post', 'user']
const ACCIONES_MODERACION = ['reportar', 'ocultar', 'descartar', 'restaurar']
/** Ids de catálogo (`r01`, `ch1`, `p-3c`…): minúsculas, dígitos y `._-`. */
const ID_RE = /^[a-z0-9][a-z0-9._-]{0,31}$/

const CAMPOS_ENUM: Record<string, readonly string[]> = {
  type: TIPOS_ENTRADA,
  postType: TIPOS_ENTRADA,
  kind: TIPOS_DENUNCIA,
  action: ACCIONES_MODERACION,
}
const CAMPOS_ID = new Set(['routeId', 'retoId', 'placeId', 'entradaId'])

/**
 * Sanea el payload de una métrica. Solo pasa lo que esté en la lista
 * blanca: enums conocidos o ids con forma de id. Todo lo demás (correos,
 * nombres, handles, texto libre, números, booleanos, claves desconocidas)
 * se descarta. Devuelve `null` si no queda nada útil.
 */
export function limpiarDatosMetrica(datos: unknown): DatosEventoMetrica | null {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return null
  const limpio: DatosEventoMetrica = {}

  for (const [clave, valor] of Object.entries(datos as Record<string, unknown>)) {
    if (typeof valor !== 'string') continue
    const permitidos = CAMPOS_ENUM[clave]
    if (permitidos) {
      if (permitidos.includes(valor)) limpio[clave] = valor
      continue
    }
    if (CAMPOS_ID.has(clave) && ID_RE.test(valor)) {
      limpio[clave] = valor
    }
  }

  return Object.keys(limpio).length > 0 ? limpio : null
}

/** Opciones de la fuente de métricas. */
export interface OpcionesMetricas {
  /** Id real en sesión (`perfiles.id` = `auth.uid()`) o null (anónimo). */
  identidad?: () => string | null
  /** Cliente ya construido (tests). Por defecto, el de `@/lib/supabase`. */
  cliente?: SupabaseClient | null
}

/**
 * Fuente remota de métricas. `registrarEvento` inserta una fila en
 * `eventos_metricas` y nunca lanza; el llamador puede ignorar la promesa
 * (fire-and-forget) o esperarla en tests.
 */
export function crearFuenteMetricas({
  identidad = () => null,
  cliente = obtenerCliente(),
}: OpcionesMetricas = {}): FuenteMetricas {
  return {
    async registrarEvento(
      tipo: TipoEventoMetrica,
      datos?: Record<string, unknown>,
    ): Promise<ResultadoEscritura> {
      if (!cliente) return { ok: false }
      if (!TIPOS_EVENTO_METRICA.includes(tipo)) return { ok: false }

      const limpios = limpiarDatosMetrica(datos)
      const fila: {
        usuario_id: string | null
        evento: string
        datos?: DatosEventoMetrica
      } = {
        usuario_id: identidad(),
        evento: tipo,
      }
      if (limpios) fila.datos = limpios

      try {
        const { error } = await cliente.from('eventos_metricas').insert(fila)
        return error ? { ok: false } : { ok: true }
      } catch {
        return { ok: false }
      }
    },
  }
}

/**
 * Atajo exportado para registrar una métrica sin construir la fuente a
 * mano. Nunca lanza ni rechaza: devuelve `{ ok: false }` si no hay cliente
 * o si el insert falla. Pensado para llamarse fire-and-forget
 * (`void registrarEvento(...)`).
 */
export function registrarEvento(
  tipo: TipoEventoMetrica,
  datos?: Record<string, unknown>,
  opciones: OpcionesMetricas = {},
): Promise<ResultadoEscritura> {
  try {
    return crearFuenteMetricas(opciones).registrarEvento(tipo, datos)
  } catch {
    return Promise.resolve({ ok: false })
  }
}
