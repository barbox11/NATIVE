#!/usr/bin/env node
/**
 * migrar-demo.mjs — siembra idempotente de los datos demo de NATIVE (Supabase).
 *
 * QUÉ HACE
 *   Lee las semillas reales del repo (NO las duplica a mano):
 *     - src/data/social.ts      → SEED_USERS, SEED_POSTS, SEED_CHALLENGES
 *     - src/stores/social.ts    → DEFAULT_FOLLOWING / DEFAULT_FOLLOWERS
 *   y genera un SQL con:
 *     - perfiles           (demo = true, uuid determinista uuidv5 por @apodo)
 *     - entradas           (SEED_POSTS, sin `src` en fotos; solo metadatos)
 *     - comentarios        (los comentarios de SEED_POSTS)
 *     - entradas_utiles    ("útil" de las semillas)
 *     - seguimientos       (grafo por defecto del usuario demo)
 *     - retos              (catálogo de SEED_CHALLENGES; sin progreso por usuario)
 *     - guias              (SOLO con --guias: 2 filas en estado 'pendiente')
 *
 *   Todo va en UNA transacción y con ON CONFLICT DO NOTHING (o upsert por id
 *   determinista en perfiles), así que se puede re-ejecutar sin duplicar.
 *   El resumen final (insertados/saltados por tabla) lo calcula la propia BD.
 *
 * DECISIONES IMPORTANTES
 *   - `perfiles.id` es `uuid PRIMARY KEY REFERENCES auth.users(id)` (0002);
 *     NO existe `auth_id`. Por la FK, cada perfil demo necesita su fila en
 *     `auth.users` (sin contraseña, correo `@demo.native.invalid`, sin
 *     confirmar; no son cuentas utilizables). El perfil queda con
 *     `demo = true` y uuidv5('native-demo:' + apodo).
 *   - `perfiles.demo` SÍ existe en 0002: no hace falta migración nueva.
 *   - No se migran: notificaciones, savedBy, report/moderation, avatares,
 *     `retos_reclamados` (estado por usuario), `current`/`claimed`.
 *   - Las `guias` son OPCIONALES (--guias) y quedan en `estado = 'pendiente'`
 *     (0006 solo expone públicamente los `avalado`). `usuario_id` es UNIQUE,
 *     por eso cada credencial usa un perfil demo distinto:
 *       NAT-2026-0001 → perfil demo `explorador` (expediente demo)
 *       NAT-2026-0184 → perfil demo `andres.filo` (semilla del post de PNN)
 *
 * CREDENCIALES (nunca se escriben en el repo ni se imprimen)
 *   Se leen de variables de entorno y, si faltan, de `.env.local` (gitignored):
 *     - VITE_SUPABASE_URL        → de aquí sale el project ref
 *     - SUPABASE_DB_PASSWORD     → para psql (usuario postgres)
 *     - SUPABASE_ACCESS_TOKEN    → para la Management API de Supabase
 *   Vías de escritura (--via=auto|psql|api; por defecto auto):
 *     - psql: si `psql` está en el PATH y hay SUPABASE_DB_PASSWORD
 *             (conexión directa db.<ref>.supabase.co, usuario postgres)
 *     - api : Management API (`POST /v1/projects/<ref>/database/query`) con
 *             SUPABASE_ACCESS_TOKEN (fetch nativo, sin dependencias)
 *   La anon key NO sirve para esto (RLS impide escribir autores ajenos).
 *
 * USO
 *   node scripts/migrar-demo.mjs --dry
 *       Plan en seco: no lee .env.local, no abre conexión, imprime conteos,
 *       descartes y un INSERT de ejemplo por tabla.
 *   node scripts/migrar-demo.mjs --dry --sql
 *       Igual, pero imprime todo el SQL generado.
 *   node scripts/migrar-demo.mjs --guias
 *       Siembra real (todas las tablas + guías). Re-ejecutable.
 *   node scripts/migrar-demo.mjs --solo=perfiles,entradas
 *       Siembra real solo de las tablas indicadas (respetar dependencias:
 *       perfiles antes que entradas/comentarios/útiles/seguimientos/guias).
 *   node scripts/migrar-demo.mjs --via=psql
 *       Fuerza una vía concreta (auto | psql | api).
 *   node scripts/migrar-demo.mjs --dry --sql-out=seed-demo.sql
 *       Escribe el SQL generado en un archivo (no se ejecuta en --dry).
 *
 * VERIFICACIÓN TRAS LA SIEMBRA REAL (psql o SQL editor de Supabase):
 *   select count(*) from public.perfiles where demo;
 *   select count(*) from public.entradas where demo;
 *   select count(*) from public.comentarios;
 *   select count(*) from public.entradas_utiles;
 *   select count(*) from public.seguimientos;
 *   select count(*) from public.retos;
 *   select credencial, estado from public.guias order by credencial;
 */

import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const TABLAS = [
  'perfiles',
  'entradas',
  'comentarios',
  'entradas_utiles',
  'seguimientos',
  'retos',
  'guias',
]

/* ============================================================
 * 0. Argumentos
 * ============================================================ */

const opciones = {
  dry: false,
  guias: false,
  sql: false,
  solo: null,
  via: 'auto',
  sqlOut: null,
  ayuda: false,
}

function errorUso(mensaje) {
  console.error(`Error: ${mensaje}`)
  console.error('Usa `node scripts/migrar-demo.mjs --help` para ver el uso.')
  process.exit(1)
}

for (const arg of process.argv.slice(2)) {
  if (arg === '--dry') opciones.dry = true
  else if (arg === '--guias') opciones.guias = true
  else if (arg === '--sql') opciones.sql = true
  else if (arg === '--help' || arg === '-h') opciones.ayuda = true
  else if (arg.startsWith('--solo=')) {
    const lista = arg
      .slice('--solo='.length)
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
    if (lista.length === 0) errorUso('--solo= necesita al menos una tabla')
    const desconocidas = lista.filter((t) => !TABLAS.includes(t))
    if (desconocidas.length > 0) {
      errorUso(`tablas desconocidas en --solo: ${desconocidas.join(', ')} (válidas: ${TABLAS.join(', ')})`)
    }
    opciones.solo = lista
  } else if (arg.startsWith('--via=')) {
    const via = arg.slice('--via='.length).trim().toLowerCase()
    if (!['auto', 'psql', 'api'].includes(via)) errorUso('--via= debe ser auto, psql o api')
    opciones.via = via
  } else if (arg.startsWith('--sql-out=')) {
    const ruta = arg.slice('--sql-out='.length).trim()
    if (!ruta) errorUso('--sql-out= necesita una ruta de archivo')
    opciones.sqlOut = ruta
  } else {
    errorUso(`argumento no reconocido: ${arg}`)
  }
}

if (opciones.ayuda) {
  const cabecera = readFileSync(fileURLToPath(import.meta.url), 'utf8')
  const inicio = cabecera.indexOf('/**')
  const fin = cabecera.indexOf('*/')
  console.log(cabecera.slice(inicio + 3, fin).replace(/^ \* ?/gm, '').trim())
  process.exit(0)
}

/** Por defecto se siembra todo MENOS `guias` (paso opcional con --guias). */
const TABLAS_POR_DEFECTO = TABLAS.filter((t) => t !== 'guias')
const seleccion = new Set(opciones.solo ?? TABLAS_POR_DEFECTO)
if (opciones.guias) seleccion.add('guias')

/* ============================================================
 * 1. Lectura de semillas reales (sin dependencias ni build)
 * ============================================================ */

/** Devuelve el literal `[...]`/`{...}` que sigue a `export const NOMBRE ... =`. */
function extraerLiteral(fuente, nombre) {
  const re = new RegExp(`export\\s+const\\s+${nombre}\\b[^=]*=`)
  const m = re.exec(fuente)
  if (!m) throw new Error(`No se encontró la constante ${nombre} en la fuente`)
  let i = m.index + m[0].length
  while (i < fuente.length && /\s/.test(fuente[i])) i++
  const pares = { '[': ']', '{': '}', '(': ')' }
  const pila = []
  let inicioLiteral = -1
  for (let j = i; j < fuente.length; j++) {
    const ch = fuente[j]
    const sig = fuente[j + 1]
    if (ch === '/' && sig === '/') {
      while (j < fuente.length && fuente[j] !== '\n') j++
      continue
    }
    if (ch === '/' && sig === '*') {
      j += 2
      while (j < fuente.length && !(fuente[j] === '*' && fuente[j + 1] === '/')) j++
      j++
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      const comilla = ch
      j++
      while (j < fuente.length) {
        if (fuente[j] === '\\') j += 2
        else if (fuente[j] === comilla) break
        else j++
      }
      continue
    }
    if (pares[ch]) {
      if (inicioLiteral === -1) inicioLiteral = j
      pila.push(pares[ch])
    } else if (pila.length > 0 && ch === pila[pila.length - 1]) {
      pila.pop()
      if (pila.length === 0) return fuente.slice(inicioLiteral, j + 1)
    }
  }
  throw new Error(`Literal sin cerrar para ${nombre}`)
}

function evaluarLiteral(literal, ayudantes = {}) {
  const nombres = Object.keys(ayudantes)
  const fn = new Function(...nombres, `return (${literal});`)
  return fn(...nombres.map((n) => ayudantes[n]))
}

function extraerArraySimple(fuente, nombre) {
  const re = new RegExp(`const\\s+${nombre}\\s*(?::[^=]+)?=\\s*(\\[[^\\]]*\\])`)
  const m = re.exec(fuente)
  if (!m) throw new Error(`No se encontró ${nombre}`)
  return evaluarLiteral(m[1])
}

const fuenteSocial = readFileSync(join(RAIZ, 'src/data/social.ts'), 'utf8')
const fuenteStore = readFileSync(join(RAIZ, 'src/stores/social.ts'), 'utf8')

const AHORA = Date.now()
const HORA = 60 * 60 * 1000
const mHuellas = /const\s+SEED_HUELLAS\s*=\s*(\d+)/.exec(fuenteSocial)
const ayudantes = {
  CURRENT_USER_ID: 'me',
  SEED_HUELLAS: mHuellas ? Number(mHuellas[1]) : 0,
  hoursAgo: (h) => new Date(AHORA - h * HORA).toISOString(),
  monthEnd: () => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth() + 1, 1, 0, 0, 0, 0).toISOString()
  },
}

const SEED_USERS = evaluarLiteral(extraerLiteral(fuenteSocial, 'SEED_USERS'), ayudantes)
const SEED_POSTS = evaluarLiteral(extraerLiteral(fuenteSocial, 'SEED_POSTS'), ayudantes)
const SEED_CHALLENGES = evaluarLiteral(extraerLiteral(fuenteSocial, 'SEED_CHALLENGES'), ayudantes)
const DEFAULT_FOLLOWING = extraerArraySimple(fuenteStore, 'DEFAULT_FOLLOWING')
const DEFAULT_FOLLOWERS = extraerArraySimple(fuenteStore, 'DEFAULT_FOLLOWERS')
const ID_USUARIO_ACTUAL = ayudantes.CURRENT_USER_ID

if (!Array.isArray(SEED_USERS) || !Array.isArray(SEED_POSTS) || !Array.isArray(SEED_CHALLENGES)) {
  throw new Error('Las semillas no se pudieron interpretar como arrays')
}

/* ============================================================
 * 2. UUIDv5 determinista (RFC 4122, SHA-1)
 * ============================================================ */

const NAMESPACE_DEMO = 'a3f1c2d4-5b6e-4f70-8a91-0c2d3e4f5a6b'

function uuidV5(nombre, namespace = NAMESPACE_DEMO) {
  const ns = Buffer.from(namespace.replace(/-/g, ''), 'hex')
  const hash = createHash('sha1')
    .update(Buffer.concat([ns, Buffer.from(nombre, 'utf8')]))
    .digest()
  const bytes = Buffer.from(hash.subarray(0, 16))
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = bytes.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/* ============================================================
 * 3. Validación y construcción del plan
 * ============================================================ */

const descartes = []
function descartar(tabla, id, motivo) {
  descartes.push({ tabla, id: String(id ?? '(sin id)'), motivo })
}

const longitud = (s) => Array.from(String(s ?? '').trim()).length
const esFechaValida = (v) => typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Date.parse(v))
const esEnteroNoNegativo = (n) => Number.isFinite(n) && Number.isInteger(n) && n >= 0

const APODO_RE = /^[a-z0-9._]{3,24}$/
const TIPOS_ENTRADA = new Set(['salida', 'hallazgo', 'reporte', 'pregunta', 'nota'])
const VISIBILIDADES = new Set(['publico', 'seguidores'])
const UNIDADES_RETO = new Set(['salidas', 'km', 'fotos', 'reportes'])
const TIPOS_GUIA = new Set(['persona_natural', 'persona_juridica'])
const CREDENCIAL_RE = /^NAT-[0-9]{4}-[0-9]{4}$/

/* --- 3.1 perfiles --- */
const perfiles = []
const uuidPorSeedId = new Map()
const apodosVistos = new Set()

for (const u of SEED_USERS) {
  const motivos = []
  if (!u || typeof u !== 'object') {
    descartar('perfiles', '?', 'usuario sin forma de objeto')
    continue
  }
  if (typeof u.handle !== 'string' || !APODO_RE.test(u.handle)) {
    motivos.push(`apodo inválido (${JSON.stringify(u.handle)})`)
  }
  if (typeof u.name !== 'string' || longitud(u.name) < 2 || longitud(u.name) > 40) {
    motivos.push(`nombre fuera de 2..40 (medida ${longitud(u.name)})`)
  }
  if (typeof u.bio !== 'string' || longitud(u.bio) > 160) {
    motivos.push(`biografía fuera de <=160 (medida ${longitud(u.bio)})`)
  }
  if (!esEnteroNoNegativo(u.huellas)) motivos.push('huellas inválidas')
  if (!esEnteroNoNegativo(u.monthlyHuellas)) motivos.push('huellas_mes inválidas')
  if (!esFechaValida(u.joinedAt)) motivos.push('joinedAt inválido')
  if (typeof u.handle === 'string' && apodosVistos.has(u.handle)) {
    motivos.push('apodo duplicado en semillas')
  }
  if (motivos.length > 0) {
    descartar('perfiles', u.id ?? u.handle, motivos.join('; '))
    continue
  }
  apodosVistos.add(u.handle)
  const uuid = uuidV5(`native-demo:${u.handle}`)
  uuidPorSeedId.set(u.id, uuid)
  perfiles.push({
    seedId: u.id,
    id: uuid,
    apodo: u.handle,
    nombre: u.name.trim(),
    biografia: u.bio.trim(),
    huellas: u.huellas,
    huellas_mes: u.monthlyHuellas,
    creado_en: u.joinedAt,
  })
}

/* --- 3.2 entradas --- */
const entradas = []
const entradaIdsValidos = new Set()

for (const p of SEED_POSTS) {
  const motivos = []
  if (!p || typeof p !== 'object') {
    descartar('entradas', '?', 'entrada sin forma de objeto')
    continue
  }
  if (typeof p.id !== 'string' || p.id.trim() === '') motivos.push('id vacío')
  const autorId = uuidPorSeedId.get(p.authorId)
  if (!autorId) motivos.push(`autor desconocido o descartado (${p.authorId})`)
  if (!TIPOS_ENTRADA.has(p.type)) motivos.push(`tipo inválido (${p.type})`)
  if (typeof p.title !== 'string' || longitud(p.title) < 6 || longitud(p.title) > 120) {
    motivos.push(`título fuera de 6..120 (${longitud(p.title)})`)
  }
  if (typeof p.body !== 'string' || longitud(p.body) < 20 || longitud(p.body) > 1200) {
    motivos.push(`cuerpo fuera de 20..1200 (${longitud(p.body)})`)
  }
  const visibilidad = p.visibility ?? 'publico'
  if (!VISIBILIDADES.has(visibilidad)) motivos.push(`visibilidad inválida (${p.visibility})`)
  const etiquetas = Array.isArray(p.tags) ? p.tags.filter((t) => typeof t === 'string') : []
  if (etiquetas.length > 6) motivos.push(`demasiadas etiquetas (${etiquetas.length} > 6)`)
  if (!esEnteroNoNegativo(p.usefulPoints ?? 0)) motivos.push('usefulPoints inválido')
  if (!esFechaValida(p.createdAt)) motivos.push('createdAt inválido')

  if (motivos.length > 0) {
    descartar('entradas', p.id, motivos.join('; '))
    continue
  }
  entradaIdsValidos.add(p.id)
  // `fotos` guarda solo metadatos {id, alt, seed}; se descarta cualquier `src` (0002:60).
  const fotos = (Array.isArray(p.photos) ? p.photos : []).map((f, i) => ({
    id: typeof f?.id === 'string' ? f.id : `foto-${i}`,
    alt: typeof f?.alt === 'string' ? f.alt : '',
    seed: typeof f?.seed === 'number' && Number.isFinite(f.seed) ? f.seed : i,
  }))
  let estadisticas = null
  if (p.stats && typeof p.stats === 'object') {
    const s = {}
    for (const k of ['distanceKm', 'elevationGainM', 'durationMin']) {
      if (typeof p.stats[k] === 'number' && Number.isFinite(p.stats[k])) s[k] = p.stats[k]
    }
    if (Object.keys(s).length > 0) estadisticas = s
  }
  let guia = null
  if (p.guide && typeof p.guide === 'object') {
    guia = {
      name: p.guide.name,
      credentialId: p.guide.credentialId,
      kind: p.guide.kind,
    }
  }
  entradas.push({
    id: p.id,
    autor_id: autorId,
    tipo: p.type,
    titulo: p.title.trim(),
    cuerpo: p.body.trim(),
    categoria: typeof p.category === 'string' ? p.category : null,
    visibilidad,
    ruta_id: typeof p.routeId === 'string' ? p.routeId : null,
    lugar_id: typeof p.placeId === 'string' ? p.placeId : null,
    fotos,
    estadisticas,
    etiquetas,
    area_protegida_id: typeof p.protectedAreaId === 'string' ? p.protectedAreaId : null,
    guia,
    puntos_utiles: p.usefulPoints ?? 0,
    creado_en: p.createdAt,
  })
}

/* --- 3.3 comentarios (derivados de entradas válidas) --- */
const comentarios = []
const comentarioIds = new Set()

for (const p of SEED_POSTS) {
  if (!Array.isArray(p?.comments)) continue
  for (const c of p.comments) {
    const motivos = []
    if (!c || typeof c !== 'object') {
      descartar('comentarios', '?', 'comentario sin forma de objeto')
      continue
    }
    if (typeof c.id !== 'string' || c.id.trim() === '') motivos.push('id vacío')
    else if (comentarioIds.has(c.id)) motivos.push('id duplicado en semillas')
    if (!entradaIdsValidos.has(p.id)) motivos.push(`entrada no migrada (${p.id})`)
    const autorId = uuidPorSeedId.get(c.authorId)
    if (!autorId) motivos.push(`autor desconocido o descartado (${c.authorId})`)
    if (typeof c.body !== 'string' || longitud(c.body) < 2 || longitud(c.body) > 500) {
      motivos.push(`cuerpo fuera de 2..500 (${longitud(c.body)})`)
    }
    if (!esFechaValida(c.createdAt)) motivos.push('createdAt inválido')
    if (motivos.length > 0) {
      descartar('comentarios', c.id, motivos.join('; '))
      continue
    }
    comentarioIds.add(c.id)
    comentarios.push({
      id: c.id,
      entrada_id: p.id,
      autor_id: autorId,
      padre_id: null,
      cuerpo: c.body.trim(),
      creado_en: c.createdAt,
    })
  }
}

/* --- 3.4 entradas_utiles (útil de las semillas; deduplicado) --- */
const utiles = []
const paresUtiles = new Set()
let utilesNoMapeados = 0

for (const p of SEED_POSTS) {
  if (!entradaIdsValidos.has(p?.id) || !Array.isArray(p.useful)) continue
  for (const seedUid of p.useful) {
    const usuarioId = uuidPorSeedId.get(seedUid)
    if (!usuarioId) {
      utilesNoMapeados++
      descartar('entradas_utiles', `${p.id}/${seedUid}`, 'usuario de útil desconocido o descartado')
      continue
    }
    const clave = `${p.id}|${usuarioId}`
    if (paresUtiles.has(clave)) continue
    paresUtiles.add(clave)
    utiles.push({ entrada_id: p.id, usuario_id: usuarioId })
  }
}

/* --- 3.5 seguimientos (grafo por defecto del usuario demo) --- */
const seguimientos = []
const paresSeguimientos = new Set()
const uuidActual = uuidPorSeedId.get(ID_USUARIO_ACTUAL)

function agregarSeguimiento(seguidorSeed, seguidoSeed) {
  const seguidorId = uuidPorSeedId.get(seguidorSeed)
  const seguidoId = uuidPorSeedId.get(seguidoSeed)
  if (!seguidorId || !seguidoId) {
    descartar('seguimientos', `${seguidorSeed}→${seguidoSeed}`, 'perfil desconocido o descartado')
    return
  }
  if (seguidorId === seguidoId) return
  const clave = `${seguidorId}|${seguidoId}`
  if (paresSeguimientos.has(clave)) return
  paresSeguimientos.add(clave)
  seguimientos.push({ seguidor_id: seguidorId, seguido_id: seguidoId })
}

if (uuidActual) {
  for (const seguido of DEFAULT_FOLLOWING) agregarSeguimiento(ID_USUARIO_ACTUAL, seguido)
  for (const seguidor of DEFAULT_FOLLOWERS) agregarSeguimiento(seguidor, ID_USUARIO_ACTUAL)
}

/* --- 3.6 retos (catálogo; sin progreso ni reclamaciones) --- */
const retos = []
for (const r of SEED_CHALLENGES) {
  const motivos = []
  if (!r || typeof r !== 'object') {
    descartar('retos', '?', 'reto sin forma de objeto')
    continue
  }
  if (typeof r.id !== 'string' || r.id.trim() === '') motivos.push('id vacío')
  if (typeof r.title !== 'string' || longitud(r.title) < 4 || longitud(r.title) > 120) {
    motivos.push(`título fuera de 4..120 (${longitud(r.title)})`)
  }
  if (typeof r.description !== 'string' || Array.from(r.description).length > 400) {
    motivos.push(`descripción fuera de <=400 (${Array.from(r.description ?? '').length})`)
  }
  if (typeof r.target !== 'number' || !Number.isFinite(r.target) || r.target <= 0) {
    motivos.push('meta inválida')
  }
  if (!UNIDADES_RETO.has(r.unit)) motivos.push(`unidad inválida (${r.unit})`)
  if (!esEnteroNoNegativo(r.rewardPoints ?? 0)) motivos.push('rewardPoints inválido')
  if (r.endsAt !== undefined && r.endsAt !== null && !esFechaValida(r.endsAt)) {
    motivos.push('endsAt inválido')
  }
  if (motivos.length > 0) {
    descartar('retos', r.id, motivos.join('; '))
    continue
  }
  retos.push({
    id: r.id,
    titulo: r.title.trim(),
    descripcion: r.description ?? '',
    meta: r.target,
    unidad: r.unit,
    puntos_recompensa: r.rewardPoints ?? 0,
    etiqueta_recompensa: typeof r.rewardLabel === 'string' ? r.rewardLabel : '',
    termina_en: r.endsAt ?? null,
  })
}

/* --- 3.7 guías (opcionales, siempre 'pendiente') --- */
const guias = []
if (seleccion.has('guias')) {
  const propuestas = [
    {
      credencial: 'NAT-2026-0001',
      seedUsuario: ID_USUARIO_ACTUAL,
      razon_social: 'Explorador NATIVE',
      tipo: 'persona_natural',
      area_id: 'pnn-los-nevados',
      valido_hasta: '2027-12-31',
      estado: 'pendiente',
    },
    {
      credencial: 'NAT-2026-0184',
      seedUsuario: 'u-andres',
      razon_social: 'Andrés Cárdenas',
      tipo: 'persona_natural',
      area_id: 'pnn-los-nevados',
      valido_hasta: '2027-12-31',
      estado: 'pendiente',
    },
  ]
  for (const g of propuestas) {
    const motivos = []
    if (!CREDENCIAL_RE.test(g.credencial)) motivos.push('credencial inválida')
    const usuarioId = uuidPorSeedId.get(g.seedUsuario)
    if (!usuarioId) motivos.push(`perfil desconocido o descartado (${g.seedUsuario})`)
    if (!TIPOS_GUIA.has(g.tipo)) motivos.push('tipo inválido')
    if (longitud(g.razon_social) < 2) motivos.push('razón social vacía')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(g.valido_hasta)) motivos.push('valido_hasta inválido')
    if (motivos.length > 0) {
      descartar('guias', g.credencial, motivos.join('; '))
      continue
    }
    guias.push({
      id: uuidV5(`native-demo:guia:${g.credencial}`),
      usuario_id: usuarioId,
      ...g,
    })
  }
}

const plan = {
  perfiles: perfiles.length,
  entradas: entradas.length,
  comentarios: comentarios.length,
  entradas_utiles: utiles.length,
  seguimientos: seguimientos.length,
  retos: retos.length,
  guias: guias.length,
}

/* ============================================================
 * 4. Generación de SQL
 * ============================================================ */

const q = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`)
const qTexto = (v) => (v === null || v === undefined ? 'NULL::text' : `${q(v)}::text`)
const qUuid = (v) => `${q(v)}::uuid`
const qTs = (v) => (v ? `${q(v)}::timestamptz` : 'NULL::timestamptz')
const qJson = (v) => (v === null || v === undefined ? 'NULL::jsonb' : `${q(JSON.stringify(v))}::jsonb`)
const qArray = (arr) =>
  arr.length === 0 ? `'{}'::text[]` : `ARRAY[${arr.map((x) => q(x)).join(', ')}]::text[]`

/** Predicado SQL para contar las filas de nuestra propiedad (para _antes/después). */
function predicadoConteo(tabla) {
  if (tabla === 'perfiles') {
    if (perfiles.length === 0) return 'WHERE false'
    return `WHERE id IN (${perfiles.map((r) => qUuid(r.id)).join(', ')})`
  }
  if (tabla === 'entradas') {
    if (entradas.length === 0) return 'WHERE false'
    return `WHERE id IN (${entradas.map((r) => q(r.id)).join(', ')})`
  }
  if (tabla === 'comentarios') {
    if (comentarios.length === 0) return 'WHERE false'
    return `WHERE id IN (${comentarios.map((r) => q(r.id)).join(', ')})`
  }
  if (tabla === 'entradas_utiles') {
    if (utiles.length === 0) return 'WHERE false'
    const claves = utiles.map((r) => q(`${r.entrada_id}|${r.usuario_id}`)).join(', ')
    return `WHERE (entrada_id || '|' || usuario_id::text) IN (${claves})`
  }
  if (tabla === 'seguimientos') {
    if (seguimientos.length === 0) return 'WHERE false'
    const claves = seguimientos.map((r) => q(`${r.seguidor_id}|${r.seguido_id}`)).join(', ')
    return `WHERE (seguidor_id::text || '|' || seguido_id::text) IN (${claves})`
  }
  if (tabla === 'retos') {
    if (retos.length === 0) return 'WHERE false'
    return `WHERE id IN (${retos.map((r) => q(r.id)).join(', ')})`
  }
  if (tabla === 'guias') {
    if (guias.length === 0) return 'WHERE false'
    return `WHERE id IN (${guias.map((r) => qUuid(r.id)).join(', ')})`
  }
  return 'WHERE false'
}

const sentencias = Object.fromEntries(TABLAS.map((t) => [t, []]))
const tablaSql = (t) => `public.${t}`

if (seleccion.has('perfiles')) {
  for (const p of perfiles) {
    sentencias.perfiles.push(
      `-- perfil demo @${p.apodo} (uuidv5 determinista; la fila de auth.users es solo por la FK)`,
      `INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
SELECT '00000000-0000-0000-0000-000000000000'::uuid, ${qUuid(p.id)}, 'authenticated', 'authenticated',
       ${q(`${p.apodo}@demo.native.invalid`)}, NULL, NULL,
       '{"provider":"email","providers":["email"],"demo":true}'::jsonb,
       '{"demo":true}'::jsonb,
       ${qTs(p.creado_en)}, ${qTs(p.creado_en)}
WHERE NOT EXISTS (
  SELECT 1 FROM public.perfiles WHERE apodo = ${q(p.apodo)} AND id <> ${qUuid(p.id)}
)
ON CONFLICT DO NOTHING;`,
      `INSERT INTO public.perfiles (id, apodo, nombre, biografia, huellas, huellas_mes, en_bienvenida, demo, creado_en, actualizado_en)
VALUES (${qUuid(p.id)}, ${q(p.apodo)}, ${q(p.nombre)}, ${q(p.biografia)}, ${p.huellas}, ${p.huellas_mes}, false, true, ${qTs(p.creado_en)}, ${qTs(p.creado_en)})
ON CONFLICT DO NOTHING;`,
      `UPDATE public.perfiles SET
  apodo = ${q(p.apodo)},
  nombre = ${q(p.nombre)},
  biografia = ${q(p.biografia)},
  huellas = ${p.huellas},
  huellas_mes = ${p.huellas_mes},
  en_bienvenida = false,
  demo = true,
  actualizado_en = ${qTs(p.creado_en)}
WHERE id = ${qUuid(p.id)}
  AND (demo = true OR apodo = ${q(p.apodo)})
  AND NOT EXISTS (
    SELECT 1 FROM public.perfiles p2 WHERE p2.apodo = ${q(p.apodo)} AND p2.id <> ${qUuid(p.id)}
  );`,
    )
  }
}

if (seleccion.has('entradas')) {
  for (const e of entradas) {
    sentencias.entradas.push(
      `INSERT INTO public.entradas (id, autor_id, tipo, titulo, cuerpo, categoria, visibilidad, ruta_id, lugar_id, fotos, estadisticas, etiquetas, area_protegida_id, guia, puntos_utiles, oculta, demo, creado_en)
VALUES (${q(e.id)}, ${qUuid(e.autor_id)}, ${q(e.tipo)}, ${q(e.titulo)}, ${q(e.cuerpo)}, ${qTexto(e.categoria)}, ${q(e.visibilidad)}, ${qTexto(e.ruta_id)}, ${qTexto(e.lugar_id)}, ${qJson(e.fotos)}, ${e.estadisticas ? qJson(e.estadisticas) : 'NULL::jsonb'}, ${qArray(e.etiquetas)}, ${qTexto(e.area_protegida_id)}, ${e.guia ? qJson(e.guia) : 'NULL::jsonb'}, ${e.puntos_utiles}, false, true, ${qTs(e.creado_en)})
ON CONFLICT DO NOTHING;`,
    )
  }
}

if (seleccion.has('comentarios')) {
  for (const c of comentarios) {
    sentencias.comentarios.push(
      `INSERT INTO public.comentarios (id, entrada_id, autor_id, padre_id, cuerpo, creado_en)
VALUES (${q(c.id)}, ${q(c.entrada_id)}, ${qUuid(c.autor_id)}, NULL, ${q(c.cuerpo)}, ${qTs(c.creado_en)})
ON CONFLICT DO NOTHING;`,
    )
  }
}

if (seleccion.has('entradas_utiles')) {
  for (const u of utiles) {
    sentencias.entradas_utiles.push(
      `INSERT INTO public.entradas_utiles (entrada_id, usuario_id)
VALUES (${q(u.entrada_id)}, ${qUuid(u.usuario_id)})
ON CONFLICT DO NOTHING;`,
    )
  }
}

if (seleccion.has('seguimientos')) {
  for (const s of seguimientos) {
    sentencias.seguimientos.push(
      `INSERT INTO public.seguimientos (seguidor_id, seguido_id)
VALUES (${qUuid(s.seguidor_id)}, ${qUuid(s.seguido_id)})
ON CONFLICT DO NOTHING;`,
    )
  }
}

if (seleccion.has('retos')) {
  for (const r of retos) {
    sentencias.retos.push(
      `INSERT INTO public.retos (id, titulo, descripcion, meta, unidad, puntos_recompensa, etiqueta_recompensa, termina_en)
VALUES (${q(r.id)}, ${q(r.titulo)}, ${q(r.descripcion)}, ${r.meta}, ${q(r.unidad)}, ${r.puntos_recompensa}, ${q(r.etiqueta_recompensa)}, ${qTs(r.termina_en)})
ON CONFLICT DO NOTHING;`,
    )
  }
}

if (seleccion.has('guias')) {
  for (const g of guias) {
    sentencias.guias.push(
      `-- guía ${g.credencial} (perfil demo ${g.seedUsuario}; queda pendiente, no avalado)`,
      `INSERT INTO public.guias (id, usuario_id, credencial, tipo, razon_social, area_id, valido_hasta, estado)
VALUES (${qUuid(g.id)}, ${qUuid(g.usuario_id)}, ${q(g.credencial)}, ${q(g.tipo)}, ${q(g.razon_social)}, ${q(g.area_id)}, ${q(g.valido_hasta)}::date, ${q(g.estado)})
ON CONFLICT DO NOTHING;`,
    )
  }
}

const tablasActivas = TABLAS.filter((t) => seleccion.has(t))

function construirSql() {
  const partes = []
  partes.push('-- NATIVE · siembra demo idempotente — generado por scripts/migrar-demo.mjs')
  partes.push('-- Se ejecuta en UNA transacción (psql --single-transaction o query multi-sentencia)')
  partes.push('')

  /* Conteo previo de nuestras claves (permite calcular insertados/saltados reales) */
  partes.push('DROP TABLE IF EXISTS pg_temp._native_antes;')
  partes.push('CREATE TEMP TABLE _native_antes AS')
  partes.push('SELECT')
  partes.push(
    tablasActivas
      .map((t) => `  (SELECT count(*) FROM ${tablaSql(t)} ${predicadoConteo(t)}) AS ${t}`)
      .join(',\n'),
  )
  partes.push(';')
  partes.push('')

  for (const t of tablasActivas) {
    const lista = sentencias[t]
    if (lista.length === 0) {
      partes.push(`-- ${t}: sin filas válidas que insertar`)
      partes.push('')
      continue
    }
    partes.push(`-- ===== ${t} (${plan[t]}) =====`)
    partes.push(lista.join('\n'))
    partes.push('')
  }

  /* Resumen calculado por la BD: insertados = después - antes; saltados = plan - insertados */
  partes.push('-- ===== resumen =====')
  const filas = tablasActivas.map((t) => {
    const pred = predicadoConteo(t)
    const despues = `(SELECT count(*) FROM ${tablaSql(t)} ${pred})`
    return `  SELECT '${t}'::text AS tabla,
    ${despues} - (SELECT ${t} FROM _native_antes) AS insertados,
    ${plan[t]} - (${despues} - (SELECT ${t} FROM _native_antes)) AS saltados`
  })
  partes.push('SELECT json_agg(json_build_object(')
  partes.push("  'tabla', tabla, 'insertados', insertados, 'saltados', saltados")
  partes.push(')) AS resumen FROM (')
  partes.push(filas.join('\n  UNION ALL\n'))
  partes.push(') AS conteos;')
  partes.push('')
  return partes.join('\n')
}

/* ============================================================
 * 5. Carga de entorno (sin imprimir valores)
 * ============================================================ */

function leerEnvLocal(ruta) {
  const valores = {}
  if (!existsSync(ruta)) return valores
  const texto = readFileSync(ruta, 'utf8')
  for (const linea of texto.split(/\r?\n/)) {
    const limpia = linea.trim()
    if (!limpia || limpia.startsWith('#')) continue
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(limpia)
    if (!m) continue
    let valor = m[2].trim()
    if (
      (valor.startsWith('"') && valor.endsWith('"')) ||
      (valor.startsWith("'") && valor.endsWith("'"))
    ) {
      valor = valor.slice(1, -1)
    } else {
      valor = valor.replace(/\s+#.*$/, '').trim()
    }
    valores[m[1]] = valor
  }
  return valores
}

function leerEntorno() {
  const archivo = leerEnvLocal(join(RAIZ, '.env.local'))
  return (clave) => {
    const deProceso = process.env[clave]
    if (deProceso !== undefined && deProceso !== '') return deProceso
    return archivo[clave] ?? ''
  }
}

function refProyecto(env) {
  const explicito = env('SUPABASE_PROJECT_REF')
  if (explicito) return explicito
  const url = env('VITE_SUPABASE_URL')
  const m = /^https?:\/\/([a-z0-9]+)\.supabase\.co/i.exec(url)
  if (m) return m[1]
  throw new Error(
    'No se pudo deducir el project ref: define VITE_SUPABASE_URL (https://<ref>.supabase.co) o SUPABASE_PROJECT_REF',
  )
}

function hayPsql() {
  const r = spawnSync('psql', ['--version'], { encoding: 'utf8' })
  return !r.error && r.status === 0
}

/* ============================================================
 * 6. Ejecución
 * ============================================================ */

function imprimirResumenPlano(titulo, filas) {
  console.log(titulo)
  for (const f of filas) {
    console.log(
      `  ${f.tabla.padEnd(16)} insertados: ${String(f.insertados).padStart(3)}   saltados: ${String(f.saltados).padStart(3)}`,
    )
  }
}

function imprimirPlanteamiento(sql) {
  console.log('=== NATIVE · siembra de datos demo (EN SECO, sin tocar la BD) ===')
  console.log(
    `Semillas leídas: ${SEED_USERS.length} perfiles, ${SEED_POSTS.length} entradas, ` +
      `${SEED_CHALLENGES.length} retos, ${DEFAULT_FOLLOWING.length + DEFAULT_FOLLOWERS.length} relaciones de seguimiento`,
  )
  console.log('')
  console.log('Plan por tabla (filas válidas a insertar):')
  for (const t of tablasActivas) {
    console.log(`  ${t.padEnd(16)} ${String(plan[t]).padStart(3)}`)
    const primera = sentencias[t].find((s) => s.startsWith('INSERT INTO public.'))
    if (primera) {
      const compacta = primera.replace(/\s+/g, ' ')
      console.log(`    ↳ ${compacta.length > 150 ? `${compacta.slice(0, 150)}…` : compacta}`)
    }
  }
  if (!seleccion.has('guias')) {
    console.log('  guias            omitidas (paso opcional: añade --guias)')
  }
  if (descartes.length > 0) {
    console.log('')
    console.log(`Descartes (${descartes.length} filas no cumplen los CHECK del esquema; se omiten):`)
    for (const d of descartes) {
      console.log(`  - [${d.tabla}] ${d.id}: ${d.motivo}`)
    }
  } else {
    console.log('')
    console.log('Descartes: ninguno (todas las semillas cumplen los CHECK del esquema).')
  }
  console.log('')
  console.log(`Longitud del SQL generado: ${sql.length} caracteres.`)
  console.log('Modo en seco: no se lee .env.local, no se imprime ninguna credencial y no se abre conexión.')
  if (opciones.sql) {
    console.log('')
    console.log('----- SQL generado -----')
    console.log(sql)
  } else {
    console.log('Añade --sql para imprimir el SQL completo, o --sql-out=<ruta> para guardarlo.')
  }
}

function extraerResumen(payload) {
  // psql: ya llega el array; API: [{ resumen: [...] }] o variantes anidadas.
  if (typeof payload === 'string') {
    try {
      return extraerResumen(JSON.parse(payload))
    } catch {
      return null
    }
  }
  if (Array.isArray(payload)) {
    for (const item of payload) {
      const r = extraerResumen(item)
      if (r) return r
    }
    // Filas planas del propio resumen (psql): [{tabla, insertados, saltados}, …]
    // sin envoltorio {resumen: [...]} — se devuelven tal cual.
    const pareceResumen =
      payload.length > 0 &&
      payload.every(
        (i) => i && typeof i === 'object' && 'tabla' in i && 'insertados' in i,
      )
    return pareceResumen ? payload : null
  }
  if (payload && typeof payload === 'object') {
    if ('resumen' in payload) {
      const r = payload.resumen
      if (typeof r === 'string') {
        try {
          return JSON.parse(r)
        } catch {
          return null
        }
      }
      if (Array.isArray(r)) return r
    }
    for (const v of Object.values(payload)) {
      if (v && typeof v === 'object') {
        const r = extraerResumen(v)
        if (r) return r
      }
    }
  }
  return null
}

function ejecutarPsql(sql, env, ref) {
  const password = env('SUPABASE_DB_PASSWORD') || env('PGPASSWORD')
  if (!password) {
    throw new Error('La vía psql necesita SUPABASE_DB_PASSWORD (o PGPASSWORD) en entorno o .env.local')
  }
  const dir = mkdtempSync(join(tmpdir(), 'native-demo-'))
  const archivo = join(dir, 'seed.sql')
  try {
    writeFileSync(archivo, sql, 'utf8')
    const r = spawnSync(
      'psql',
      [
        '-X',
        '-q',
        '-t',
        '-A',
        '--single-transaction',
        '-v',
        'ON_ERROR_STOP=1',
        '-h',
        `db.${ref}.supabase.co`,
        '-p',
        env('SUPABASE_DB_PORT') || '5432',
        '-U',
        'postgres',
        '-d',
        'postgres',
        '-f',
        archivo,
      ],
      {
        encoding: 'utf8',
        env: {
          ...process.env,
          PGPASSWORD: password,
          PGSSLMODE: env('PGSSLMODE') || 'require',
          // El SQL va en UTF-8 (títulos y cuerpos con tildes/ñ).
          PGCLIENTENCODING: 'UTF8',
        },
      },
    )
    if (r.error) throw new Error(`No se pudo ejecutar psql: ${r.error.message}`)
    if (r.status !== 0) {
      const detalle = (r.stderr || r.stdout || '').trim().slice(0, 2000)
      throw new Error(`psql terminó con código ${r.status}: ${detalle}`)
    }
    const linea = r.stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .pop()
    const resumen = extraerResumen(linea ?? '')
    if (!resumen) {
      throw new Error(`No se pudo interpretar el resumen devuelto por psql: ${(linea ?? '').slice(0, 300)}`)
    }
    return resumen
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

async function ejecutarApi(sql, env, ref) {
  const token = env('SUPABASE_ACCESS_TOKEN')
  if (!token) {
    throw new Error(
      'La vía api necesita SUPABASE_ACCESS_TOKEN (Management API) en entorno o .env.local. ' +
        'Alternativa: instala psql y usa --via=psql con SUPABASE_DB_PASSWORD.',
    )
  }
  const url = `https://api.supabase.com/v1/projects/${encodeURIComponent(ref)}/database/query`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sql }),
  })
  const texto = await res.text()
  if (!res.ok) {
    throw new Error(
      `Management API respondió ${res.status}: ${texto.slice(0, 1500)}. ` +
        'Si el problema es la API, prueba con --via=psql (requiere psql y SUPABASE_DB_PASSWORD).',
    )
  }
  let datos
  try {
    datos = JSON.parse(texto)
  } catch {
    throw new Error(`Respuesta no JSON de Management API: ${texto.slice(0, 300)}`)
  }
  const resumen = extraerResumen(datos)
  if (!resumen) {
    throw new Error(`No se pudo interpretar el resumen de Management API: ${texto.slice(0, 500)}`)
  }
  return resumen
}

async function main() {
  const sql = construirSql()

  if (opciones.sqlOut) {
    const destino = resolve(process.cwd(), opciones.sqlOut)
    writeFileSync(destino, sql, 'utf8')
    console.log(`SQL escrito en: ${destino}`)
  }

  if (opciones.dry) {
    imprimirPlanteamiento(sql)
    return
  }

  if (descartes.length > 0) {
    console.log(`Descartes (${descartes.length} filas omitidas por validación):`)
    for (const d of descartes) {
      console.log(`  - [${d.tabla}] ${d.id}: ${d.motivo}`)
    }
  }

  const env = leerEntorno()
  const ref = refProyecto(env)

  let via = opciones.via
  if (via === 'auto') {
    if (hayPsql() && (env('SUPABASE_DB_PASSWORD') || env('PGPASSWORD'))) via = 'psql'
    else if (env('SUPABASE_ACCESS_TOKEN')) via = 'api'
    else {
      throw new Error(
        'No hay vía de escritura disponible: instala psql y define SUPABASE_DB_PASSWORD, ' +
          'o define SUPABASE_ACCESS_TOKEN para la Management API de Supabase.',
      )
    }
  }

  console.log(`Ejecutando siembra real (proyecto ${ref}, vía ${via})…`)
  let resumen
  if (via === 'psql') resumen = ejecutarPsql(sql, env, ref)
  else if (via === 'api') resumen = await ejecutarApi(sql, env, ref)
  else throw new Error(`Vía desconocida: ${via}`)

  const orden = TABLAS.filter((t) => seleccion.has(t))
  const filas = Array.isArray(resumen)
    ? [...resumen].sort((a, b) => orden.indexOf(a.tabla) - orden.indexOf(b.tabla))
    : []
  console.log('')
  imprimirResumenPlano('Resumen de la siembra (calculado por la BD):', filas)
  if (!seleccion.has('guias')) {
    console.log('  guias            omitidas (paso opcional: vuelve a ejecutar con --guias)')
  }
  console.log('')
  console.log('Listo. Re-ejecutar el script no duplica filas (todo ON CONFLICT DO NOTHING).')
}

main().catch((err) => {
  console.error(`\nError: ${err?.message ?? err}`)
  process.exit(1)
})
