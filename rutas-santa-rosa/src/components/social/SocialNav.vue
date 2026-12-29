<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Compass, Plus, Trophy, Users } from '@lucide/vue'
import { useSocialStore } from '@/stores/social'

const social = useSocialStore()
const route = useRoute()
const profileRoute = computed(() => `/perfil/${social.me.handle}`)

function isCurrent(section: string) {
  if (section === '/') return route.path === '/' || route.path.startsWith('/rutas/')
  return route.path === section || route.path.startsWith(`${section}/`)
}
</script>

<template>
  <nav class="snav" aria-label="Navegación rápida">
    <RouterLink
      to="/comunidad"
      class="snav__item"
      active-class="is-active"
      :aria-current="isCurrent('/comunidad') ? 'page' : undefined"
    >
      <Users aria-hidden="true" />
      <span>Comunidad</span>
    </RouterLink>

    <RouterLink
      to="/"
      class="snav__item"
      :class="{ 'is-active': isCurrent('/') }"
      :aria-current="isCurrent('/') ? 'page' : undefined"
    >
      <Compass aria-hidden="true" />
      <span>Rutas</span>
    </RouterLink>

    <RouterLink to="/publicar" class="snav__publish" aria-label="Publicar una entrada">
      <span class="snav__publish-dot">
        <Plus aria-hidden="true" />
      </span>
      <span class="snav__publish-label">Publicar</span>
    </RouterLink>

    <RouterLink
      to="/liga"
      class="snav__item"
      active-class="is-active"
      :aria-current="isCurrent('/liga') ? 'page' : undefined"
    >
      <Trophy aria-hidden="true" />
      <span>Liga</span>
    </RouterLink>

    <RouterLink
      :to="profileRoute"
      class="snav__item"
      active-class="is-active"
      :aria-current="isCurrent('/perfil') ? 'page' : undefined"
    >
      <span class="snav__avatar" aria-hidden="true">
        {{ social.me.name.slice(0, 1) }}
      </span>
      <span>Perfil</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.snav {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  /* Por debajo de la cabecera (50) para que su menú y notificaciones puedan
     desplegarse por encima; por encima de la hoja del mapa (30). */
  z-index: 46;
  display: none;
  grid-template-columns: repeat(5, 1fr);
  align-items: end;
  padding: 6px max(10px, env(safe-area-inset-left)) calc(6px + env(safe-area-inset-bottom));
  border-top: 1px solid color-mix(in srgb, var(--color-line) 80%, transparent);
  background: color-mix(in srgb, var(--color-card) 94%, transparent);
  backdrop-filter: blur(14px) saturate(1.1);
  box-shadow: 0 -14px 34px -26px rgba(35, 35, 35, 0.6);
}

.snav__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 6px 2px 5px;
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--color-ink-mute);
  text-decoration: none;
}

.snav__item svg {
  width: 20px;
  height: 20px;
  stroke-width: 1.7;
}

.snav__item.is-active {
  color: var(--color-moss-dark);
}

.snav__item.is-active svg {
  stroke-width: 2.1;
}

.snav__publish {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  color: var(--color-moss-dark);
  text-decoration: none;
}

.snav__publish-dot {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  margin-top: -20px;
  border: 3px solid var(--color-card);
  border-radius: 999px;
  background: var(--color-moss);
  color: var(--color-on-moss);
  box-shadow: 0 10px 20px -10px rgba(35, 35, 35, 0.8);
  transition:
    transform 0.18s ease,
    background 0.18s ease;
}

.snav__publish-dot svg {
  width: 21px;
  height: 21px;
}

.snav__publish-label {
  font-size: var(--fs-11);
  font-weight: 600;
}

.snav__publish:hover .snav__publish-dot {
  background: var(--color-moss-hover);
  transform: translateY(-2px);
}

.snav__avatar {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  background: var(--color-ink-soft);
  font-family: var(--font-display);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-paper);
}

.snav__item.is-active .snav__avatar {
  background: var(--color-moss-dark);
}

@media (max-width: 899px) {
  .snav {
    display: grid;
  }
}
</style>
