import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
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
