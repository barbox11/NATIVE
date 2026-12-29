<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  Bell,
  Check,
  CircleUserRound,
  KeyRound,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  User,
  X,
} from '@lucide/vue'
import BrandLockup from '@/components/ui/BrandLockup.vue'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'
import { useCuadernoStore } from '@/stores/cuaderno'
import { useSesionStore } from '@/stores/sesion'
import { useSocialStore } from '@/stores/social'
import { timeAgo } from '@/utils/time'

const props = withDefaults(defineProps<{ overlay?: boolean }>(), { overlay: false })

const route = useRoute()
const cuaderno = useCuadernoStore()
const social = useSocialStore()
const sesion = useSesionStore()
const solid = ref(false)
const menuOpen = ref(false)
const notifOpen = ref(false)
const notifEl = ref<HTMLElement | null>(null)
const cuentaOpen = ref(false)
const cuentaEl = ref<HTMLElement | null>(null)
const profileRoute = computed(() => `/perfil/${social.me.handle}`)
const notifications = computed(() => social.state.notifications.slice(0, 7))

/* Al abrir el panel se refresca desde el adaptador (remoto con
   sesión → fallback local, dentro del store). */
watch(notifOpen, (abierto) => {
  if (abierto) void social.cargarNotificacionesRemotas()
})

/** Inicial del avatar de la cuenta (apodo real si hay sesión). */
const inicialCuenta = computed(() => {
  const nombre = sesion.perfil?.nombre || sesion.correoUsuario || '?'
  return nombre.trim().charAt(0).toUpperCase()
})

/** Foto real de la cuenta (Supabase Storage); vacío si no hay. */
const fotoCuenta = computed(() => sesion.perfil?.avatar_url ?? '')
const fotoFalla = ref(false)
watch(fotoCuenta, () => {
  fotoFalla.value = false
})

/** Perfil propio: el real si hay sesión, el demo si no. */
const perfilPropioRoute = computed(() =>
  sesion.dentro && sesion.perfil?.apodo ? `/perfil/${sesion.perfil.apodo}` : profileRoute.value,
)

function cerrarSesion() {
  cuentaOpen.value = false
  void sesion.salir()
}

function cerrarSesionMovil() {
  menuOpen.value = false
  void sesion.salir()
}

/**
 * Marca la sección activa también para lectores de pantalla. `active-class`
 * solo cambia el color; `aria-current` es lo que anuncia dónde está uno.
 */
function isCurrent(section: string) {
  if (section === '/') return route.path === '/' || route.path.startsWith('/rutas/')
  return route.path === section || route.path.startsWith(`${section}/`)
}
let onScroll: (() => void) | null = null

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  menuOpen.value = false
  notifOpen.value = false
  cuentaOpen.value = false
}

function onDocumentClick(event: MouseEvent) {
  const target = event.target as Node | null
  if (notifOpen.value && target && notifEl.value && !notifEl.value.contains(target)) {
    notifOpen.value = false
  }
  if (cuentaOpen.value && target && cuentaEl.value && !cuentaEl.value.contains(target)) {
    cuentaOpen.value = false
  }
}

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false
    notifOpen.value = false
    cuentaOpen.value = false
  },
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  document.addEventListener('click', onDocumentClick)
  if (!props.overlay) return
  onScroll = () => {
    solid.value = window.scrollY > 72
  }
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.removeEventListener('click', onDocumentClick)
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
        <RouterLink
          to="/comunidad"
          class="nav__link"
          active-class="is-active"
          :aria-current="isCurrent('/comunidad') ? 'page' : undefined"
        >
          Comunidad
        </RouterLink>
        <RouterLink
          to="/explorar"
          class="nav__link"
          active-class="is-active"
          :aria-current="isCurrent('/explorar') ? 'page' : undefined"
        >
          Explorar
        </RouterLink>
        <RouterLink
          to="/"
          class="nav__link"
          :class="{ 'is-active': isCurrent('/') }"
          :aria-current="isCurrent('/') ? 'page' : undefined"
        >
          Rutas
        </RouterLink>
        <RouterLink
          to="/mapa"
          class="nav__link"
          active-class="is-active"
          :aria-current="isCurrent('/mapa') ? 'page' : undefined"
        >
          Mapa
        </RouterLink>
        <RouterLink
          to="/liga"
          class="nav__link"
          active-class="is-active"
          :aria-current="isCurrent('/liga') ? 'page' : undefined"
        >
          Liga
        </RouterLink>
        <RouterLink
          to="/cuaderno"
          class="nav__link nav__link--saved"
          active-class="is-active"
          :aria-current="isCurrent('/cuaderno') ? 'page' : undefined"
        >
          Cuaderno
          <span v-if="cuaderno.total" class="nav__count">{{ cuaderno.total }}</span>
        </RouterLink>
      </nav>

      <div class="site-head__actions">
        <RouterLink to="/publicar" class="site-head__publish">
          <Plus aria-hidden="true" />
          <span>Publicar</span>
        </RouterLink>

        <RouterLink
          to="/aval"
          class="site-head__icon site-head__aval"
          aria-label="Aval de guía para parques nacionales"
          title="Aval de guía"
        >
          <ShieldCheck aria-hidden="true" />
        </RouterLink>

        <div ref="notifEl" class="site-head__notif">
          <button
            type="button"
            class="site-head__icon"
            aria-controls="panel-notificaciones"
            :aria-expanded="notifOpen"
            :aria-label="`Notificaciones${social.unreadCount ? `, ${social.unreadCount} sin leer` : ''}`"
            @click="notifOpen = !notifOpen"
          >
            <Bell aria-hidden="true" />
            <span v-if="social.unreadCount" class="site-head__badge">
              {{ social.unreadCount > 9 ? '9+' : social.unreadCount }}
            </span>
          </button>

          <Transition name="menu">
            <div v-if="notifOpen" id="panel-notificaciones" class="notifs">
              <div class="notifs__head">
                <h2>Notificaciones</h2>
                <button
                  v-if="social.unreadCount"
                  type="button"
                  class="notifs__read"
                  @click="social.markAllNotificationsRead"
                >
                  <Check aria-hidden="true" />
                  Marcar leídas
                </button>
              </div>

              <ul class="notifs__list">
                <li v-for="item in notifications" :key="item.id">
                  <RouterLink
                    :to="item.href ?? '/comunidad'"
                    class="notifs__item"
                    :class="{ 'is-unread': !item.read }"
                    @click="social.markNotificationRead(item.id)"
                  >
                    <span class="notifs__dot" :class="`notifs__dot--${item.kind}`" aria-hidden="true" />
                    <span>
                      <span class="notifs__text">{{ item.text }}</span>
                      <small>{{ timeAgo(item.createdAt) }}</small>
                    </span>
                  </RouterLink>
                </li>
              </ul>

              <RouterLink to="/notificaciones" class="notifs__all">
                Ver todas las notificaciones
              </RouterLink>
            </div>
          </Transition>
        </div>

        <ThemeToggle :overlay="overlay && !solid" />

        <div ref="cuentaEl" class="site-head__cuenta">
          <button
            type="button"
            class="site-head__me"
            aria-controls="panel-cuenta"
            :aria-expanded="cuentaOpen"
            :aria-label="sesion.dentro ? `Cuenta de ${sesion.correoUsuario}` : 'Entrar a tu cuenta'"
            @click="cuentaOpen = !cuentaOpen"
          >
            <span
              v-if="sesion.dentro"
              class="site-head__me-ghost site-head__me-ghost--dentro"
              aria-hidden="true"
            >
              <img
                v-if="fotoCuenta && !fotoFalla"
                class="site-head__me-foto"
                :src="fotoCuenta"
                alt=""
                loading="lazy"
                decoding="async"
                @error="fotoFalla = true"
              />
              <template v-else>{{ inicialCuenta }}</template>
            </span>
            <span v-else class="site-head__me-ghost" aria-hidden="true">
              <CircleUserRound />
            </span>
          </button>

          <Transition name="menu">
            <div v-if="cuentaOpen" id="panel-cuenta" class="cuenta">
              <template v-if="sesion.dentro">
                <div class="cuenta__head">
                  <p class="cuenta__correo">{{ sesion.correoUsuario }}</p>
                  <p v-if="sesion.perfil" class="cuenta__apodo">@{{ sesion.perfil.apodo }}</p>
                </div>
                <RouterLink :to="perfilPropioRoute" class="cuenta__link">
                  <User aria-hidden="true" />
                  Mi perfil
                </RouterLink>
                <RouterLink to="/acceso" class="cuenta__link">
                  <ShieldCheck aria-hidden="true" />
                  Mi cuenta
                </RouterLink>
                <button type="button" class="cuenta__link cuenta__link--salir" @click="cerrarSesion">
                  <LogOut aria-hidden="true" />
                  Cerrar sesión
                </button>
              </template>

              <template v-else>
                <div class="cuenta__head">
                  <p class="cuenta__correo">Tu cuenta NATIVE</p>
                  <p class="cuenta__apodo">Entra con tu correo y contraseña.</p>
                </div>
                <RouterLink to="/acceso" class="cuenta__link cuenta__link--entrar">
                  <KeyRound aria-hidden="true" />
                  Entrar o crear cuenta
                </RouterLink>
              </template>
            </div>
          </Transition>
        </div>
      </div>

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
          <RouterLink to="/comunidad" active-class="is-active">Comunidad</RouterLink>
          <RouterLink to="/explorar" active-class="is-active">Explorar</RouterLink>
          <RouterLink to="/" exact-active-class="is-active">Rutas</RouterLink>
          <RouterLink to="/mapa" active-class="is-active">Mapa general</RouterLink>
          <RouterLink to="/liga" active-class="is-active">Liga del mes</RouterLink>
          <RouterLink to="/rangos" active-class="is-active">Rangos y recompensas</RouterLink>
          <RouterLink to="/aval" active-class="is-active">Aval de guía</RouterLink>
          <RouterLink to="/cuaderno" active-class="is-active">
            Cuaderno
            <span v-if="cuaderno.total" class="nav__count">{{ cuaderno.total }}</span>
          </RouterLink>
          <RouterLink to="/publicar" active-class="is-active">Publicar entrada</RouterLink>
          <RouterLink :to="profileRoute" active-class="is-active">Mi perfil</RouterLink>
          <RouterLink v-if="!sesion.dentro" to="/acceso" active-class="is-active">
            Entrar o crear cuenta
          </RouterLink>
          <button
            v-else
            type="button"
            class="menu-mobile__salir"
            @click="cerrarSesionMovil"
          >
            Cerrar sesión
          </button>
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
  gap: 18px;
  width: min(1320px, 100% - 48px);
  height: 70px;
  margin: 0 auto;
}

.site-head__nav {
  display: flex;
  align-items: center;
  gap: 1px;
  margin-left: auto;
}

.nav__link {
  position: relative;
  padding: 7px 10px;
  border-radius: 999px;
  font-size: var(--fs-13);
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--color-ink-soft);
  text-decoration: none;
  white-space: nowrap;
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

.nav__link--saved {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.nav__count {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--color-moss-soft);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  line-height: 1;
  color: var(--color-moss-dark);
  font-variant-numeric: tabular-nums;
}

.site-head__actions {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-left: 14px;
  border-left: 1px solid var(--color-line);
}

.site-head__publish {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 34px;
  padding: 0 13px;
  border-radius: 999px;
  background: var(--color-moss);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-on-moss);
  text-decoration: none;
  white-space: nowrap;
  transition:
    background 0.16s ease-out,
    transform 0.16s ease-out;
}

.site-head__publish svg {
  width: 14px;
  height: 14px;
}

@media (hover: hover) and (pointer: fine) {
  .site-head__publish:hover {
    background: var(--color-moss-hover);
    transform: translateY(-1px);
  }
}

.site-head__notif {
  position: relative;
}

.site-head__icon {
  position: relative;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink-soft);
  transition:
    background 0.16s ease-out,
    border-color 0.16s ease-out,
    color 0.16s ease-out,
    transform 0.16s ease-out;
}

.site-head__icon:hover {
  border-color: var(--color-line-strong);
  background: var(--color-paper-2);
  color: var(--color-ink);
}

.site-head__icon svg {
  width: 16px;
  height: 16px;
}

.site-head__aval {
  text-decoration: none;
}

.site-head__badge {
  position: absolute;
  top: 1px;
  right: 1px;
  display: grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  padding: 0 3px;
  border: 2px solid var(--color-paper);
  border-radius: 999px;
  background: var(--color-clay);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  line-height: 1;
  color: #fff;
}

.site-head__cuenta {
  position: relative;
}

.site-head__me {
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  text-decoration: none;
  cursor: pointer;
  transition: transform 0.16s ease-out;
}

.site-head__me:hover {
  transform: translateY(-1px);
}

.site-head__me-ghost {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  background: var(--color-paper-2);
  color: var(--color-ink-soft);
}

.site-head__me-ghost svg {
  width: 15px;
  height: 15px;
}

.site-head__me-ghost--dentro {
  border-color: transparent;
  background: var(--color-moss);
  font-family: var(--font-mono);
  font-size: var(--fs-13);
  font-weight: 700;
  color: var(--color-on-moss);
  overflow: hidden;
}

.site-head__me-foto {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cuenta {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 60;
  transform-origin: top right;
  width: 268px;
  max-width: calc(100vw - 28px);
  overflow: hidden;
  padding: 6px;
  border: 1px solid var(--color-line);
  border-radius: 15px;
  background: var(--color-card);
  box-shadow: 0 30px 70px -34px rgba(35, 35, 35, 0.6);
}

.cuenta__head {
  padding: 9px 10px 10px;
  border-bottom: 1px solid var(--color-line);
  margin-bottom: 4px;
}

.cuenta__correo {
  margin: 0;
  font-size: var(--fs-13);
  font-weight: 600;
  line-height: 1.35;
  color: var(--color-ink);
  overflow-wrap: anywhere;
}

.cuenta__apodo {
  margin: 2px 0 0;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.03em;
  color: var(--color-ink-mute);
}

.cuenta__link {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 9px 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  font-family: var(--font-sans);
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--color-ink-soft);
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition:
    background 0.14s ease,
    color 0.14s ease;
}

.cuenta__link:hover {
  background: var(--color-paper);
  color: var(--color-ink);
}

.cuenta__link svg {
  width: 15px;
  height: 15px;
  flex: none;
  color: var(--color-ink-mute);
}

/* «Cerrar sesión» es destructivo: siempre en clay, no solo al pasar el ratón,
   para que no se confunda con las demás filas del panel. */
.cuenta__link--salir {
  color: var(--color-clay);
}

.cuenta__link--salir:hover {
  background: color-mix(in srgb, var(--color-clay) 10%, transparent);
  color: var(--color-clay);
}

.cuenta__link--salir svg {
  color: var(--color-clay);
}

.cuenta__link--salir:hover svg {
  color: var(--color-clay);
}

.cuenta__link--entrar {
  color: var(--color-moss-dark);
}

.cuenta__link--entrar:hover {
  background: var(--color-moss-soft);
  color: var(--color-moss-dark);
}

.cuenta__link--entrar svg {
  color: var(--color-moss-dark);
}

.notifs {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 60;
  transform-origin: top right;
  width: 340px;
  max-width: calc(100vw - 28px);
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 15px;
  background: var(--color-card);
  box-shadow: 0 30px 70px -34px rgba(35, 35, 35, 0.6);
}

.notifs__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px 9px;
  border-bottom: 1px solid var(--color-line);
}

.notifs__head h2 {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.notifs__read {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  border: 0;
  background: transparent;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.03em;
  color: var(--color-moss-dark);
}

.notifs__read svg {
  width: 11px;
  height: 11px;
}

.notifs__list {
  max-height: 320px;
  overflow-y: auto;
  margin: 0;
  padding: 4px;
  list-style: none;
}

.notifs__item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 9px;
  border-radius: 8px;
  text-decoration: none;
  transition: background 0.14s ease;
}

.notifs__item:hover {
  background: var(--color-paper);
}

.notifs__item.is-unread {
  background: color-mix(in srgb, var(--color-moss-soft) 42%, transparent);
}

.notifs__dot {
  width: 6px;
  height: 6px;
  flex: none;
  margin-top: 5px;
  border-radius: 999px;
  background: var(--color-line-strong);
}

.notifs__dot--useful {
  background: var(--color-reward-ink);
}

.notifs__dot--rank {
  background: var(--color-amber);
}

.notifs__dot--challenge {
  background: var(--color-river);
}

.notifs__dot--comment {
  background: var(--color-moss);
}

.notifs__dot--post {
  background: var(--color-ink-mute);
}

.notifs__dot--follow {
  background: var(--color-river);
}

.notifs__item > span:last-child {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.notifs__text {
  font-size: var(--fs-11);
  line-height: 1.45;
  color: var(--color-ink-soft);
}

.notifs__item small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.notifs__all {
  display: block;
  padding: 9px 14px;
  border-top: 1px solid var(--color-line);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
  text-decoration: none;
}

.notifs__all:hover {
  background: var(--color-paper);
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
    background 0.16s ease-out,
    border-color 0.16s ease-out,
    color 0.16s ease-out,
    transform 0.16s ease-out;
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

.site-head__publish:active,
.site-head__icon:active,
.site-head__me:active,
.site-head__menu:active {
  transform: scale(0.97);
}

.menu-mobile {
  position: absolute;
  top: calc(100% + 8px);
  left: 14px;
  right: 14px;
  display: none;
  flex-direction: column;
  max-height: calc(100dvh - 86px);
  overflow-y: auto;
  padding: 8px;
  border: 1px solid var(--color-line);
  border-radius: 16px;
  background: var(--color-card);
  box-shadow: 0 26px 60px -28px rgba(35, 35, 35, 0.55);
}

.menu-mobile a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 12px;
  border-radius: 10px;
  font-size: var(--fs-13);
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

.menu-mobile__salir {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 11px 12px;
  border: 0;
  border-top: 1px solid color-mix(in srgb, var(--color-line) 60%, transparent);
  border-radius: 0 0 10px 10px;
  background: transparent;
  font-family: var(--font-sans);
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--color-clay);
  text-align: left;
  cursor: pointer;
}

.menu-enter-active,
.menu-leave-active {
  transition:
    opacity 0.18s ease-out,
    transform 0.18s ease-out;
}

.menu-enter-from,
.menu-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* --- Cabecera transparente sobre el hero --- */
.site-head--overlay {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  color: var(--color-overlay-ink);
  border-bottom-color: transparent;
  background: transparent;
  backdrop-filter: none;
}

.site-head--overlay .nav__link {
  color: var(--color-overlay-soft);
}

.site-head--overlay .nav__link:hover {
  background: var(--color-overlay-wash);
  color: var(--color-overlay-ink);
}

.site-head--overlay .nav__link.is-active {
  background: var(--color-overlay-wash);
  color: var(--color-overlay-ink);
}

.site-head--overlay .site-head__actions {
  border-left-color: var(--color-overlay-line);
}

.site-head--overlay .site-head__publish {
  background: var(--color-moss);
  color: var(--color-on-moss);
}

.site-head--overlay .site-head__publish:hover {
  background: var(--color-moss-hover);
}

.site-head--overlay .site-head__icon {
  color: var(--color-overlay-ink);
}

.site-head--overlay .site-head__icon:hover {
  border-color: var(--color-overlay-line);
  background: var(--color-overlay-wash);
}

.site-head--overlay .site-head__badge {
  border-color: var(--color-paper);
}

.site-head--overlay .site-head__menu {
  border-color: var(--color-overlay-line);
  color: var(--color-overlay-ink);
}

.site-head--overlay .site-head__menu:hover {
  border-color: var(--color-inverse-surface);
  background: var(--color-inverse-surface);
  color: var(--color-inverse-ink);
}

.site-head--overlay .nav__count {
  background: var(--color-overlay-wash);
  color: var(--color-overlay-ink);
}

.site-head--overlay :deep(.brand__text small) {
  color: var(--color-overlay-soft);
}

.site-head--overlay :deep(.brand__mark) {
  background: rgba(35, 35, 35, 0.92);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    0 8px 18px -10px rgba(35, 35, 35, 0.8);
  border: 1px solid rgba(255, 254, 254, 0.18);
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

.site-head--overlay.is-solid .site-head__actions {
  border-left-color: var(--color-line);
}

.site-head--overlay.is-solid .site-head__publish {
  background: var(--color-moss);
  color: var(--color-on-moss);
}

.site-head--overlay.is-solid .site-head__publish:hover {
  background: var(--color-moss-hover);
}

.site-head--overlay.is-solid .site-head__icon {
  color: var(--color-ink-soft);
}

.site-head--overlay.is-solid .site-head__icon:hover {
  border-color: var(--color-line-strong);
  background: var(--color-paper-2);
}

.site-head--overlay.is-solid .site-head__badge {
  border-color: var(--color-paper);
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

.site-head--overlay.is-solid :deep(.brand__text small) {
  color: var(--color-ink-mute);
}

.site-head--overlay.is-solid :deep(.brand__mark) {
  background: linear-gradient(150deg, #2a2a2a 0%, #232323 100%);
  border: 0;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    0 8px 18px -10px rgba(35, 35, 35, 0.9);
}

@media (max-width: 1100px) {
  .site-head__inner {
    gap: 12px;
  }

  .nav__link {
    padding: 6px 8px;
    font-size: var(--fs-13);
  }

  .site-head__actions {
    padding-left: 10px;
  }

  .site-head__aval {
    display: none;
  }

  .site-head__publish span {
    display: none;
  }

  .site-head__inner :deep(.brand__text small) {
    display: none;
  }
}

@media (max-width: 899px) {
  .site-head__inner {
    width: calc(100% - 28px);
    gap: 10px;
    height: 62px;
  }

  .site-head__nav {
    gap: 0;
  }

  .nav__link {
    padding: 6px 7px;
    font-size: var(--fs-11);
  }

  .site-head__publish {
    width: 34px;
    padding: 0;
    justify-content: center;
  }

  .site-head__publish span {
    display: none;
  }

  .site-head__aval {
    display: none;
  }
}

@media (max-width: 899px) {
  .site-head__nav {
    display: none;
  }

  .site-head__actions {
    margin-left: auto;
    padding-left: 0;
    border-left: 0;
  }

  .site-head__menu {
    display: grid;
  }

  .menu-mobile {
    display: flex;
  }

  .nav__count {
    background: var(--color-moss-soft);
  }
}

@media (max-width: 639px) {
  .notifs {
    position: fixed;
    top: 66px;
    left: 14px;
    right: 14px;
    width: auto;
    max-width: none;
  }

  .cuenta {
    position: fixed;
    top: 66px;
    right: 14px;
    width: min(268px, calc(100vw - 28px));
  }
}

/* Muy estrecho (≤430 px): el logotipo no debe pisar los botones.
   Primero se ajustan huecos y tamaño; no se oculta ningún control. */
@media (max-width: 430px) {
  .site-head__inner {
    gap: 6px;
  }

  .site-head__actions {
    gap: 4px;
    padding-left: 8px;
  }

  .site-head__inner :deep(.brand) {
    gap: 6px;
  }

  .site-head__inner :deep(.brand__mark) {
    width: 32px;
    height: 32px;
  }

  .site-head__inner :deep(.brand__mark svg) {
    width: 25px;
    height: 25px;
  }

  .site-head__inner :deep(.brand__text strong) {
    font-size: var(--fs-13);
  }
}

/* Los teléfonos más estrechos (≤370 px): el «+» de cabecera se retira
   porque la misma acción vive en la barra inferior y en el menú. */
@media (max-width: 370px) {
  .site-head__publish {
    display: none;
  }
}

@media (min-width: 900px) {
  .site-head__menu,
  .menu-mobile {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .menu-enter-active,
  .menu-leave-active {
    transition: none;
  }

  .site-head__publish:active,
  .site-head__icon:active,
  .site-head__me:active,
  .site-head__menu:active {
    transform: none;
  }
}
</style>
