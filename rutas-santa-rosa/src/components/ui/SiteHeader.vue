<script setup lang="ts">
import { Map as MapIcon } from '@lucide/vue'
import BrandLockup from '@/components/ui/BrandLockup.vue'
</script>

<template>
  <header class="site-head">
    <div class="site-head__inner">
      <BrandLockup />

      <nav class="site-head__nav" aria-label="Navegación principal">
        <RouterLink to="/" class="nav__link" exact-active-class="is-active">Rutas</RouterLink>
        <RouterLink to="/mapa" class="nav__link">Mapa general</RouterLink>
        <span class="nav__coords" aria-hidden="true">4°52′N · 75°37′O</span>
      </nav>

      <RouterLink to="/mapa" class="site-head__cta">
        <MapIcon aria-hidden="true" />
        <span>Abrir mapa</span>
      </RouterLink>
    </div>
  </header>
</template>

<style scoped>
.site-head {
  position: sticky;
  top: 0;
  z-index: 50;
  border-bottom: 1px solid color-mix(in srgb, var(--color-line) 72%, transparent);
  background: color-mix(in srgb, var(--color-paper) 88%, transparent);
  backdrop-filter: blur(14px) saturate(1.1);
}

.site-head__inner {
  display: flex;
  align-items: center;
  gap: 24px;
  width: min(1320px, 100% - 48px);
  height: 70px;
  margin: 0 auto;
}

.site-head__nav {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.nav__link {
  position: relative;
  padding: 7px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--color-ink-soft);
  text-decoration: none;
  transition:
    background 0.16s ease,
    color 0.16s ease;
}

.nav__link:hover {
  background: var(--color-paper-2);
  color: var(--color-ink);
}

.nav__link.is-active {
  color: var(--color-moss-dark);
  background: var(--color-moss-soft);
}

.nav__coords {
  margin-left: 10px;
  padding-left: 16px;
  border-left: 1px solid var(--color-line);
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--color-ink-mute);
}

.site-head__cta {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 37px;
  padding: 0 15px;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--color-ink-soft);
  text-decoration: none;
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.site-head__cta svg {
  width: 15px;
  height: 15px;
}

.site-head__cta:hover {
  border-color: var(--color-ink);
  background: var(--color-ink);
  color: var(--color-paper);
}

@media (max-width: 899px) {
  .site-head__inner {
    width: calc(100% - 28px);
    gap: 14px;
    height: 62px;
  }

  .site-head__nav {
    gap: 0;
  }

  .nav__link {
    padding: 6px 9px;
    font-size: 12px;
  }

  .nav__coords {
    display: none;
  }

  .site-head__cta {
    width: 37px;
    padding: 0;
    justify-content: center;
  }

  .site-head__cta span {
    display: none;
  }
}

@media (max-width: 639px) {
  .site-head__nav {
    display: none;
  }

  .site-head__cta {
    margin-left: auto;
  }
}
</style>
