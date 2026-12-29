import type { SupabaseClient } from '@supabase/supabase-js'
import { obtenerCliente, supabaseDisponible } from '@/lib/supabase'
import type { Difficulty } from '@/types'
import type { FuenteGuias, GuiaAvalado, GuiaTipo } from './types'

/**
 * Lectura de guías y empresas avalados (tabla `guias`, migración 0002:175-190)
 * para aconsejar acompañamiento en la ficha de una ruta.
 *
 * Reglas de la casa, sin excepción:
 * - Solo se aconseja a quien tiene `estado = 'avalado'` y `valido_hasta >= hoy`.
 * - Tope de 3, ordenados por verificación más reciente.
 * - **Nunca lanza**: sin backend, sin red, con error de PostgREST o sin permiso
 *   de lectura (RLS) devuelve `[]` y el bloque enseña su estado vacío honesto.
 *   Nunca se inventan nombres, credenciales ni empresas.
 * - Sin sesión también funciona donde la RLS lo permita: la consulta no pide
 *   auth, solo lee con el cliente configurado (anon si no hay sesión).
 */

/** Tope de guías aconsejados en una ficha de ruta. */
export const MAX_GUIAS = 3

/**
 * Columnas de `guias` + el perfil vinculado embebido por PostgREST.
 * La FK `usuario_id → perfiles.id` se llama `guias_usuario_id_fkey`
 * (nombre por defecto de PostgreSQL); hay que nombrarla porque
 * `verificado_por` también apunta a `perfiles` y sin pista la embebida
 * sería ambigua.
 */
export const GUIA_COLUMNAS = [
  'id',
  'credencial',
  'tipo',
  'razon_social',
  'area_id',
  'valido_hasta',
  'estado',
  'verificado_en',
  'creado_en',
  'usuario:perfiles!guias_usuario_id_fkey(id, apodo, nombre)',
].join(', ')

/** Credencial NATIVE: `NAT-2026-0001` (check de 0002:179). */
const CREDENCIAL_RE = /^NAT-[0-9]{4}-[0-9]{4}$/

/**
 * Regla de visibilidad del bloque: solo nivel medio (`moderada`) y medio
 * alto (`dificil`). `extrema` queda fuera a propósito, tal como pidió el
 * propietario: allí no se aconseja desde este bloque.
 */
export function aconsejarGuiaEnRuta(dificultad: Difficulty): boolean {
  return dificultad === 'moderada' || dificultad === 'dificil'
}

/** Hoy en fecha local `YYYY-MM-DD` (la de publicación del aval en Colombia). */
export function hoyISO(ahora: Date = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`
}

/** Perfil vinculado tal como llega embebido de PostgREST (solo lo que se pinta). */
export interface PerfilGuiaRemoto {
  id: string
  apodo: string | null
  nombre: string | null
}

/** Fila de `guias` tal como llega de PostgREST (esquema en español, 0002:175-190). */
export interface GuiaRemota {
  id: string
  credencial: string
  tipo: string
  razon_social: string
  area_id: string | null
  valido_hasta: string | null
  estado: string | null
  verificado_en: string | null
  creado_en: string | null
  /** Relación con `perfiles` vía `usuario_id`: objeto (o null). */
  usuario?: PerfilGuiaRemoto | PerfilGuiaRemoto[] | null
}

function perfilDe(fila: GuiaRemota): PerfilGuiaRemoto | null {
  const perfil = Array.isArray(fila.usuario) ? fila.usuario[0] : fila.usuario
  return perfil ?? null
}

/**
 * Fila remota → guía aconsejable, o `null` si no cumple.
 *
 * Segunda línea de defensa sobre el filtro de la consulta: aunque la RLS
 * dejara ver más filas (p. ej. a un moderador), aquí solo pasan los
 * `avalado` con vigencia de hoy en adelante y credencial con la forma
 * `NAT-AAAA-NNNN`. Lo demás no se pinta nunca.
 */
export function mapearGuia(fila: GuiaRemota, hoy: string): GuiaAvalado | null {
  if (!fila || typeof fila !== 'object') return null
  if (fila.estado !== 'avalado') return null

  const validoHasta = typeof fila.valido_hasta === 'string' ? fila.valido_hasta.slice(0, 10) : ''
  /* Comparación lexicográfica válida para fechas ISO `YYYY-MM-DD`. */
  if (!/^\d{4}-\d{2}-\d{2}$/.test(validoHasta) || validoHasta < hoy) return null

  if (typeof fila.credencial !== 'string' || !CREDENCIAL_RE.test(fila.credencial)) return null

  const razonSocial = typeof fila.razon_social === 'string' ? fila.razon_social.trim() : ''
  if (razonSocial.length < 2) return null

  if (fila.tipo !== 'persona_natural' && fila.tipo !== 'persona_juridica') return null
  const tipo: GuiaTipo = fila.tipo

  const perfil = perfilDe(fila)
  return {
    id: fila.id,
    credencial: fila.credencial,
    tipo,
    razonSocial,
    areaId: fila.area_id ?? '',
    validoHasta,
    verificadoEn: fila.verificado_en ?? null,
    apodo: perfil?.apodo ?? null,
    nombrePerfil: perfil?.nombre ?? null,
  }
}

/**
 * Fuente local de guías: lista vacía, siempre.
 *
 * Sin backend no hay registro de guías que enseñar: inventar nombres sería
 * mentir. El bloque lo explica en su estado vacío.
 */
export function crearFuenteGuiasLocal(): FuenteGuias {
  return {
    async listar(): Promise<GuiaAvalado[]> {
      return []
    },
  }
}

/**
 * Fuente remota de guías aconsejables.
 *
 * Consulta exacta a PostgREST (vía el cliente de Supabase):
 * `guias?select=…&estado=eq.avalado&valido_hasta=gte.<hoy>&order=verificado_en.desc.nullslast,creado_en.desc&limit=3`
 *
 * Nunca lanza: cualquier fallo (sin cliente, red caída, error de
 * PostgREST, RLS sin permiso) devuelve `[]`.
 */
export function crearFuenteGuiasRemota(
  cliente: SupabaseClient | null = obtenerCliente(),
  hoy: () => string = () => hoyISO(),
): FuenteGuias {
  return {
    async listar(): Promise<GuiaAvalado[]> {
      try {
        if (!cliente) return []

        const fechaHoy = hoy()
        const { data, error } = await cliente
          .from('guias')
          .select(GUIA_COLUMNAS)
          .eq('estado', 'avalado')
          .gte('valido_hasta', fechaHoy)
          .order('verificado_en', { ascending: false, nullsFirst: false })
          .order('creado_en', { ascending: false })
          .limit(MAX_GUIAS)

        if (error) return []

        const filas = (data ?? []) as unknown as GuiaRemota[]
        return filas
          .map((fila) => mapearGuia(fila, fechaHoy))
          .filter((guia): guia is GuiaAvalado => guia !== null)
          .slice(0, MAX_GUIAS)
      } catch {
        return []
      }
    },
  }
}

/** Opciones del selector de guías. */
export interface OpcionesFuenteGuias {
  /** Fuente remota ya construida (tests). Por defecto se usa Supabase. */
  remota?: FuenteGuias | null
  /** ¿Hay backend configurado? Por defecto, `supabaseDisponible`. */
  disponible?: boolean
  /** Cliente ya construido (tests). Por defecto, el de `@/lib/supabase`. */
  cliente?: SupabaseClient | null
  /** Reloj inyectable (tests): fecha de hoy `YYYY-MM-DD`. */
  hoy?: () => string
}

/**
 * Selector de guías aconsejables, con la misma forma que el del feed.
 *
 * - Sin backend configurado: local (vacío), sin tocar la red.
 * - Con backend: la remota; si lanza por cualquier motivo, vacío.
 * En ningún caso lanza: la ficha de ruta nunca se rompe por esto.
 */
export function crearFuenteGuias({
  remota,
  disponible = supabaseDisponible,
  cliente,
  hoy,
}: OpcionesFuenteGuias = {}): FuenteGuias {
  if (!disponible) return crearFuenteGuiasLocal()

  const fuenteRemota = remota ?? crearFuenteGuiasRemota(cliente ?? obtenerCliente(), hoy)

  return {
    async listar(): Promise<GuiaAvalado[]> {
      try {
        return await fuenteRemota.listar()
      } catch {
        return []
      }
    },
  }
}
