import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/* ------------------------------------------------------------------
   scripts/buscar-fotos.mjs
   Descubre y descarga fotos REALES con licencia libre (Wikimedia Commons
   y Openverse) para las 7 rutas de NATIVE.
   - Sin dependencias nuevas: solo node built-ins (fetch nativo).
   - Licencias admitidas: CC0, CC BY, CC BY-SA, PDM / dominio público.
   - Rechaza: ND, NC y desconocidas.
   - Rate limit cortés: ~1 petición/segundo entre llamadas.
   Uso:
     node scripts/buscar-fotos.mjs --dry
     node scripts/buscar-fotos.mjs --solo=r01,r07
     node scripts/buscar-fotos.mjs
 ------------------------------------------------------------------ */

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const FOTOS_DIR = join(ROOT, 'public', 'fotos')
const OUT_FILE = join(ROOT, 'src', 'data', 'fotos-reales.ts')

const UA = 'NATIVE-rutas-santa-rosa/1.0 (contacto: native@example.com)'
const MAX_BYTES = 250 * 1024 // ~250 KB
const SLEEP_MS = 1100 // ~1 petición/segundo

let lastRequest = 0

function throttle() {
  return new Promise((resolve) => {
    const ahora = Date.now()
    const pausa = SLEEP_MS - (ahora - lastRequest)
    if (pausa > 0) {
      setTimeout(resolve, pausa)
    } else {
      resolve()
    }
    lastRequest = Date.now()
  })
}

/* ------------------------------------------------------------------
   Rutas y términos de búsqueda (lugares reales de Santa Rosa de Cabal
   y su entorno: Risaralda / Caldas / Quindío).
 ------------------------------------------------------------------ */
const RUTAS = [
  {
    id: 'r01',
    slug: 'aguas-termales-y-cascadas',
    nombre: 'Aguas termales y cascadas',
    terms: [
      'Santa Rosa de Cabal waterfall',
      'Chorrera de San Vicente Santa Rosa de Cabal',
      'Termales Santa Rosa de Cabal',
      'La Chorrera Risaralda Colombia',
    ],
  },
  {
    id: 'r02',
    slug: 'filo-de-la-cruz',
    nombre: 'Filo de la Cruz',
    terms: [
      'Filo de la Cruz Santa Rosa de Cabal',
      'Santa Rosa de Cabal cloud forest',
      'bosque de niebla Risaralda',
    ],
  },
  {
    id: 'r03',
    slug: 'ciclorruta-del-cafe',
    nombre: 'Ciclorruta del Café',
    terms: [
      'Paisaje Cultural Cafetero Risaralda',
      'cafetal Risaralda Colombia',
      'coffee plantation Risaralda',
    ],
  },
  {
    id: 'r04',
    slug: 'noche-en-el-bosque',
    nombre: 'Noche en el bosque',
    terms: [
      'Reserva La Florida Santa Rosa de Cabal',
      'cedro colombiano bosque andino Risaralda',
      'bosque andino Risaralda',
    ],
  },
  {
    id: 'r05',
    slug: 'rio-otun-y-valle-verde',
    nombre: 'Río Otún y Valle Verde',
    terms: ['Río Otún Risaralda', 'Rio Otun Colombia', 'Valle Verde Santa Rosa de Cabal'],
  },
  {
    id: 'r06',
    slug: 'la-gran-vuelta',
    nombre: 'La gran vuelta',
    terms: [
      'Paisaje Cultural Cafetero Risaralda',
      'río Barbo Risaralda',
      'montaña andina Risaralda Colombia',
    ],
  },
  {
    id: 'r07',
    slug: 'laguna-del-otun',
    nombre: 'Laguna del Otún',
    terms: [
      'Laguna del Otún',
      'Parque Nacional Natural Los Nevados',
      'páramo Los Nevados Colombia',
      'Laguna del Otun Colombia',
    ],
  },
]

/* ------------------------------------------------------------------ */
async function fetchJson(url, { reintentos = 4 } = {}) {
  let ultimo
  for (let i = 0; i < reintentos; i++) {
    await throttle()
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } })
      if (!res.ok) {
        ultimo = new Error(`${res.status} ${res.statusText}`)
        await new Promise((r) => setTimeout(r, 2000 * (i + 1)))
        continue
      }
      return res.json()
    } catch (err) {
      ultimo = err
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)))
    }
  }
  throw ultimo
}

async function fetchBuffer(url, { reintentos = 4 } = {}) {
  let ultimo
  for (let i = 0; i < reintentos; i++) {
    await throttle()
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } })
      if (!res.ok) {
        ultimo = new Error(`${res.status} ${res.statusText}`)
        await new Promise((r) => setTimeout(r, 2000 * (i + 1)))
        continue
      }
      return Buffer.from(await res.arrayBuffer())
    } catch (err) {
      ultimo = err
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)))
    }
  }
  throw ultimo
}

/* ------------------------------------------------------------------
   Wikimedia Commons
 ------------------------------------------------------------------ */
function commonsUrl(q, ancho = 1280) {
  return (
    'https://commons.wikimedia.org/w/api.php?' +
    new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: q,
      gsrnamespace: '6', // File:
      gsrlimit: '20',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiurlwidth: String(ancho),
      format: 'json',
      origin: '*',
    })
  )
}

async function buscarCommons(q, ancho = 1280) {
  const data = await fetchJson(commonsUrl(q, ancho))
  const pages = data.query?.pages ?? {}
  return Object.values(pages).map((p) => {
    const ii = (p.imageinfo ?? [])[0] ?? {}
    const em = ii.extmetadata ?? {}
    const campo = (clave) => String(em[clave]?.value ?? '')
    const titulo = String(p.title ?? '').replace(/^File:/, '').trim()
    return {
      fuente: 'Wikimedia Commons',
      origen: 'commons',
      titulo,
      descripcion: campo('ImageDescription'),
      autor: campo('Artist'),
      licencia: campo('LicenseShortName'),
      licenciaUrl: campo('LicenseUrl'),
      pagina: `https://commons.wikimedia.org/wiki/${encodeURIComponent(titulo.replace(/\s/g, '_'))}`,
      url: ii.thumburl ?? ii.url ?? '', // thumburl (~ancho px) antes que el original
      urlCompleta: ii.url ?? '',
      thumburl: ii.thumburl ?? '',
      ancho,
    }
  })
}

/* ------------------------------------------------------------------
   Openverse
 ------------------------------------------------------------------ */
async function buscarOpenverse(q) {
  const url =
    'https://api.openverse.org/v1/images/?' +
    new URLSearchParams({ q, license_type: 'commercial,modification', page_size: '20' })
  try {
    const data = await fetchJson(url)
    return (data.results ?? []).map((r) => ({
      fuente: 'Openverse',
      origen: 'openverse',
      titulo: r.title ?? '',
      descripcion: r.description ?? '',
      autor: r.creator ?? '',
      licencia: r.license ?? '',
      licenciaUrl: r.license_url ?? '',
      pagina: r.foreign_landing_url ?? '',
      url: r.thumbnail ?? r.url ?? '', // thumbnail primero: ya es pequeño
      urlCompleta: r.url ?? '',
      thumburl: r.thumbnail ?? '',
      ancho: null,
    }))
  } catch (err) {
    const msg = String(err.message ?? err)
    if (msg.includes('401') || msg.includes('403') || msg.includes('429')) {
      console.warn(`  [openverse] sin acceso para "${q}": ${msg}`)
      return []
    }
    throw err
  }
}

/* ------------------------------------------------------------------
   Filtro de licencia obligatorio
 ------------------------------------------------------------------ */
function limpiarHtml(s) {
  return String(s ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizarLicencia(l) {
  return String(l ?? '')
    .toLowerCase()
    .replace(/[._]/g, '-')
    .replace(/\s+/g, '-')
}

function licenciaPermitida(l) {
  const nl = normalizarLicencia(l)
  if (!nl) return false
  if (nl.includes('nd') || nl.includes('nc')) return false // no derivados / no comercial
  return (
    nl.includes('cc-by') ||
    nl.includes('cc0') ||
    nl.includes('pdm') ||
    nl.includes('public-domain') ||
    nl.includes('dominio-publico')
  )
}

function licenciaLegible(l) {
  const nl = normalizarLicencia(l)
  if (nl.includes('cc0')) return 'CC0'
  if (nl.includes('pdm') || nl.includes('public-domain') || nl.includes('dominio-publico'))
    return 'Dominio público (PDM)'
  if (nl.includes('cc-by-sa')) return 'CC BY-SA'
  if (nl.includes('cc-by')) return 'CC BY'
  return l || 'Desconocida'
}

/* ------------------------------------------------------------------
   Pertinencia: título/descripción que nombren el lugar puntúan primero
 ------------------------------------------------------------------ */
function puntuar(cand, terminos) {
  const texto = `${cand.titulo} ${cand.descripcion}`.toLowerCase()
  let puntos = 0
  for (const t of terminos) {
    if (t && texto.includes(t.toLowerCase())) puntos += 3
  }
  return puntos
}

/* ------------------------------------------------------------------
   Descarga con control de tamaño y verificación por bytes
 ------------------------------------------------------------------ */
function extensionPorMagia(buffer) {
  if (buffer.length < 4) return null
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return '.jpg'
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  )
    return '.png'
  return null
}

function commonsMasPequeno(thumburl, ancho) {
  if (!thumburl) return null
  return thumburl.replace(/\/(\d+)px-/, `/${ancho}px-`)
}

async function descargarConFallback(cand) {
  const urls = [cand.url, cand.urlCompleta].filter(Boolean)
  let urlUsada = urls[0]
  let buffer
  let ultimoErr
  for (const u of urls) {
    urlUsada = u
    try {
      buffer = await fetchBuffer(urlUsada)
      ultimoErr = null
      break
    } catch (err) {
      ultimoErr = err
    }
  }
  if (ultimoErr) return { ok: false, motivo: `descarga falló: ${ultimoErr.message}` }

  let ext = extensionPorMagia(buffer)
  if (!ext) return { ok: false, motivo: `tipo de archivo no reconocido (no es JPEG ni PNG)` }

  if (buffer.length > MAX_BYTES && cand.origen === 'commons' && cand.thumburl) {
    for (const ancho of [960, 640, 320]) {
      const menor = commonsMasPequeno(cand.thumburl, ancho)
      if (!menor || menor === urlUsada) continue
      try {
        buffer = await fetchBuffer(menor)
        urlUsada = menor
        const ext2 = extensionPorMagia(buffer)
        if (!ext2) continue
        ext = ext2
        break
      } catch {
        /* probar el siguiente ancho */
      }
    }
  }

  if (buffer.length > MAX_BYTES) {
    console.warn(
      `    ↳ supera 250 KB (${Math.round(buffer.length / 1024)} KB); se deja como está`,
    )
  }

  return { ok: true, buffer, ext, urlUsada }
}

/* ------------------------------------------------------------------
   Salida generada
 ------------------------------------------------------------------ */
function tsString(s) {
  return "'" + String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"
}

function escribirFotosReales(lineas) {
  const out = []
  out.push('// GENERADO por scripts/buscar-fotos.mjs — no editar a mano')
  out.push(
    '// Fotos reales con licencia libre para las rutas de NATIVE (Wikimedia Commons / Openverse).',
  )
  out.push('')
  out.push("export interface FotoReal {")
  out.push('  ruta: string')
  out.push('  src: string')
  out.push('  alt: string')
  out.push('  autor: string')
  out.push('  licencia: string')
  out.push('  licenciaUrl: string')
  out.push("  fuente: 'Wikimedia Commons' | 'Openverse'")
  out.push('  pagina: string')
  out.push('}')
  out.push('')
  out.push('export const FOTOS_REALES: FotoReal[] = [')
  for (const [i, linea] of lineas.entries()) {
    out.push(`  ${linea}${i < lineas.length - 1 ? ',' : ''}`)
  }
  out.push(']')
  out.push('')
  writeFileSync(OUT_FILE, out.join('\n'), 'utf8')
}

function leerEntradasExistentes() {
  const lineas = []
  if (!existsSync(OUT_FILE)) return lineas
  const contenido = readFileSync(OUT_FILE, 'utf8')
  const srcRe = /src: '[^']*'/
  for (const linea of contenido.split('\n')) {
    if (!/^\s*\{ ruta: '/.test(linea)) continue
    const srcMatch = linea.match(srcRe)
    if (!srcMatch) continue
    const src = srcMatch[0].replace(/src: '/, '').replace(/'$/, '')
    // Solo conserva la entrada si el archivo aún existe en public/fotos/
    if (existsSync(join(ROOT, 'public', src.slice(1)))) lineas.push(linea.replace(/,\s*$/, ''))
  }
  return lineas
}

/* ------------------------------------------------------------------ */
async function main() {
  const args = process.argv.slice(2)
  const dry = args.includes('--dry')
  const soloArg = args.find((a) => a.startsWith('--solo='))
  const solo = soloArg ? soloArg.split('=', 2)[1].split(',').map((s) => s.trim()) : null

  const rutas = solo ? RUTAS.filter((r) => solo.includes(r.id)) : RUTAS
  if (rutas.length === 0) {
    console.error(`--solo no coincidió con ninguna ruta: ${solo.join(', ')}`)
    process.exit(1)
  }

  mkdirSync(FOTOS_DIR, { recursive: true })

  const entradas = [] // nuevas líneas generadas en esta corrida
  const existentes = leerEntradasExistentes() // entradas cuyo archivo sigue en disco

  for (const ruta of rutas) {
    console.log(`\n== ${ruta.id} · ${ruta.nombre} ==`)
    const candidatos = []

    for (const term of ruta.terms) {
      console.log(`  término: ${term}`)
      const commons = await buscarCommons(term).catch((err) => {
        console.warn(`  [commons] error: ${err.message}`)
        return []
      })
      const openverse = await buscarOpenverse(term).catch((err) => {
        console.warn(`  [openverse] error: ${err.message}`)
        return []
      })

      for (const c of [...commons, ...openverse]) {
        if (!licenciaPermitida(c.licencia)) continue
        // Descartar miniaturas de documentos (PDF, djvu, páginas escaneadas): no son fotos del lugar.
        const urlBaja = (c.url + ' ' + c.urlCompleta + ' ' + c.thumburl).toLowerCase()
        if (/pdf|djvu|\/page[/-]/.test(urlBaja)) continue
        c.puntos = puntuar(c, ruta.terms)
        c.termino = term
        candidatos.push(c)
      }

      candidatos.sort((a, b) => b.puntos - a.puntos || b.titulo.length - a.titulo.length)
      const tieneRelevante = candidatos.some((c) => c.puntos > 0)
      if (tieneRelevante) break
    }

    const validos = candidatos.filter((c) => c.puntos > 0).length
    const elegidos = candidatos
      .filter((c) => (validos > 0 ? c.puntos > 0 : true))
      .slice(0, 2) // máximo 2 por ruta

    if (!elegidos.length) {
      console.log(`  → sin candidatos con licencia libre para ${ruta.id}`)
      continue
    }

    let n = 0
    for (const cand of elegidos) {
      n++
      const slug = ruta.slug
      if (dry) {
        console.log(
          `  [dry] ${cand.fuente} · ${licenciaLegible(cand.licencia)} · ${limpiarHtml(
            cand.titulo,
          ) || '(sin título)'}`,
        )
        console.log(`        URL: ${cand.url || cand.urlCompleta}`)
        console.log(
          `        Página: ${cand.pagina || '(sin página)'} | autor: ${limpiarHtml(cand.autor) || '—'}`,
        )
        continue
      }

      const destino = join(FOTOS_DIR, `${slug}-${n}`) // extensión se ajusta por magia de bytes
      if (existsSync(destino + '.jpg') || existsSync(destino + '.png')) {
        console.log(`  → ya existe ${slug}-${n}.* (se conserva)`)
      } else {
        const res = await descargarConFallback(cand)
        if (!res.ok) {
          console.log(`  ↳ no se pudo descargar ${cand.titulo}: ${res.motivo}`)
          continue
        }
        const final = destino + res.ext
        writeFileSync(final, res.buffer)
        console.log(
          `  ✓ ${slug}-${n}${res.ext} (${Math.round(res.buffer.length / 1024)} KB) ← ${cand.fuente}`,
        )
      }

      const extReal = existsSync(destino + '.jpg') ? '.jpg' : '.png'
      const src = `/fotos/${slug}-${n}${extReal}`
      entradas.push(
        `{ ruta: ${tsString(ruta.id)}, src: ${tsString(src)}, alt: ${tsString(
          limpiarHtml(cand.titulo) || `Vista de ${ruta.nombre}`,
        )}, autor: ${tsString(limpiarHtml(cand.autor) || 'Autor desconocido')}, licencia: ${tsString(
          licenciaLegible(cand.licencia),
        )}, licenciaUrl: ${tsString(cand.licenciaUrl || '')}, fuente: ${tsString(cand.fuente)}, pagina: ${tsString(
          cand.pagina || '',
        )} }`,
      )
    }
  }

  // Conservar las entradas previas cuyo archivo sigue en disco, y añadir las nuevas
  // sin duplicar src.
  const srcsUsados = new Set(existentes.map((l) => l.match(/src: '[^']*'/)?.[0]))
  const todas = [...existentes]
  for (const e of entradas) {
    const srcMatch = e.match(/src: '[^']*'/)
    if (!srcMatch || srcsUsados.has(srcMatch[0])) continue
    srcsUsados.add(srcMatch[0])
    todas.push(e)
  }

  // Ordenar por orden de ruta en RUTAS
  todas.sort((a, b) => {
    const ma = a.match(/ruta: '([^']+)'/)
    const mb = b.match(/ruta: '([^']+)'/)
    const ia = RUTAS.findIndex((r) => r.id === (ma?.[1] ?? ''))
    const ib = RUTAS.findIndex((r) => r.id === (mb?.[1] ?? ''))
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib)
  })

  if (!dry) escribirFotosReales(todas)
  console.log(`\n${dry ? '[dry] ' : ''}entradas escritas: ${todas.length}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
