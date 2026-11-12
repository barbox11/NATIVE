<script setup lang="ts">
import { ArrowLeft, ArrowUpRight } from '@lucide/vue'
import SiteFooter from '@/components/ui/SiteFooter.vue'
import SiteHeader from '@/components/ui/SiteHeader.vue'
import { usePageMeta } from '@/composables/usePageMeta'

usePageMeta(() => ({
  title: 'Página no encontrada',
  description: 'La trocha que buscas no existe o cambió de nombre. Vuelve al índice de rutas o abre el mapa general de NATIVE.',
  noindex: true,
}))
</script>

<template>
  <div class="site">
    <SiteHeader />

    <main id="contenido" tabindex="-1" class="wrap page">
      <svg class="page__topo" viewBox="0 0 720 420" fill="none" aria-hidden="true">
        <g stroke="currentColor" stroke-width="1" stroke-linecap="round">
          <path d="M-30 70c96-30 136 26 232 12s130-52 240-34 150 44 320 18" opacity="0.4" />
          <path d="M-30 112c94-26 134 24 230 10s132-46 242-28 148 38 320 14" opacity="0.32" />
          <path d="M-30 154c92-22 132 22 228 8s134-40 244-22 146 32 320 10" opacity="0.25" />
          <path d="M-30 196c90-18 130 18 226 4s136-34 246-16 144 26 320 6" opacity="0.18" />
          <path d="M-30 238c88-14 128 14 224 0s138-28 248-10 142 20 320 2" opacity="0.12" />
        </g>
      </svg>

      <div class="page__inner">
        <p class="page__kicker">Error 404 · Fuera de traza</p>
        <p class="page__code" aria-hidden="true">404</p>
        <h1>Esta trocha <em>no existe.</em></h1>
        <p class="page__lede">
          La página que buscas cambió de nombre o nunca estuvo en el mapa. Vuelve al índice para
          elegir un recorrido o abre el mapa general y ubícate de nuevo.
        </p>

        <div class="page__actions">
          <RouterLink to="/" class="btn btn--primary">
            <ArrowLeft aria-hidden="true" />
            Volver a las rutas
          </RouterLink>
          <RouterLink to="/mapa" class="btn btn--ghost">
            Abrir el mapa
            <ArrowUpRight aria-hidden="true" />
          </RouterLink>
        </div>
      </div>
    </main>

    <SiteFooter />
  </div>
</template>

<style scoped>
.site {
  position: relative;
  z-index: 1;
  min-height: 100%;
  background: var(--color-paper);
}

.wrap {
  position: relative;
  width: min(1120px, 100% - 48px);
  margin: 0 auto;
}

.page {
  display: grid;
  align-items: center;
  min-height: min(72vh, 720px);
  padding: clamp(44px, 7vw, 96px) 0 clamp(56px, 8vw, 110px);
  overflow: hidden;
}

.page:focus {
  outline: none;
}

.page:focus-visible {
  outline: 2px solid var(--color-moss);
  outline-offset: -2px;
}

.page__topo {
  position: absolute;
  top: 8%;
  right: -8%;
  width: min(760px, 90%);
  color: var(--color-moss);
  opacity: 0.16;
  pointer-events: none;
}

.page__inner {
  position: relative;
  max-width: 640px;
}

.page__kicker {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--color-clay-ink);
}

.page__kicker::before {
  content: '';
  width: 28px;
  height: 1px;
  background: currentColor;
}

.page__code {
  margin-top: clamp(10px, 2vw, 22px);
  font-family: var(--font-mono);
  font-size: clamp(72px, 15vw, 168px);
  font-weight: 500;
  line-height: 0.8;
  letter-spacing: -0.06em;
  color: color-mix(in srgb, var(--color-line-strong) 62%, transparent);
  font-variant-numeric: tabular-nums;
  user-select: none;
}

.page h1 {
  margin-top: clamp(14px, 2vw, 22px);
  font-size: clamp(40px, 6.4vw, 78px);
  line-height: 0.94;
  letter-spacing: -0.045em;
  text-wrap: balance;
}

.page h1 em {
  font-style: italic;
  color: var(--color-moss-ink);
}

.page__lede {
  max-width: 48ch;
  margin-top: 16px;
  font-size: 14px;
  line-height: 1.65;
  color: var(--color-ink-soft);
}

.page__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: clamp(24px, 3vw, 34px);
}

.page__actions .btn {
  height: 44px;
}

@media (max-width: 620px) {
  .wrap {
    width: calc(100% - 32px);
  }

  .page__topo {
    top: 2%;
    right: -30%;
    width: 140%;
  }
}
</style>
