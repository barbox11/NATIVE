import type { SupabaseClient } from '@supabase/supabase-js'
import { obtenerCliente, supabaseDisponible } from '@/lib/supabase'
import type {
  ModerationKind,
  ModerationLogAction,
  ModerationLogEntry,
  ModerationReport,
  ModerationStatus,
} from '@/types/social'
import type {
  AccionResolucionDenuncia,
  CargadorModeracionLocal,
  ContextoEscritura,
  FuenteModeracion,
  InstantaneaModeracionLocal,
  ListadoDenuncias,
  ListadoRegistroModeracion,
  ResultadoEscritura,
} from './types'

/**
 * Moderación remota: cola de `denuncias` e historial append-only de
 * `registro_moderacion` (migración 0002:116-148).
 *
 * Reglas de la casa:
 * - Sin sesión no se consulta nada y las escrituras devuelven `{ ok: false }`.
 * - Lectura de denuncias: sin filtro por denunciante porque la RLS
 *   `denuncias_lectura` decide (propias o todas si `es_moderador()`).
 * - Alta: `denunciante_id = auth.uid()`; la RLS `denuncias_alta` es la
 *   segunda barrera. El índice único parcial `denuncias_pendientes_idx`
 *   (tipo_destino, destino_id, denunciante_id) where estado='pendiente'
 *   rechaza repetidas con 23505: se tratan como idempotentes (`ok: true`).
 * - Resolución: UPDATE solo permitido por `denuncias_resuelve_moderador`.
 *   Un no-moderador recibe 0 filas (o 42501); se reporta `{ ok: false }`.
 *   Si la denuncia apunta a una entrada, «ocultar» escribe además
 *   `entradas.oculta = true` y «restaurar» `oculta = false` (la RLS
 *   `entradas_edita_propia_o_moderador` lo ampara). El trigger
 *   `trg_al_ocultar_entrada_notificar` (0007) avisa al autor solo en la
 *   transición false -> true: no se insertan notificaciones a mano.
 * - Registro: solo lectura; `registro_moderacion` no tiene políticas de
 *   UPDATE/DELETE (append-only) y su lectura exige `es_moderador()`.
 * - **Nunca lanza**: cualquier fallo se traduce a lista vacía / `{ ok: false }`.
 */

/** Tope de denuncias que se piden a la cola. */
export const MAX_DENUNCIAS = 100

/** Tope de entradas del registro de moderación. */
export const MAX_REGISTRO_MODERACION = 100

/** Columnas exactas de `denuncias` (0002:116-134). */
export const DENUNCIA_COLUMNAS = [
  'id',
  'tipo_destino',
  'destino_id',
  'destino_etiqueta',
  'denunciante_id',
  'motivo',
  'estado',
  'creado_en',
  'resuelto_en',
  'resuelto_por',
].join(', ')

/** Columnas exactas de `registro_moderacion` (0002:135-143). */
export const REGISTRO_MODERACION_COLUMNAS = [
  'id',
  'actor_id',
  'accion',
  'destino_etiqueta',
  'motivo',
  'fecha',
].join(', ')

/** Fila de `denuncias` tal como llega de PostgREST. */
export interface DenunciaRemota {
  id: string
  tipo_destino: string
  destino_id: string
  destino_etiqueta: string | null
  denunciante_id: string | null
  motivo: string
  estado: string
  creado_en: string | null
  resuelto_en?: string | null
  resuelto_por?: string | null
}

/** Fila de `registro_moderacion` tal como llega de PostgREST. */
export interface RegistroModeracionRemoto {
  id?: number | string | null
  actor_id: string | null
  accion: string
  destino_etiqueta: string | null
  motivo: string | null
  fecha: string | null
}

/** Fila que se inserta en `denuncias` (columnas exactas de 0002:116-134). */
export interface DenunciaInsert {
  id: string
  tipo_destino: 'entrada' | 'usuario'
  destino_id: string
  destino_etiqueta: string | null
  denunciante_id: string
  motivo: string
  estado: 'pendiente'
}

const TIPO_DESTINO_A_KIND: Record<string, ModerationKind> = {
  entrada: 'post',
  usuario: 'user',
}

const KIND_A_TIPO_DESTINO: Record<ModerationKind, 'entrada' | 'usuario'> = {
  post: 'entrada',
  user: 'usuario',
}

const ESTADOS: ModerationStatus[] = ['pendiente', 'oculto', 'descartado']
const ACCIONES_LOG: ModerationLogAction[] = ['reportar', 'ocultar', 'descartar', 'restaurar']

function fechaValida(valor: unknown): string | null {
  if (typeof valor !== 'string' || valor.trim() === '') return null
  return Number.isNaN(Date.parse(valor)) ? null : valor
}

/**
 * Fila remota → denuncia de dominio (`ModerationReport`), o null.
 *
 * Mapeo defensivo: descarta la fila sin id, con `tipo_destino` fuera del
 * CHECK de 0002:118, con `destino_id` vacío, con un `estado` fuera del
 * CHECK de 0002:122, con motivo vacío/corto o con `creado_en` no parseable.
 * `destino_etiqueta` es nullable en 0002:119: si falta se usa `destino_id`
 * para que la cola siempre tenga algo que mostrar. `denunciante_id` también
 * es nullable (`on delete set null`): se mapea a cadena vacía.
 */
export function mapearDenuncia(fila: DenunciaRemota): ModerationReport | null {
  if (!fila || typeof fila !== 'object') return null

  const id = typeof fila.id === 'string' ? fila.id.trim() : ''
  if (!id) return null

  const kind =
    typeof fila.tipo_destino === 'string' ? TIPO_DESTINO_A_KIND[fila.tipo_destino] : undefined
  if (!kind) return null

  const targetId = typeof fila.destino_id === 'string' ? fila.destino_id.trim() : ''
  if (!targetId) return null

  const estado =
    typeof fila.estado === 'string' && (ESTADOS as string[]).includes(fila.estado)
      ? (fila.estado as ModerationStatus)
      : null
  if (!estado) return null

  const reason = typeof fila.motivo === 'string' ? fila.motivo.trim().slice(0, 120) : ''
  if (reason.length < 3) return null

  const createdAt = fechaValida(fila.creado_en)
  if (!createdAt) return null

  const etiqueta =
    typeof fila.destino_etiqueta === 'string' ? fila.destino_etiqueta.trim() : ''
  const reporterId =
    typeof fila.denunciante_id === 'string' ? fila.denunciante_id.trim() : ''

  return {
    id,
    kind,
    targetId,
    targetLabel: etiqueta || targetId,
    reason,
    reporterId,
    createdAt,
    status: estado,
  }
}

/**
 * Fila remota de `registro_moderacion` → entrada de dominio, o null.
 *
 * Mapeo defensivo: descarta la fila sin `accion` conocida (CHECK de
 * 0002:138) o con `fecha` no parseable. `actor_id`, `destino_etiqueta` y
 * `motivo` son nullable en el esquema: se normalizan a cadena vacía y el
 * `reason` vacío se omite.
 */
export function mapearRegistroModeracion(
  fila: RegistroModeracionRemoto,
): ModerationLogEntry | null {
  if (!fila || typeof fila !== 'object') return null

  const action =
    typeof fila.accion === 'string' && (ACCIONES_LOG as string[]).includes(fila.accion)
      ? (fila.accion as ModerationLogAction)
      : null
  if (!action) return null

  const at = fechaValida(fila.fecha)
  if (!at) return null

  const actorId = typeof fila.actor_id === 'string' ? fila.actor_id.trim() : ''
  const targetLabel =
    typeof fila.destino_etiqueta === 'string' ? fila.destino_etiqueta.trim() : ''
  const motivo = typeof fila.motivo === 'string' ? fila.motivo.trim() : ''

  const entry: ModerationLogEntry = {
    at,
    actorId,
    action,
    targetLabel,
  }
  if (motivo) entry.reason = motivo
  return entry
}

/**
 * Denuncia de dominio → fila de `denuncias` para insertar, o null si le
 * faltan datos válidos. `denunciante_id` es siempre la identidad en sesión
 * (`auth.uid()`): nunca el id de otro.
 */
export function aDenunciaRemota(
  denuncia: ModerationReport,
  denuncianteId: string,
): DenunciaInsert | null {
  if (!denuncia || typeof denuncia !== 'object') return null

  const id = typeof denuncia.id === 'string' ? denuncia.id.trim() : ''
  const targetId = typeof denuncia.targetId === 'string' ? denuncia.targetId.trim() : ''
  const motivo = typeof denuncia.reason === 'string' ? denuncia.reason.trim().slice(0, 120) : ''
  const tipoDestino = KIND_A_TIPO_DESTINO[denuncia.kind]
  if (!id || !targetId || !tipoDestino || motivo.length < 3) return null
  if (typeof denuncianteId !== 'string' || !denuncianteId.trim()) return null

  const etiqueta =
    typeof denuncia.targetLabel === 'string' ? denuncia.targetLabel.trim() : ''

  return {
    id,
    tipo_destino: tipoDestino,
    destino_id: targetId,
    destino_etiqueta: etiqueta || null,
    denunciante_id: denuncianteId.trim(),
    motivo,
    estado: 'pendiente',
  }
}

/** Estado remoto que corresponde a cada acción local de moderación. */
function estadoParaAccion(accion: AccionResolucionDenuncia): ModerationStatus | null {
  if (accion === 'ocultar') return 'oculto'
  if (accion === 'descartar' || accion === 'restaurar') return 'descartado'
  return null
}

/**
 * Valor de `entradas.oculta` que aplica cada acción, o null si la acción no
 * debe tocar `entradas` (descartar). «Restaurar» devuelve la entrada al feed
 * público (`oculta = false`).
 */
function ocultaParaAccion(accion: AccionResolucionDenuncia): boolean | null {
  if (accion === 'ocultar') return true
  if (accion === 'restaurar') return false
  return null
}

/** Opciones de la fuente remota de moderación. */
export interface OpcionesModeracionRemotas {
  /** Id real en sesión (`perfiles.id` = `auth.uid()`) o null sin sesión. */
  identidad: () => string | null
  /** Perfil visible propio, para asegurar `perfiles` antes del alta. */
  perfil?: () => { apodo: string; nombre: string } | null
  /** Cliente ya construido (tests). Por defecto, el de `@/lib/supabase`. */
  cliente?: SupabaseClient | null
}

/**
 * Fuente remota de moderación. Nunca lanza; cada método se protege por su
 * cuenta y devuelve lista vacía / `{ ok: false }` ante cualquier fallo.
 */
export function crearFuenteModeracionRemota({
  identidad,
  perfil,
  cliente = obtenerCliente(),
}: OpcionesModeracionRemotas): FuenteModeracion {
  /** Perfil ya asegurado en esta instancia (se reintenta si cambia la sesión). */
  let perfilAsegurado: string | null = null
  let asegurando: Promise<void> | null = null

  /**
   * Garantiza la fila de `perfiles` antes del alta: `denuncias.denunciante_id`
   * tiene FK a `perfiles(id)` y `perfiles_alta_propia` solo permite la
   * propia. Mismo patrón que retos y escrituras de 3c.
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
    async listarDenuncias(): Promise<ListadoDenuncias> {
      const usuarioId = identidad()
      if (!cliente || !usuarioId) return { denuncias: [], origen: 'remoto' }
      try {
        /* Sin filtro por denunciante: la RLS `denuncias_lectura` (0002:321-322)
           devuelve las propias y, si `es_moderador()`, todas. */
        const { data, error } = await cliente
          .from('denuncias')
          .select(DENUNCIA_COLUMNAS)
          .order('creado_en', { ascending: false })
          .limit(MAX_DENUNCIAS)

        if (error) return { denuncias: [], origen: 'remoto' }

        const filas = (data ?? []) as unknown as DenunciaRemota[]
        const denuncias = filas
          .map((fila) => mapearDenuncia(fila))
          .filter((item): item is ModerationReport => item !== null)
        /* Respuesta OK aunque venga vacía: vacío real, no fallo de red. */
        return { denuncias, origen: 'remoto', vacioEsReal: true }
      } catch {
        return { denuncias: [], origen: 'remoto' }
      }
    },

    async crearDenuncia(
      denuncia: ModerationReport,
      contexto: ContextoEscritura,
    ): Promise<ResultadoEscritura> {
      const usuarioId = identidad()
      if (!cliente || !usuarioId || usuarioId !== contexto.usuarioId) {
        return { ok: false }
      }
      const fila = aDenunciaRemota(denuncia, usuarioId)
      if (!fila) return { ok: false }
      try {
        await asegurarPerfil(usuarioId)
        const { error } = await cliente.from('denuncias').insert(fila)
        if (error) {
          /* 23505 = ya hay una denuncia pendiente de esta persona sobre el
             mismo destino (`denuncias_pendientes_idx`, 0002:131-133):
             idempotente, la denuncia ya existe en remoto. */
          return (error as { code?: string }).code === '23505'
            ? { ok: true }
            : { ok: false }
        }
        return { ok: true, id: fila.id }
      } catch {
        return { ok: false }
      }
    },

    async resolverDenuncia(
      id: string,
      accion: AccionResolucionDenuncia,
      contexto: ContextoEscritura,
    ): Promise<ResultadoEscritura> {
      const usuarioId = identidad()
      const idLimpio = typeof id === 'string' ? id.trim() : ''
      const estado = estadoParaAccion(accion)
      if (
        !cliente ||
        !usuarioId ||
        usuarioId !== contexto.usuarioId ||
        !idLimpio ||
        !estado
      ) {
        return { ok: false }
      }
      try {
        /* RLS `denuncias_resuelve_moderador` (0002:325-326): si no eres
           moderador el UPDATE no toca filas (o devuelve 42501). `.select(...)`
           permite distinguir "0 filas" de "resuelta" sin lanzar y, de paso,
           obtener el destino para tocar `entradas` si hace falta. */
        const { data, error } = await cliente
          .from('denuncias')
          .update({
            estado,
            resuelto_en: new Date().toISOString(),
            resuelto_por: usuarioId,
          })
          .eq('id', idLimpio)
          .select('id, tipo_destino, destino_id')

        if (error) return { ok: false }
        const filas = Array.isArray(data) ? data : []
        const resuelta = filas[0] as
          | { id?: unknown; tipo_destino?: unknown; destino_id?: unknown }
          | undefined
        if (!resuelta) return { ok: false }

        /* Solo los moderadores superan el UPDATE anterior (RLS), así que
           llegar aquí ya garantiza el permiso para editar la entrada. */
        const oculta = ocultaParaAccion(accion)
        if (oculta !== null && resuelta.tipo_destino === 'entrada') {
          const destinoId =
            typeof resuelta.destino_id === 'string' ? resuelta.destino_id.trim() : ''
          if (!destinoId) return { ok: false }

          /* RLS `entradas_edita_propia_o_moderador` (0002:297-299). El trigger
             `trg_al_ocultar_entrada_notificar` (0007:389-394) solo dispara en
             false -> true, así que repetir «ocultar» no duplica el aviso. */
          const { data: filasEntrada, error: errorEntrada } = await cliente
            .from('entradas')
            .update({ oculta })
            .eq('id', destinoId)
            .select('id')

          if (errorEntrada) return { ok: false }
          const tocadas = Array.isArray(filasEntrada) ? filasEntrada : []
          if (tocadas.length === 0) return { ok: false }
        }

        return { ok: true, id: idLimpio }
      } catch {
        return { ok: false }
      }
    },

    async listarRegistroModeracion(): Promise<ListadoRegistroModeracion> {
      const usuarioId = identidad()
      if (!cliente || !usuarioId) return { registro: [], origen: 'remoto' }
      try {
        /* RLS `registro_moderacion_lectura` (0002:329-330): solo moderadores. */
        const { data, error } = await cliente
          .from('registro_moderacion')
          .select(REGISTRO_MODERACION_COLUMNAS)
          .order('fecha', { ascending: false })
          .order('id', { ascending: false })
          .limit(MAX_REGISTRO_MODERACION)

        if (error) return { registro: [], origen: 'remoto' }

        const filas = (data ?? []) as unknown as RegistroModeracionRemoto[]
        const registro = filas
          .map((fila) => mapearRegistroModeracion(fila))
          .filter((item): item is ModerationLogEntry => item !== null)
        /* Respuesta OK aunque venga vacía: vacío real, no fallo de red. */
        return { registro, origen: 'remoto', vacioEsReal: true }
      } catch {
        return { registro: [], origen: 'remoto' }
      }
    },
  }
}

/**
 * Fuente local de moderación: devuelve el inventario que ya vive en el
 * store (`state.moderation` y `state.moderationLog`, localStorage +
 * semillas) y no escribe en ningún sitio (`{ ok: false }`): el cambio ya
 * está en local cuando el store llama a crear o resolver.
 */
export function crearFuenteModeracionLocal(
  leer: CargadorModeracionLocal,
): FuenteModeracion {
  const leerSeguro = (): InstantaneaModeracionLocal => {
    try {
      const datos = leer()
      return {
        denuncias: Array.isArray(datos?.denuncias) ? datos.denuncias : [],
        registro: Array.isArray(datos?.registro) ? datos.registro : [],
      }
    } catch {
      return { denuncias: [], registro: [] }
    }
  }

  return {
    async listarDenuncias(): Promise<ListadoDenuncias> {
      return { denuncias: leerSeguro().denuncias, origen: 'local' }
    },
    async crearDenuncia(): Promise<ResultadoEscritura> {
      return { ok: false }
    },
    async resolverDenuncia(): Promise<ResultadoEscritura> {
      return { ok: false }
    },
    async listarRegistroModeracion(): Promise<ListadoRegistroModeracion> {
      return { registro: leerSeguro().registro, origen: 'local' }
    },
  }
}

/** Opciones del selector de moderación. */
export interface OpcionesFuenteModeracion {
  /** Inventario local ya hidratado de denuncias y registro. */
  local: CargadorModeracionLocal
  /** Id real en sesión; getter porque la sesión cambia. */
  identidad?: () => string | null
  /** Perfil propio para asegurarlo antes de denunciar. */
  perfil?: () => { apodo: string; nombre: string } | null
  /** Fuente remota ya construida (tests). */
  remota?: FuenteModeracion | null
  /** ¿Hay backend configurado? Por defecto, `supabaseDisponible`. */
  disponible?: boolean
}

/**
 * Selector de moderación: remoto con sesión, caída silenciosa a local.
 *
 * - Sin backend configurado: local, sin tocar la red.
 * - Sin sesión: local, sin consultar la remota.
 * - Listados: con sesión se intenta la remota; si vuelve vacía (p. ej.
 *   un no-moderador ante RLS) o falla (red/RLS), se usa el inventario
 *   local. Un no-moderador nunca rompe la vista.
 * - Crear/resolver: delegan en la remota, que decide por sesión y
 *   contexto; si lanza, `{ ok: false }`. Nunca lanza.
 */
export function crearFuenteModeracion({
  local,
  identidad = () => null,
  perfil,
  remota,
  disponible = supabaseDisponible,
}: OpcionesFuenteModeracion): FuenteModeracion {
  const fuenteLocal = crearFuenteModeracionLocal(local)
  if (!disponible) return fuenteLocal

  const fuenteRemota = remota ?? crearFuenteModeracionRemota({ identidad, perfil })

  return {
    async listarDenuncias(): Promise<ListadoDenuncias> {
      if (!identidad()) return fuenteLocal.listarDenuncias()
      try {
        const listado = await fuenteRemota.listarDenuncias()
        // Vacío real del remoto (OK) no debe reinyectar cola demo local.
        if (listado.denuncias.length > 0 || listado.vacioEsReal === true) return listado
      } catch {
        /* Sin red, sin permiso o backend caído: se sigue con lo local. */
      }
      return fuenteLocal.listarDenuncias()
    },

    async crearDenuncia(
      denuncia: ModerationReport,
      contexto: ContextoEscritura,
    ): Promise<ResultadoEscritura> {
      try {
        return await fuenteRemota.crearDenuncia(denuncia, contexto)
      } catch {
        return { ok: false }
      }
    },

    async resolverDenuncia(
      id: string,
      accion: AccionResolucionDenuncia,
      contexto: ContextoEscritura,
    ): Promise<ResultadoEscritura> {
      try {
        return await fuenteRemota.resolverDenuncia(id, accion, contexto)
      } catch {
        return { ok: false }
      }
    },

    async listarRegistroModeracion(): Promise<ListadoRegistroModeracion> {
      if (!identidad()) return fuenteLocal.listarRegistroModeracion()
      try {
        const listado = await fuenteRemota.listarRegistroModeracion()
        // Vacío real del remoto (OK) no debe reinyectar registro demo local.
        if (listado.registro.length > 0 || listado.vacioEsReal === true) return listado
      } catch {
        /* Sin red, sin permiso o backend caído: se sigue con lo local. */
      }
      return fuenteLocal.listarRegistroModeracion()
    },
  }
}
