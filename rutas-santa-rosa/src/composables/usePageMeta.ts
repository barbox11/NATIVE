import { watchEffect } from 'vue'
import { useRoute } from 'vue-router'

export interface PageMeta {
  /** Título de la página sin la marca; la marca se añade automáticamente. */
  title: string
  description: string
  /** `article` para fichas de ruta, `website` para el resto. */
  type?: 'website' | 'article'
  /** Imagen social absoluta o relativa a la raíz del sitio. */
  image?: string
  /** Evita que buscadores indexen la página (por ejemplo, un 404). */
  noindex?: boolean
}

const SITE_NAME = 'NATIVE'
const DEFAULT_IMAGE = '/og-image.png'
const siteUrl = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/+$/, '') ?? ''

function absolute(path: string): string {
  if (/^https?:\/\//.test(path)) return path
  if (!siteUrl) return path
  return `${siteUrl}${path.startsWith('/') ? path : `/${path}`}`
}

function upsertMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function upsertLink(rel: string, href: string) {
  let element = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', rel)
    document.head.appendChild(element)
  }
  element.setAttribute('href', href)
}

/**
 * Mantiene el título, la descripción, la canónica y las tarjetas sociales en
 * sincronía con la vista actual. Se recalcula si el contenido llega de forma
 * asíncrona (por ejemplo, la ficha de una ruta).
 */
export function usePageMeta(read: () => PageMeta) {
  const route = useRoute()

  watchEffect(() => {
    const meta = read()
    const fullTitle = `${meta.title} · ${SITE_NAME}`
    const image = absolute(meta.image ?? DEFAULT_IMAGE)
    const url = siteUrl ? `${siteUrl}${route.path}` : route.path

    document.title = fullTitle

    upsertMeta('name', 'description', meta.description)
    upsertLink('canonical', url)

    upsertMeta('property', 'og:site_name', SITE_NAME)
    upsertMeta('property', 'og:type', meta.type ?? 'website')
    upsertMeta('property', 'og:title', fullTitle)
    upsertMeta('property', 'og:description', meta.description)
    upsertMeta('property', 'og:url', url)
    upsertMeta('property', 'og:image', image)
    upsertMeta('property', 'og:locale', 'es_CO')

    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertMeta('name', 'twitter:title', fullTitle)
    upsertMeta('name', 'twitter:description', meta.description)
    upsertMeta('name', 'twitter:image', image)

    upsertMeta('name', 'robots', meta.noindex ? 'noindex, nofollow' : 'index, follow')
  })
}
