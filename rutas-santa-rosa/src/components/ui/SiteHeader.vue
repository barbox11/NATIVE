<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Map as MapIcon, Menu, X } from '@lucide/vue'
import BrandLockup from '@/components/ui/BrandLockup.vue'
import { useCuadernoStore } from '@/stores/cuaderno'

const props = withDefaults(defineProps<{ overlay?: boolean }>(), { overlay: false })

const route = useRoute()
const cuaderno = useCuadernoStore()
const solid = ref(false)
const menuOpen = ref(false)
let onScroll: (() => void) | null = null

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') menuOpen.value = false
}

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false
  },
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  if (!props.overlay) return
  onScroll = () => {
    solid.value = window.scrollY > 72
  }
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (onScroll) window.removeEventListener('scroll', onScroll)
  onScroll = null
})
</script>

<template>
  <header
    class="site-head"
    :class="{ 'site-head--overlay': overlay, 'is-solid': overlay && solid }"
  >
    <div class="site-head__inner">
      <BrandLockup />

      <nav class="site-head__nav" aria-label="Navegación principal">
        <RouterLink to="/" class="nav__link" exact-active-class="is-active">Rutas</RouterLink>
        <RouterLink to="/mapa" class="nav__link" active-class="is-active">Mapa general</RouterLink>
        <RouterLink to="/cuaderno" class="nav__link nav__link--saved" active-class="is-active">
          Cuaderno
          <span v-if="cuaderno.total" class="nav__count">{{ cuaderno.total }}</span>
        </RouterLink>
        <span class="nav__coords" aria-hidden="true">4°52′N · 75°37′O</span>
      </nav>

      <RouterLink to="/mapa" class="site-head__cta">
        <MapIcon aria-hidden="true" />
        <span>Abrir mapa</span>
      </RouterLink>

      <button
        type="button"
        class="site-head__menu"
        aria-controls="menu-movil"
        :aria-expanded="menuOpen"
        :aria-label="menuOpen ? 'Cerrar menú' : 'Abrir menú'"
        @click="menuOpen = !menuOpen"
      >
        <Menu v-if="!menuOpen" aria-hidden="true" />
        <X v-else aria-hidden="true" />
      </button>

      <Transition name="menu">
        <nav v-if="menuOpen" id="menu-movil" class="menu-mobile" aria-label="Navegación principal">
          <RouterLink to="/" exact-active-class="is-active">Rutas</RouterLink>
          <RouterLink to="/mapa" active-class="is-active">Mapa general</RouterLink>
          <RouterLink to="/cuaderno" active-class="is-active">
            Cuaderno
            <span v-if="cuaderno.total" class="nav__count">{{ cuaderno.total }}</span>
          </RouterLink>
        </nav>
      </Transition>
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
  transition:
    background 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease;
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

.nav__link--saved {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.nav__count {
  display: inline-grid;
  place-items: center;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--color-moss-soft);
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 600;
  line-height: 1;
  color: var(--color-moss-dark);
  font-variant-numeric: tabular-nums;
}

.site-head__menu {
  display: none;
  place-items: center;
  width: 37px;
  height: 37px;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink-soft);
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.site-head__menu svg {
  width: 17px;
  height: 17px;
}

.site-head__menu:hover {
  border-color: var(--color-ink);
  background: var(--color-ink);
  color: var(--color-paper);
}

.menu-mobile {
  position: absolute;
  top: calc(100% + 8px);
  left: 14px;
  right: 14px;
  display: none;
  flex-direction: column;
  padding: 8px;
  border: 1px solid var(--color-line);
  border-radius: 16px;
  background: var(--color-card);
  box-shadow: 0 26px 60px -28px rgba(20, 38, 28, 0.55);
}

.menu-mobile a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 12px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-ink-soft);
  text-decoration: none;
}

.menu-mobile a + a {
  border-top: 1px solid color-mix(in srgb, var(--color-line) 60%, transparent);
  border-radius: 0 0 10px 10px;
}

.menu-mobile a.is-active {
  background: var(--color-moss-soft);
  color: var(--color-moss-dark);
}

.menu-enter-active,
.menu-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.menu-enter-from,
.menu-leave-to {
  opacity: 0;
  transform: translateY(-6px);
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

/* --- Cabecera transparente sobre el hero --- */
.site-head--overlay {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  color: var(--color-paper);
  border-bottom-color: transparent;
  background: transparent;
  backdrop-filter: none;
}

.site-head--overlay .nav__link {
  color: var(--color-night-soft);
}

.site-head--overlay .nav__link:hover {
  background: rgba(244, 241, 232, 0.1);
  color: var(--color-paper);
}

.site-head--overlay .nav__link.is-active {
  background: rgba(244, 241, 232, 0.12);
  color: var(--color-paper);
}

.site-head--overlay .nav__coords {
  border-left-color: rgba(244, 241, 232, 0.2);
  color: var(--color-night-mute);
}

.site-head--overlay .site-head__cta {
  border-color: rgba(244, 241, 232, 0.3);
  color: var(--color-paper);
}

.site-head--overlay .site-head__menu {
  border-color: rgba(244, 241, 232, 0.3);
  color: var(--color-paper);
}

.site-head--overlay .site-head__menu:hover {
  border-color: var(--color-paper);
  background: var(--color-paper);
  color: var(--color-ink);
}

.site-head--overlay .nav__count {
  background: rgba(244, 241, 232, 0.16);
  color: var(--color-paper);
}

.site-head--overlay .site-head__cta:hover {
  border-color: var(--color-paper);
  background: var(--color-paper);
  color: var(--color-ink);
}

.site-head--overlay :deep(.brand__text small) {
  color: var(--color-night-mute);
}

.site-head--overlay :deep(.brand__mark) {
  background: rgba(244, 241, 232, 0.12);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(244, 241, 232, 0.18);
}

.site-head--overlay.is-solid {
  border-bottom-color: var(--color-line);
  background: color-mix(in srgb, var(--color-paper) 92%, transparent);
  backdrop-filter: blur(14px) saturate(1.1);
  color: var(--color-ink);
}

.site-head--overlay.is-solid .nav__link {
  color: var(--color-ink-soft);
}

.site-head--overlay.is-solid .nav__link:hover {
  background: var(--color-paper-2);
  color: var(--color-ink);
}

.site-head--overlay.is-solid .nav__link.is-active {
  background: var(--color-moss-soft);
  color: var(--color-moss-dark);
}

.site-head--overlay.is-solid .nav__coords {
  border-left-color: var(--color-line);
  color: var(--color-ink-mute);
}

.site-head--overlay.is-solid .site-head__cta {
  border-color: var(--color-line-strong);
  color: var(--color-ink-soft);
}

.site-head--overlay.is-solid .site-head__menu {
  border-color: var(--color-line-strong);
  color: var(--color-ink-soft);
}

.site-head--overlay.is-solid .site-head__menu:hover {
  border-color: var(--color-ink);
  background: var(--color-ink);
  color: var(--color-paper);
}

.site-head--overlay.is-solid .nav__count {
  background: var(--color-moss-soft);
  color: var(--color-moss-dark);
}

.site-head--overlay.is-solid .site-head__cta:hover {
  border-color: var(--color-ink);
  background: var(--color-ink);
  color: var(--color-paper);
}

.site-head--overlay.is-solid :deep(.brand__text small) {
  color: var(--color-ink-mute);
}

.site-head--overlay.is-solid :deep(.brand__mark) {
  background: linear-gradient(150deg, #24402e 0%, #14261c 100%);
  border: 0;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    0 8px 18px -10px rgba(20, 38, 28, 0.9);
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

  .site-head__menu {
    display: grid;
  }

  .menu-mobile {
    display: flex;
  }

  .site-head__cta {
    margin-left: auto;
  }

  .nav__count {
    background: var(--color-moss-soft);
  }
}

@media (min-width: 640px) {
  .site-head__menu,
  .menu-mobile {
    display: none;
  }
}
</style>
