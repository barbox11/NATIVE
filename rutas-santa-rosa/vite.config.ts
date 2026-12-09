import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin, type ResolvedConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Genera `robots.txt` y, cuando `VITE_SITE_URL` está definido, un `sitemap.xml`
 * con la portada, el mapa, el cuaderno y cada ficha de ruta. Sin dominio de
 * producción no se inventan URLs absolutas: solo se avisa por consola.
 */
function nativeSeo(): Plugin {
  let site: string | null = null

  return {
    name: 'native-seo',
    apply: 'build',
    configResolved(config: ResolvedConfig) {
      const value = config.env.VITE_SITE_URL
      site = typeof value === 'string' && value.trim() ? value.trim().replace(/\/+$/, '') : null
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n${site ? `\nSitemap: ${site}/sitemap.xml\n` : ''}`,
      })

      if (!site) {
        this.warn(
          'VITE_SITE_URL no está definido: se omite sitemap.xml. Define el dominio de producción para generarlo.',
        )
        return
      }

      const source = readFileSync(new URL('./src/data/routes.ts', import.meta.url), 'utf8')
      const slugs = [...source.matchAll(/slug:\s*'([^']+)'/g)].map((match) => match[1])
      const today = new Date().toISOString().slice(0, 10)
      const pages = [
        { path: '/', priority: '1.0', changefreq: 'weekly' },
        { path: '/comunidad', priority: '0.9', changefreq: 'daily' },
        { path: '/liga', priority: '0.7', changefreq: 'daily' },
        { path: '/rangos', priority: '0.6', changefreq: 'monthly' },
        { path: '/publicar', priority: '0.4', changefreq: 'monthly' },
        { path: '/mapa', priority: '0.8', changefreq: 'weekly' },
        { path: '/cuaderno', priority: '0.5', changefreq: 'monthly' },
        ...slugs.map((slug) => ({
          path: `/rutas/${slug}`,
          priority: '0.7',
          changefreq: 'monthly',
        })),
      ]

      const urls = pages
        .map(
          (page) => `  <url>
    <loc>${site}${page.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`,
        )
        .join('\n')

      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    nativeSeo(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'favicon.ico', 'icon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'NATIVE · Rutas y comunidad de Santa Rosa de Cabal',
        short_name: 'NATIVE',
        description:
          'Guía de senderos, ríos, ciclorrutas y acampadas de Santa Rosa de Cabal, ahora con una comunidad de aventura: publica tus salidas, gana huellas y sube de rango.',
        lang: 'es',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#fffefe',
        theme_color: '#fffefe',
        categories: ['travel', 'navigation', 'social', 'lifestyle'],
        shortcuts: [
          {
            name: 'Comunidad',
            short_name: 'Comunidad',
            description: 'El feed de salidas y hallazgos',
            url: '/comunidad',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Publicar entrada',
            short_name: 'Publicar',
            description: 'Registra una salida o un hallazgo',
            url: '/publicar',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Liga semanal',
            short_name: 'Liga',
            description: 'Tabla y retos de la semana',
            url: '/liga',
            icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        icons: [
          { src: '/pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        /* El motor del mapa, su worker y la imagen social se cargan bajo
           demanda; no inflan el precache de la portada. */
        globIgnores: [
          'assets/maplibre*',
          'maplibre-gl-worker*',
          '**/maplibre-gl-worker*',
          'og-image',
          'og-image*',
          '**/og-image*',
        ],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'native-fonts-css',
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'native-fonts',
              expiration: { maxEntries: 24, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/[abc]\.tile\.opentopomap\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'native-tiles',
              expiration: { maxEntries: 480, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    /* El motor del mapa supera los 500 kB, pero ya no se carga en la portada:
       vive en un chunk bajo demanda. */
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      output: {
        /**
         * MapLibre pesa más de 1 MB y solo lo usan el mapa y las fichas de
         * ruta. Sin separarlo, Rollup lo agrupa con StarRating (compartido por
         * la portada) y la portada acaba descargando el motor del mapa.
         */
        manualChunks(id: string) {
          if (id.includes('node_modules/maplibre-gl')) return 'maplibre'
        },
      },
    },
  },
  // MapLibre v6 carga su worker desde `import.meta.url`; si Vite lo preempaqueta,
  // la ruta del worker se rompe. Excluirlo mantiene el worker junto al paquete.
  optimizeDeps: {
    exclude: ['maplibre-gl'],
  },
  // MapLibre crea el worker como módulo (`new Worker(url, { type: 'module' })`).
  worker: {
    format: 'es',
  },
})
