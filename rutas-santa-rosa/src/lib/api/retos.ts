import type { SupabaseClient } from '@supabase/supabase-js'
import { obtenerCliente, supabaseDisponible } from '@/lib/supabase'
import type { Challenge } from '@/types/social'
import type {
  CatalogoRetos,
  ContextoEscritura,
  FuenteRetos,
  ReclamacionReto,
  ResultadoEscritura,
} from './types'

/**
 * Retos de la liga (tablas `retos` y `retos_reclamados`, migración
 * 0002:195-212).
 *
 * Reglas de la casa:
 * - Lectura del catálogo pública (`retos_lectura`, 0002:355).
 * - Reclamaciones propias (`retos_reclamados_lectura` / `_alta`,
 *   0002:356-357) con `usuario_id = auth.uid()`.
 * - **Nunca lanza**: sin backend, sin red, sin sesión, con error de
 *   PostgREST o RLS denegada devuelve lista vacía / `{ ok: false }`.
 */

/** Tope de retos que se piden al catálogo. */
export const MAX_RETOS = 50

/** Columnas exactas de `retos` (0002:195-205). */
export const RETO_COLUMNAS = [
  'id',
  'titulo',
  'descripcion',
  'meta',
  'unidad',
  'puntos_recompensa',
  'etiqueta_recompensa',
  'termina_en',
  'creado_en',
].join(', ')

/** Fila de `retos` tal como llega de PostgREST. */
export interface RetoRemoto {
  id: string
  titulo: string
  descripcion: string | null
  /** `numeric`: PostgREST suele devolver número, pero se acepta string. */
  meta: number | string | null
  unidad: string
  puntos_recompensa: number | string | null
  etiqueta_recompensa: string | null
  termina_en: string | null
  creado_en?: string | null
}

/** Fila de `retos_reclamados` (0002:207-212). */
export interface RetoReclamadoRemoto {
  reto_id: string
  usuario_id?: string | null
  reclamado_en: string | null
}

const UNIDADES: Challenge['unit'][] = ['salidas', 'km', 'fotos', 'reportes']

function numeroValido(valor: unknown): number | null {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null
  if (typeof valor === 'string' && valor.trim() !== '') {
    const numero = Number(valor)
    return Number.isFinite(numero) ? numero : null
  }
  return null
}

function fechaValida(valor: unknown): string | null {
  if (typeof valor !== 'string' || valor.trim() === '') return null
  return Number.isNaN(Date.parse(valor)) ? null : valor
}

/**
 * Fila remota → reto de dominio (`Challenge`).
 *
 * El remoto no guarda el progreso (`current`): se rellena a 0 y el store
 * conserva el suyo al fusionar. `claimed` también empieza en false: las
 * reclamaciones propias llegan de `listarReclamados()`.
 * Se descarta cualquier fila sin id, título válido, unidad conocida o meta
 * positiva, o con una fecha de cierre no parseable.
 */
export function mapearReto(fila: RetoRemoto): Challenge | null {
  if (!fila || typeof fila !== 'object') return null

  const id = typeof fila.id === 'string' ? fila.id.trim() : ''
  if (!id) return null

  const title = typeof fila.titulo === 'string' ? fila.titulo.trim() : ''
  if (title.length < 4 || title.length > 120) return null

  const unidad = fila.unidad
  if (!UNIDADES.includes(unidad as Challenge['unit'])) return null
  const unit = unidad as Challenge['unit']

  const meta = numeroValido(fila.meta)
  if (meta === null || meta <= 0) return null

  const puntos = numeroValido(fila.puntos_recompensa)
  const rewardPoints =
    puntos !== null && puntos >= 0 ? Math.trunc(puntos) : 0

  const description =
    typeof fila.descripcion === 'string' ? fila.descripcion.slice(0, 400) : ''

  /* `termina_en` es nullable en el esquema: sin fecha queda '' (abierto).
     Una fecha con texto pero inválida descarta la fila. */
  let endsAt = ''
  if (fila.termina_en !== null && fila.termina_en !== undefined && fila.termina_en !== '') {
    const fecha = fechaValida(fila.termina_en)
    if (!fecha) return null
    endsAt = fecha
  }

  return {
    id,
    title,
    description,
    target: meta,
    current: 0,
    unit,
    rewardPoints,
    rewardLabel: typeof fila.etiqueta_recompensa === 'string' ? fila.etiqueta_recompensa : '',
    endsAt,
    claimed: false,
  }
}

/** Fila remota de `retos_reclamados` → reclamación de dominio, o null. */
export function mapearReclamacion(fila: RetoReclamadoRemoto): ReclamacionReto | null {
  if (!fila || typeof fila !== 'object') return null
  const retoId = typeof fila.reto_id === 'string' ? fila.reto_id.trim() : ''
  if (!retoId) return null
  const fecha = fechaValida(fila.reclamado_en)
  return { retoId, reclamadoEn: fecha }
}

/** Opciones de la fuente remota de retos. */
export interface OpcionesRetosRemotas {
  /** Id real en sesión (`perfiles.id` = `auth.uid()`) o null sin sesión. */
  identidad: () => string | null
  /** Perfil visible propio, para asegurar `perfiles` antes del insert. */
  perfil?: () => { apodo: string; nombre: string } | null
  /** Cliente ya construido (tests). Por defecto, el de `@/lib/supabase`. */
  cliente?: SupabaseClient | null
}

/**
 * Fuente remota de retos: catálogo público + reclamaciones propias.
 * Nunca lanza; cada método se protege por su cuenta.
 */
export function crearFuenteRetosRemota({
  identidad,
  perfil,
  cliente = obtenerCliente(),
}: OpcionesRetosRemotas): FuenteRetos {
  /** Perfil ya asegurado en esta instancia (se reintenta si cambia la sesión). */
  let perfilAsegurado: string | null = null
  let asegurando: Promise<void> | null = null

  /**
   * Garantiza la fila de `perfiles` antes del insert: `retos_reclamados`
   * tiene FK a `perfiles(id)` y `perfiles_alta_propia` solo permite la
   * propia. Mismo patrón que las escrituras de 3c (`remota.ts`).
   */
  async function asegurarPerfil(usuarioId: string): Promise<void> {
    if (perfilAsegurado === usuarioId) return
    if (!asegurando) {
      const datos = perfil?.() ?? null
      asegurando = (async () => {
        try {
          if (!cliente || !datos) return
          const { error } = await cliente.from('perfiles').upsert(
            { id: usuarioId, apodo: datos.apodo, nombre: datos.nombre },
            { onConflict: 'id', ignoreDuplicates: true },
          )
          if (!error) {
            perfilAsegurado = usuarioId
            return
          }
          try {
            const { data } = await cliente
              .from('perfiles')
              .select('id')
              .eq('id', usuarioId)
              .maybeSingle()
            if (data) perfilAsegurado = usuarioId
          } catch {
            /* Sin comprobación: el insert siguiente decidirá. */
          }
        } catch {
          /* Red caída: el insert siguiente también fallará en silencio. */
        } finally {
          asegurando = null
        }
      })()
    }
    await asegurando
  }

  return {
    async listarRetos(): Promise<CatalogoRetos> {
      try {
        if (!cliente) return { retos: [], origen: 'remoto' }

        const { data, error } = await cliente
          .from('retos')
          .select(RETO_COLUMNAS)
          .order('creado_en', { ascending: true })
          .limit(MAX_RETOS)

        if (error) return { retos: [], origen: 'remoto' }

        const filas = (data ?? []) as unknown as RetoRemoto[]
        const retos = filas
          .map((fila) => mapearReto(fila))
          .filter((reto): reto is Challenge => reto !== null)
        /* Respuesta OK aunque venga vacía: vacío real, no fallo de red. */
        return { retos, origen: 'remoto', vacioEsReal: true }
      } catch {
        return { retos: [], origen: 'remoto' }
      }
    },

    async listarReclamados(): Promise<ReclamacionReto[]> {
      const detalle = await this.listarReclamadosDetalle!()
      return detalle.reclamados
    },

    async listarReclamadosDetalle(): Promise<import('./types').ListadoReclamados> {
      const usuarioId = identidad()
      if (!cliente || !usuarioId) return { reclamados: [], origen: 'remoto' }
      try {
        const { data, error } = await cliente
          .from('retos_reclamados')
          .select('reto_id, reclamado_en')
          .eq('usuario_id', usuarioId)

        if (error) return { reclamados: [], origen: 'remoto' }

        const filas = (data ?? []) as unknown as RetoReclamadoRemoto[]
        const reclamados = filas
          .map((fila) => mapearReclamacion(fila))
          .filter((reclamacion): reclamacion is ReclamacionReto => reclamacion !== null)
        /* Respuesta OK aunque venga vacía: vacío real, no fallo de red. */
        return { reclamados, origen: 'remoto', vacioEsReal: true }
      } catch {
        return { reclamados: [], origen: 'remoto' }
      }
    },

    async reclamarReto(
      retoId: string,
      contexto: ContextoEscritura,
    ): Promise<ResultadoEscritura> {
      const usuarioId = identidad()
      if (
        !cliente ||
        !usuarioId ||
        usuarioId !== contexto.usuarioId ||
        typeof retoId !== 'string' ||
        !retoId.trim()
      ) {
        return { ok: false }
      }
      try {
        await asegurarPerfil(usuarioId)
        const { error } = await cliente
          .from('retos_reclamados')
          .insert({ reto_id: retoId, usuario_id: usuarioId })
        /* 23505 = ya estaba reclamado (PK reto_id+usuario_id): idempotente. */
        if (error) {
          return (error as { code?: string }).code === '23505'
            ? { ok: true }
            : { ok: false }
        }
        return { ok: true }
      } catch {
        return { ok: false }
      }
    },
  }
}

/** Cargador del inventario local de retos (lo presta el store). */
export type CargadorRetosLocal = () => Challenge[]

/**
 * Fuente local de retos: devuelve el inventario que ya vive en el store
 * (`state.challenges`, localStorage + semillas) y las reclamaciones hechas
 * en local. Escribir no hace nada (`{ ok: false }`), igual que 3c.
 */
export function crearFuenteRetosLocal(leer: CargadorRetosLocal): FuenteRetos {
  const leerSeguro = (): Challenge[] => {
    try {
      const retos = leer()
      return Array.isArray(retos) ? retos : []
    } catch {
      return []
    }
  }

  return {
    async listarRetos(): Promise<CatalogoRetos> {
      return { retos: leerSeguro(), origen: 'local' }
    },
    async listarReclamados(): Promise<ReclamacionReto[]> {
      return leerSeguro()
        .filter((reto) => reto.claimed)
        .map((reto) => ({ retoId: reto.id, reclamadoEn: null }))
    },
    async reclamarReto(): Promise<ResultadoEscritura> {
      return { ok: false }
    },
  }
}

/** Opciones del selector de retos. */
export interface OpcionesFuenteRetos {
  /** Inventario local ya hidratado de retos. */
  local: CargadorRetosLocal
  /** Id real en sesión; getter porque la sesión cambia. */
  identidad?: () => string | null
  /** Perfil propio para asegurarlo antes de reclamar. */
  perfil?: () => { apodo: string; nombre: string } | null
  /** Fuente remota ya construida (tests). */
  remota?: FuenteRetos | null
  /** ¿Hay backend configurado? Por defecto, `supabaseDisponible`. */
  disponible?: boolean
}

/**
 * Selector de retos: remoto con caída silenciosa a local.
 *
 * - Catálogo: si la remota falla o vuelve vacía, se usa el inventario local
 *   (regla de oro: la liga nunca se queda sin retos).
 * - Reclamados: sin sesión, local; si la remota falla **o vuelve vacía**
 *   (la remota no lanza: sin red devuelve `[]`), local. Así una reclamación
 *   hecha sin red no se pierde al recargar.
 * - Reclamar: remoto si hay backend/sesión; si no, `{ ok: false }`.
 * Ningún método lanza.
 */
export function crearFuenteRetos({
  local,
  identidad = () => null,
  perfil,
  remota,
  disponible = supabaseDisponible,
}: OpcionesFuenteRetos): FuenteRetos {
  const fuenteLocal = crearFuenteRetosLocal(local)
  if (!disponible) return fuenteLocal

  const fuenteRemota = remota ?? crearFuenteRetosRemota({ identidad, perfil })

  return {
    async listarRetos(): Promise<CatalogoRetos> {
      try {
        const catalogo = await fuenteRemota.listarRetos()
        // Con sesión real, un catálogo remoto vacío es real (no reinyectar demo).
        if (catalogo.retos.length > 0 || (catalogo.vacioEsReal === true && Boolean(identidad()))) {
          return catalogo
        }
      } catch {
        /* Sin red, sin permiso o backend caído: se sigue con lo local. */
      }
      return fuenteLocal.listarRetos()
    },

    async listarReclamados(): Promise<ReclamacionReto[]> {
      if (!identidad()) return fuenteLocal.listarReclamados()
      try {
        if (typeof fuenteRemota.listarReclamadosDetalle === 'function') {
          const detalle = await fuenteRemota.listarReclamadosDetalle()
          // Vacío real remoto (OK) no debe reinyectar reclamaciones demo locales.
          if (detalle.reclamados.length > 0 || detalle.vacioEsReal === true) {
            return detalle.reclamados
          }
        } else {
          const reclamados = await fuenteRemota.listarReclamados()
          if (reclamados.length > 0) return reclamados
        }
      } catch {
        /* Sin red, sin permiso o backend caído: se sigue con lo local. */
      }
      return fuenteLocal.listarReclamados()
    },

    async reclamarReto(
      retoId: string,
      contexto: ContextoEscritura,
    ): Promise<ResultadoEscritura> {
      try {
        return await fuenteRemota.reclamarReto(retoId, contexto)
      } catch {
        return { ok: false }
      }
    },
  }
}
