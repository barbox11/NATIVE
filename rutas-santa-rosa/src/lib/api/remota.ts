import type { SupabaseClient } from '@supabase/supabase-js'
import { obtenerCliente } from '@/lib/supabase'
import { CATEGORY_META, type CategoryId } from '@/data/categories'
import { PLACES } from '@/data/places'
import { ROUTES } from '@/data/routes'
import type { GuideKind } from '@/types/guides'
import type {
  Post,
  PostComment,
  PostGuide,
  PostPhoto,
  PostStats,
  PostType,
  SocialUser,
} from '@/types/social'
import type {
  ContextoEscritura,
  FeedEntradas,
  FuenteEntradas,
  FuenteEscrituras,
  ResultadoEscritura,
} from './types'

/** Tope de una lectura: el feed no necesita más para pintarse. */
export const MAX_ENTRADAS = 50

/** Columnas del perfil que viajan junto a cada entrada. */
export const PERFIL_COLUMNAS =
  'id, apodo, nombre, biografia, avatar_url, huellas, huellas_mes, en_bienvenida, demo, creado_en, actualizado_en'

/**
 * Columnas de `entradas` + el perfil del autor embebido por PostgREST.
 * La FK `autor_id → perfiles.id` se llama `entradas_autor_id_fkey`
 * (migración 0002); RLS deja leer el perfil porque `perfiles_lectura`
 * es pública.
 */
export const ENTRADA_COLUMNAS = [
  'id',
  'autor_id',
  'tipo',
  'titulo',
  'cuerpo',
  'categoria',
  'visibilidad',
  'ruta_id',
  'lugar_id',
  'fotos',
  'estadisticas',
  'etiquetas',
  'area_protegida_id',
  'guia',
  'puntos_utiles',
  'oculta',
  'demo',
  'creado_en',
  'actualizado_en',
  `autor:perfiles!entradas_autor_id_fkey(${PERFIL_COLUMNAS})`,
].join(', ')

/** Fila de `perfiles` tal como llega de PostgREST (esquema en español). */
export interface PerfilRemoto {
  id: string
  apodo: string
  nombre: string
  biografia: string | null
  avatar_url: string | null
  huellas: number | null
  huellas_mes: number | null
  en_bienvenida: boolean | null
  demo: boolean | null
  creado_en: string | null
  actualizado_en?: string | null
}

/** Fila de `entradas` con el autor embebido. Los `jsonb` llegan sin tipar. */
export interface EntradaRemota {
  id: string
  autor_id: string
  tipo: string
  titulo: string
  cuerpo: string
  categoria: string | null
  visibilidad: string | null
  ruta_id: string | null
  lugar_id: string | null
  fotos: unknown
  estadisticas: unknown
  etiquetas: string[] | null
  area_protegida_id: string | null
  guia: unknown
  puntos_utiles: number | null
  oculta: boolean | null
  demo: boolean | null
  creado_en: string
  actualizado_en?: string | null
  /** Relación many-to-one: PostgREST la devuelve como objeto (o null). */
  autor?: PerfilRemoto | PerfilRemoto[] | null
}

const CATEGORIAS = Object.keys(CATEGORY_META) as CategoryId[]
const TIPOS_ENTRADA: PostType[] = ['salida', 'hallazgo', 'reporte', 'pregunta', 'nota']
const COLORES_AVATAR = ['#078080', '#3d5c66', '#f45d48', '#056464', '#2f6f7f', '#6b5547', '#b93b2c']

/** Color estable a partir del id: el remoto no guarda `avatarColor`. */
function colorPara(id: string): string {
  let hash = 0
  for (const letra of id) hash = (hash * 31 + letra.charCodeAt(0)) >>> 0
  return COLORES_AVATAR[hash % COLORES_AVATAR.length] ?? '#078080'
}

function autorDe(fila: EntradaRemota): PerfilRemoto | null {
  const autor = Array.isArray(fila.autor) ? fila.autor[0] : fila.autor
  return autor ?? null
}

function categoriaValida(valor: string | null): CategoryId {
  return valor && (CATEGORIAS as string[]).includes(valor)
    ? (valor as CategoryId)
    : 'sendero'
}

function tipoValido(valor: string): PostType {
  return (TIPOS_ENTRADA as string[]).includes(valor) ? (valor as PostType) : 'nota'
}

/** `fotos` es jsonb libre: se acepta solo lo que tenga forma de PostPhoto. */
function fotosValidas(valor: unknown): PostPhoto[] {
  if (!Array.isArray(valor)) return []
  return valor.flatMap((item, indice) => {
    if (!item || typeof item !== 'object') return []
    const foto = item as Record<string, unknown>
    return [
      {
        id: typeof foto.id === 'string' ? foto.id : `foto-${indice}`,
        alt: typeof foto.alt === 'string' ? foto.alt : '',
        seed: typeof foto.seed === 'number' ? foto.seed : indice,
        ...(typeof foto.src === 'string' ? { src: foto.src } : {}),
      },
    ]
  })
}

/** `estadisticas` es jsonb: solo se usa si trae números con la forma del Post. */
function estadisticasValidas(valor: unknown): PostStats | undefined {
  if (!valor || typeof valor !== 'object') return undefined
  const fila = valor as Record<string, unknown>
  const numero = (dato: unknown) =>
    typeof dato === 'number' && Number.isFinite(dato) ? dato : 0
  const tieneForma =
    typeof fila.distanceKm === 'number' ||
    typeof fila.elevationGainM === 'number' ||
    typeof fila.durationMin === 'number'
  if (!tieneForma) return undefined
  return {
    distanceKm: numero(fila.distanceKm),
    elevationGainM: numero(fila.elevationGainM),
    durationMin: numero(fila.durationMin),
  }
}

/** `guia` es jsonb con el aval embebido al publicar dentro de un PNN. */
function guiaValida(valor: unknown): Post['guide'] {
  if (!valor || typeof valor !== 'object') return undefined
  const fila = valor as Record<string, unknown>
  if (typeof fila.name !== 'string' || typeof fila.credentialId !== 'string') {
    return undefined
  }
  const kind: GuideKind =
    fila.kind === 'persona_juridica' ? 'persona_juridica' : 'persona_natural'
  return { name: fila.name, credentialId: fila.credentialId, kind }
}

function etiquetasValidas(valor: string[] | null): string[] {
  if (!Array.isArray(valor)) return []
  return valor.filter((etiqueta): etiqueta is string => typeof etiqueta === 'string')
}

/**
 * El remoto no guarda una `location` de texto: se deduce del catálogo local
 * de rutas/lugares (que vive en el código) y, si no hay coincidencia,
 * se usa el municipio.
 */
function ubicacion(rutaId: string | null, lugarId: string | null): string {
  if (rutaId) {
    const ruta = ROUTES.find((item) => item.id === rutaId)
    if (ruta) return ruta.name
  }
  if (lugarId) {
    const lugar = PLACES.find((item) => item.id === lugarId)
    if (lugar) return lugar.name
  }
  return 'Santa Rosa de Cabal'
}

/** Fecha ISO válida tal cual, o null (para `actualizado_en` opcional). */
function fechaIsoValida(valor: unknown): string | null {
  if (typeof valor !== 'string' || valor.trim() === '') return null
  return Number.isNaN(Date.parse(valor)) ? null : valor
}

/** Perfil remoto → tipo de dominio `SocialUser`. */
export function mapearPerfil(fila: PerfilRemoto): SocialUser {
  const actualizadoEn = fechaIsoValida(fila.actualizado_en)
  return {
    id: fila.id,
    name: fila.nombre,
    handle: fila.apodo,
    bio: fila.biografia ?? '',
    huellas: fila.huellas ?? 0,
    monthlyHuellas: fila.huellas_mes ?? 0,
    avatarColor: colorPara(fila.id),
    joinedAt: fila.creado_en ?? new Date(0).toISOString(),
    location: 'Santa Rosa de Cabal',
    followers: 0,
    stats: { outings: 0, distanceKm: 0, elevationGainM: 0 },
    ...(actualizadoEn ? { updatedAt: actualizadoEn } : {}),
    ...(fila.avatar_url ? { avatar_url: fila.avatar_url } : {}),
  }
}

/**
 * Entrada remota → tipo de dominio `Post`.
 *
 * Lo que no existe todavía en el remoto (comentarios, «útil», guardados,
 * verificaciones) se rellena vacío: la fusión del store conserva lo local.
 */
export function mapearEntrada(fila: EntradaRemota): Post {
  const autor = autorDe(fila)
  const stats = estadisticasValidas(fila.estadisticas)
  const guide = guiaValida(fila.guia)

  const post: Post = {
    id: fila.id,
    authorId: autor?.id ?? fila.autor_id,
    type: tipoValido(fila.tipo),
    title: fila.titulo,
    body: fila.cuerpo,
    category: categoriaValida(fila.categoria),
    location: ubicacion(fila.ruta_id, fila.lugar_id),
    photos: fotosValidas(fila.fotos),
    createdAt: fila.creado_en,
    useful: [],
    usefulPoints: fila.puntos_utiles ?? 0,
    usefulAwarded: [],
    comments: [],
    savedBy: [],
    tags: etiquetasValidas(fila.etiquetas),
    verified: false,
    visibility: fila.visibilidad === 'seguidores' ? 'seguidores' : 'publico',
    hidden: fila.oculta === true,
  }
  if (fila.ruta_id) post.routeId = fila.ruta_id
  if (fila.lugar_id) post.placeId = fila.lugar_id
  if (stats) post.stats = stats
  if (fila.area_protegida_id) post.protectedAreaId = fila.area_protegida_id
  if (guide) post.guide = guide
  const actualizadoEn = fechaIsoValida(fila.actualizado_en)
  if (actualizadoEn) post.updatedAt = actualizadoEn
  return post
}

/**
 * Fuente remota de entradas (solo lectura, 3a).
 *
 * Cualquier fallo (sin cliente, red, RLS, sesión) se lanza como error:
 * el selector de `index.ts` lo captura y cae a local. La app nunca se
 * rompe por falta de backend.
 */
export function crearFuenteEntradasRemota(
  cliente: SupabaseClient | null = obtenerCliente(),
): FuenteEntradas {
  return {
    async listar(): Promise<FeedEntradas> {
      if (!cliente) throw new Error('Supabase no está configurado')

      const { data, error } = await cliente
        .from('entradas')
        .select(ENTRADA_COLUMNAS)
        .order('creado_en', { ascending: false })
        .limit(MAX_ENTRADAS)

      if (error) throw new Error(error.message)

      const filas = (data ?? []) as unknown as EntradaRemota[]
      const entradas: Post[] = []
      const autores = new Map<string, SocialUser>()

      for (const fila of filas) {
        entradas.push(mapearEntrada(fila))
        const autor = autorDe(fila)
        if (autor && !autores.has(autor.id)) {
          autores.set(autor.id, mapearPerfil(autor))
        }
      }

      /* Llegar aquí es responder OK: esta fuente lanza en error, así que
         incluso un feed vacío es un vacío real, no un fallo de red. */
      return { entradas, autores: [...autores.values()], origen: 'remoto', vacioEsReal: true }
    },
  }
}

/* ============================================================
   Escrituras remotas (paso 3c)
   ============================================================ */

/**
 * Fila que se inserta en `entradas` (columnas exactas de 0002:50-70).
 * `autor_id` es uuid de `perfiles`; RLS exige `autor_id = auth.uid()`
 * (`entradas_alta_propia`, 0002:295-296).
 */
export interface EntradaInsert {
  id: string
  autor_id: string
  tipo: string
  titulo: string
  cuerpo: string
  categoria: string | null
  visibilidad: 'publico' | 'seguidores'
  ruta_id: string | null
  lugar_id: string | null
  fotos: Array<{ id: string; alt: string; seed: number }>
  estadisticas: PostStats | null
  etiquetas: string[]
  area_protegida_id: string | null
  guia: PostGuide | null
  puntos_utiles: number
}

/** Fila que se inserta en `comentarios` (columnas exactas de 0002:80-90). */
export interface ComentarioInsert {
  id: string
  entrada_id: string
  autor_id: string
  padre_id: string | null
  cuerpo: string
}

/**
 * Entrada del store → fila de `entradas`.
 *
 * Los ids son los mismos del cliente: `entradas.id` es `text primary key`
 * sin default (0002:51), así que el id local viaja tal cual y no hace falta
 * reconciliar nada en el caso normal. Los bytes de las fotos no viajan
 * (jsonb ligero `[{id, alt, seed}]`, 0002:60; Storage es un paso posterior
 * del plan §7.3): el `src` se queda en local.
 */
export function aEntradaRemota(post: Post): EntradaInsert {
  return {
    id: post.id,
    autor_id: post.authorId,
    tipo: post.type,
    titulo: post.title,
    cuerpo: post.body,
    categoria: post.category,
    visibilidad: post.visibility,
    ruta_id: post.routeId ?? null,
    lugar_id: post.placeId ?? null,
    fotos: post.photos.map(({ id, alt, seed }) => ({ id, alt, seed })),
    estadisticas: post.stats ?? null,
    etiquetas: post.tags,
    area_protegida_id: post.protectedAreaId ?? null,
    guia: post.guide ?? null,
    puntos_utiles: post.usefulPoints,
  }
}

/** Comentario del store → fila de `comentarios` (0002:80-90). */
export function aComentarioRemoto(
  entradaId: string,
  comentario: PostComment,
): ComentarioInsert {
  return {
    id: comentario.id,
    entrada_id: entradaId,
    autor_id: comentario.authorId,
    padre_id: comentario.parentId ?? null,
    cuerpo: comentario.body,
  }
}

/** Opciones de la fuente de escritura: identidad y perfil se leen al escribir. */
export interface OpcionesEscriturasRemotas {
  /** Id real en sesión (`perfiles.id` = `auth.uid()`) o null sin sesión. */
  identidad: () => string | null
  /** Perfil visible propio, para asegurar `perfiles` antes del primer insert. */
  perfil?: () => { apodo: string; nombre: string } | null
  /** Cliente ya construido (tests). Por defecto, el de `@/lib/supabase`. */
  cliente?: SupabaseClient | null
}

/**
 * Escrituras remotas por dominio (paso 3c).
 *
 * Regla de oro: nunca lanza. Sin sesión (o con un contexto de otra persona)
 * devuelve `{ ok: false }` sin tocar la red; con fallo de red, RLS 42501 o
 * tabla ausente, también. El cambio del usuario ya está en local: el backend
 * solo añade una copia.
 */
export function crearFuenteEscriturasRemota({
  identidad,
  perfil,
  cliente = obtenerCliente(),
}: OpcionesEscriturasRemotas): FuenteEscrituras {
  /** Perfil ya asegurado en esta instancia (se reintenta si cambia la sesión). */
  let perfilAsegurado: string | null = null
  /** Comparte el trabajo si dos escrituras aseguran el perfil a la vez. */
  let asegurando: Promise<void> | null = null

  /**
   * Garantiza la fila de `perfiles` antes de escribir: las FK de entradas,
   * comentarios, «útil» y seguimientos apuntan a ella. `perfiles_alta_propia`
   * (0002:288) permite insertar solo la propia; el upsert con
   * `ignoreDuplicates` no toca nada si ya existe. Si el upsert falla (p. ej.
   * apodo ocupado por otra fila) pero la mía ya está, no hay nada que hacer;
   * si no está, la escritura siguiente fallará en silencio (FK/RLS).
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
            /* Sin comprobación: la escritura siguiente decidirá. */
          }
        } catch {
          /* Red caída: la escritura siguiente también fallará en silencio. */
        } finally {
          asegurando = null
        }
      })()
    }
    await asegurando
  }

  /**
   * Ejecuta una escritura solo si hay sesión real y el contexto es de esa
   * misma persona. Cualquier fallo se traga: `{ ok: false }`.
   */
  async function escribir(
    contexto: ContextoEscritura,
    tarea: (db: SupabaseClient, usuarioId: string) => Promise<ResultadoEscritura>,
  ): Promise<ResultadoEscritura> {
    const usuarioId = identidad()
    if (!cliente || !usuarioId || usuarioId !== contexto.usuarioId) {
      return { ok: false }
    }
    try {
      await asegurarPerfil(usuarioId)
      return await tarea(cliente, usuarioId)
    } catch {
      return { ok: false }
    }
  }

  return {
    entradas: {
      crear: (entrada, contexto) =>
        escribir(contexto, async (db) => {
          const { error } = await db.from('entradas').insert(aEntradaRemota(entrada))
          return error ? { ok: false } : { ok: true, id: entrada.id }
        }),
      marcarUtil: (entradaId, activo, contexto) =>
        escribir(contexto, async (db, usuarioId) => {
          if (activo) {
            const { error } = await db
              .from('entradas_utiles')
              .insert({ entrada_id: entradaId, usuario_id: usuarioId })
            return { ok: !error }
          }
          const { error } = await db
            .from('entradas_utiles')
            .delete()
            .eq('entrada_id', entradaId)
            .eq('usuario_id', usuarioId)
          return { ok: !error }
        }),
    },
    comentarios: {
      crear: (entradaId, comentario, contexto) =>
        escribir(contexto, async (db) => {
          const { error } = await db
            .from('comentarios')
            .insert(aComentarioRemoto(entradaId, comentario))
          return error ? { ok: false } : { ok: true, id: comentario.id }
        }),
    },
    seguimientos: {
      seguir: (seguidoId, activo, contexto) =>
        escribir(contexto, async (db, usuarioId) => {
          if (activo) {
            const { error } = await db
              .from('seguimientos')
              .insert({ seguidor_id: usuarioId, seguido_id: seguidoId })
            return { ok: !error }
          }
          const { error } = await db
            .from('seguimientos')
            .delete()
            .eq('seguidor_id', usuarioId)
            .eq('seguido_id', seguidoId)
          return { ok: !error }
        }),
    },
  }
}
