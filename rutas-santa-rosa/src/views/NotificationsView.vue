<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Bell, Check } from '@lucide/vue'
import SocialShell from '@/components/social/SocialShell.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { useSocialStore } from '@/stores/social'
import { timeAgo } from '@/utils/time'
import type { SocialNotification } from '@/types/social'

const social = useSocialStore()

/* Al abrir la página se refresca desde el adaptador (remoto con
   sesión → fallback local, dentro del store): alguien pudo
   comentar, marcar útil o seguirte con la pestaña abierta. */
onMounted(() => {
  void social.cargarNotificacionesRemotas()
})

usePageMeta(() => ({
  title: 'Notificaciones',
  description:
    'Lo que pasó en tu comunidad: reacciones, comentarios, nuevas personas que te siguen y cada rango que subiste.',
}))

type Filter = 'todas' | 'sin-leer'
const filter = ref<Filter>('todas')

const items = computed<SocialNotification[]>(() =>
  filter.value === 'sin-leer'
    ? social.state.notifications.filter((item) => !item.read)
    : social.state.notifications,
)

function markRead(item: SocialNotification) {
  social.markNotificationRead(item.id)
}
</script>

<template>
  <SocialShell>
    <header class="s-page-head">
      <div class="s-page-head__row">
        <h1>Lo que dejó tu gente.</h1>
        <span class="s-stamp">Reacciones<br />comentarios<br />seguidores</span>
      </div>
      <p class="s-page-head__lede">
        Cada «Útil», comentario, persona que te sigue y rango alcanzado queda aquí, con
        enlace directo a lo que pasó.
      </p>
    </header>

    <div class="np-bar">
      <div class="np-tabs" role="tablist" aria-label="Filtrar notificaciones">
        <button
          type="button"
          role="tab"
          :aria-selected="filter === 'todas'"
          :class="{ 'is-active': filter === 'todas' }"
          @click="filter = 'todas'"
        >
          Todas <span>{{ social.state.notifications.length }}</span>
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="filter === 'sin-leer'"
          :class="{ 'is-active': filter === 'sin-leer' }"
          @click="filter = 'sin-leer'"
        >
          Sin leer <span>{{ social.unreadCount }}</span>
        </button>
      </div>

      <button
        v-if="social.unreadCount"
        type="button"
        class="np-read"
        @click="social.markAllNotificationsRead"
      >
        <Check aria-hidden="true" />
        Marcar todas leídas
      </button>
    </div>

    <p class="sr-only" role="status" aria-live="polite">
      {{ items.length }} {{ items.length === 1 ? 'notificación' : 'notificaciones' }}
    </p>

    <ul v-if="items.length" class="np-list">
      <li v-for="item in items" :key="item.id">
        <RouterLink
          :to="item.href ?? '/comunidad'"
          class="np-item"
          :class="{ 'is-unread': !item.read }"
          @click="markRead(item)"
        >
          <span
            class="np-item__dot"
            :class="`np-item__dot--${item.kind}`"
            aria-hidden="true"
          />
          <span class="np-item__body">
            <span class="np-item__text">{{ item.text }}</span>
            <small>
              {{ timeAgo(item.createdAt) }}
              <span v-if="!item.read" class="np-item__new">· sin leer</span>
            </small>
          </span>
          <span v-if="!item.read" class="np-item__badge" aria-hidden="true">Nuevo</span>
        </RouterLink>
      </li>
    </ul>

    <div v-else class="s-empty">
      <Bell aria-hidden="true" />
      <h2>{{ filter === 'sin-leer' ? 'Estás al día.' : 'Aún no hay notificaciones.' }}</h2>
      <p>
        {{
          filter === 'sin-leer'
            ? 'No queda nada sin leer. Cuando alguien reaccione o comente, aparecerá aquí.'
            : 'Cuando alguien marque un «Útil», comente o publique algo tuyo, te avisaremos.'
        }}
      </p>
      <button
        v-if="filter === 'sin-leer'"
        type="button"
        class="btn btn--sm np-empty-btn"
        @click="filter = 'todas'"
      >
        Ver todas
      </button>
      <RouterLink to="/comunidad" class="btn btn--primary btn--sm">Ir al feed</RouterLink>
    </div>
  </SocialShell>
</template>

<style scoped>
.np-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 18px;
}

.np-tabs {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-moss-soft) 30%, transparent);
}

.np-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 13px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink-mute);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
  transition:
    background 0.14s ease,
    color 0.14s ease;
}

.np-tabs button span {
  color: inherit;
  opacity: 0.7;
}

.np-tabs button.is-active {
  background: var(--color-ink);
  color: var(--color-paper);
}

.np-read {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
  transition: border-color 0.14s ease;
}

.np-read:hover {
  border-color: var(--color-ink);
}

.np-read svg {
  width: 13px;
  height: 13px;
}

.np-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.np-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 13px 15px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
  text-decoration: none;
  transition:
    border-color 0.14s ease,
    background 0.14s ease;
}

.np-item:hover {
  border-color: var(--color-line-strong);
}

.np-item.is-unread {
  background: color-mix(in srgb, var(--color-moss-soft) 38%, var(--color-card));
  border-color: color-mix(in srgb, var(--color-river) 34%, var(--color-line));
}

.np-item__dot {
  width: 8px;
  height: 8px;
  flex: none;
  margin-top: 6px;
  border-radius: 999px;
  background: var(--color-line-strong);
}

.np-item__dot--useful {
  background: var(--color-reward-ink);
}

.np-item__dot--rank {
  background: var(--color-amber);
}

.np-item__dot--challenge {
  background: var(--color-river);
}

.np-item__dot--comment {
  background: var(--color-moss);
}

.np-item__dot--post {
  background: var(--color-ink-mute);
}

.np-item__dot--follow {
  background: var(--color-river);
}

.np-item__body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.np-item__text {
  color: var(--color-ink);
  font-size: var(--fs-16);
  line-height: 1.45;
}

.np-item.is-unread .np-item__text {
  font-weight: 600;
}

.np-item__body small {
  color: var(--color-ink-mute);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.np-item__new {
  color: var(--color-river-ink);
}

.np-item__badge {
  flex: none;
  margin-left: auto;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--color-river);
  color: var(--color-on-dark);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.np-empty-btn {
  border: 1px solid var(--color-line-strong);
  background: transparent;
  color: var(--color-ink);
}

@media (max-width: 560px) {
  .np-bar {
    flex-direction: column;
    align-items: stretch;
  }

  .np-read {
    justify-content: center;
  }

  .np-item {
    padding: 12px;
  }
}
</style>
