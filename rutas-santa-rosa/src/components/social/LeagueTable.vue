<script setup lang="ts">
import { computed } from 'vue'
import RankBadge from '@/components/social/RankBadge.vue'
import UserAvatar from '@/components/social/UserAvatar.vue'
import { rankFor } from '@/data/ranks'
import { CURRENT_USER_ID } from '@/data/social'
import { formatNumber } from '@/utils/format'
import type { SocialUser } from '@/types/social'

const props = withDefaults(
  defineProps<{
    users: SocialUser[]
    metric?: 'monthly' | 'all'
    limit?: number
    label?: string
    /** Oculta el encabezado de columna de rango en espacios estrechos. */
    compact?: boolean
  }>(),
  { metric: 'monthly', limit: 8, label: 'Tabla de la liga', compact: false },
)

const rows = computed(() => props.users.slice(0, props.limit))
const scoreOf = (user: SocialUser) =>
  props.metric === 'monthly' ? user.monthlyHuellas : user.huellas
</script>

<template>
  <div class="lt" :class="{ 'lt--compact': compact }">
    <table>
      <caption class="sr-only">{{ label }}</caption>
      <thead>
        <tr>
          <th scope="col" class="lt__pos">#</th>
          <th scope="col">Explorador</th>
          <th v-if="!compact" scope="col" class="lt__rank">Rango</th>
          <th scope="col" class="lt__score">
            {{ metric === 'monthly' ? 'Mes' : 'Total' }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(user, index) in rows"
          :key="user.id"
          :class="{ 'is-me': user.id === CURRENT_USER_ID }"
        >
          <td class="lt__pos">
            <span :class="{ 'lt__medal': index < 3 }">{{ String(index + 1).padStart(2, '0') }}</span>
          </td>
          <td>
            <RouterLink :to="`/perfil/${user.handle}`" class="lt__who">
              <UserAvatar :user="user" :size="compact ? 24 : 28" :ring="false" />
              <span class="lt__name">
                {{ user.name }}
                <small>@{{ user.handle }}</small>
              </span>
            </RouterLink>
          </td>
          <td v-if="!compact" class="lt__rank">
            <RankBadge :rank="rankFor(user.huellas)" />
          </td>
          <td class="lt__score">
            <strong>{{ formatNumber(scoreOf(user)) }}</strong>
            <small>huellas</small>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.lt {
  width: 100%;
}

table {
  width: 100%;
  border-collapse: collapse;
}

thead th {
  padding: 0 6px 8px;
  border-bottom: 1px solid var(--color-line);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
  text-align: left;
}

tbody td {
  padding: 8px 6px;
  border-bottom: 1px solid color-mix(in srgb, var(--color-line) 52%, transparent);
  vertical-align: middle;
}

tbody tr:last-child td {
  border-bottom: 0;
}

tbody tr.is-me {
  background: color-mix(in srgb, var(--color-moss-soft) 58%, transparent);
}

tbody tr.is-me td:first-child {
  border-radius: 8px 0 0 8px;
}

tbody tr.is-me td:last-child {
  border-radius: 0 8px 8px 0;
}

.lt__pos {
  width: 32px;
}

.lt__pos span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-variant-numeric: tabular-nums;
  color: var(--color-ink-mute);
}

.lt__pos span.lt__medal {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 999px;
  background: var(--color-paper-2);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink-soft);
}

tbody tr:nth-child(1) .lt__medal {
  background: #d8eeee;
  color: #056464;
}

tbody tr:nth-child(2) .lt__medal {
  background: #e6e9e9;
  color: #4c5151;
}

tbody tr:nth-child(3) .lt__medal {
  background: #f8ded8;
  color: #9c3423;
}

:root[data-theme='dark'] .lt__medal {
  background: color-mix(in srgb, var(--color-moss) 20%, var(--color-card));
  color: var(--color-moss-light);
}

.lt__who {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  text-decoration: none;
  color: inherit;
}

.lt__name {
  display: flex;
  flex-direction: column;
  min-width: 0;
  font-size: var(--fs-13);
  font-weight: 600;
  line-height: 1.25;
  color: var(--color-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lt__name small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 400;
  color: var(--color-ink-mute);
}

.lt__who:hover .lt__name {
  color: var(--color-moss-dark);
}

.lt__rank {
  width: 1%;
  white-space: nowrap;
}

.lt__score {
  text-align: right !important;
  white-space: nowrap;
}

.lt__score strong {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.lt__score small {
  display: block;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.lt--compact thead th,
.lt--compact tbody td {
  padding-right: 4px;
  padding-left: 4px;
}

@media (max-width: 460px) {
  .lt__rank {
    display: none;
  }

  .lt__name small {
    display: none;
  }
}
</style>
