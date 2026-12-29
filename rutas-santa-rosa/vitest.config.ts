import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    restoreMocks: true,
    /* Aislado por archivo: `social` importa `sesion`, y con el registro
       compartido el mock de `@/lib/supabase` de un archivo no se aplicaba
       al módulo ya cargado por otro (la suite pasaba aislada y fallaba
       entera). Cada archivo necesita su propio grafo de módulos. */
    isolate: true,
  },
})
