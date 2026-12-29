<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  BadgeCheck,
  Bookmark,
  Hash,
  Heart,
  MapPin,
  Search,
  UserRoundPlus,
  Users,
  X,
} from '@lucide/vue'
import PostArt from '@/components/social/PostArt.vue'
import ProtectedAreaBadge from '@/components/parks/ProtectedAreaBadge.vue'
import SocialShell from '@/components/social/SocialShell.vue'
import UserAvatar from '@/components/social/UserAvatar.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { CATEGORY_META } from '@/data/categories'
import { useSocialStore } from '@/stores/social'
import { formatNumber } from '@/utils/format'
import type { Post, SocialUser } from '@/types/social'

const social = useSocialStore()
const route = useRoute()
const router = useRouter()

usePageMeta(() => ({
  title: 'Explorar la comunidad',
  description:
    'Busca salidas, personas y etiquetas de la comunidad NATIVE en Santa Rosa de Cabal. Un explorador con gramática de red social.',
}))

type Tab = 'entradas' | 'personas' | 'etiquetas'

const tab = ref<Tab>('entradas')
const query = ref('')
const activeTag = ref('')

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

const publicPosts = computed(() =>
  social.state.posts
    .filter((post) => post.visibility === 'publico')
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
)

const tags = computed(() => {
  const counts = new Map<string, number>()
  for (const post of publicPosts.value) {
    for (const tag of post.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
})

/* El «yo» es `social.me` (id real con sesión, `'me'` sin ella): nunca
   se lista a uno mismo entre las personas a descubrir. */
const people = computed<SocialUser[]>(() =>
  [...social.state.users]
    .filter((user) => user.id !== social.me.id)
    .sort((a, b) => b.followers - a.followers),
)

const searchTerm = computed(() => normalize(query.value.trim()))

const filteredPosts = computed<Post[]>(() => {
  let list = publicPosts.value
  if (activeTag.value) {
    list = list.filter((post) =>
      post.tags.some((tag) => normalize(tag) === normalize(activeTag.value)),
    )
  }
  if (!searchTerm.value) return list
  return list.filter((post) => {
    const haystack = normalize(
      [post.title, post.body, post.location, ...post.tags].join(' '),
    )
    return haystack.includes(searchTerm.value)
  })
})

const filteredPeople = computed<SocialUser[]>(() => {
  if (!searchTerm.value) return people.value
  return people.value.filter((user) =>
    normalize(`${user.name} ${user.handle} ${user.location} ${user.bio}`).includes(
      searchTerm.value,
    ),
  )
})

const filteredTags = computed(() => {
  if (!searchTerm.value) return tags.value
  return tags.value.filter((tag) => normalize(tag.label).includes(searchTerm.value))
})

const resultCount = computed(() => {
  if (tab.value === 'personas') return filteredPeople.value.length
  if (tab.value === 'etiquetas') return filteredTags.value.length
  return filteredPosts.value.length
})

const resultLabel = computed(() => {
  const unit = tab.value === 'personas' ? 'persona' : tab.value === 'etiquetas' ? 'etiqueta' : 'entrada'
  return `${resultCount.value} ${resultCount.value === 1 ? unit : `${unit}s`}`
})

function setTab(next: Tab) {
  tab.value = next
}

function setTag(label: string) {
  activeTag.value = activeTag.value === label ? '' : label
  tab.value = 'entradas'
}

/* Enlaces profundos ?tag= (los #tag del feed y de la ficha apuntan aquí):
   al montar se aplica el filtro y, mientras se usa, la URL queda en
   sincronía para poder compartirla. */
onMounted(() => {
  const tag = route.query.tag
  if (typeof tag === 'string' && tag) {
    activeTag.value = tag
    tab.value = 'entradas'
  }
})

watch(activeTag, (value) => {
  const current = typeof route.query.tag === 'string' ? route.query.tag : ''
  if (value === current) return
  const nextQuery = { ...route.query }
  if (value) nextQuery.tag = value
  else delete nextQuery.tag
  void router.replace({ query: nextQuery })
})
</script>

<template>
  <SocialShell>
    <header class="s-page-head">
      <div class="s-page-head__row">
        <h1>Encuentra el próximo camino.</h1>
        <span class="s-stamp">Explorar<br />el<br />territorio</span>
      </div>
      <p class="s-page-head__lede">
        Busca por relato, persona o etiqueta. Lo que ves aquí es lo que la comunidad publicó
        en abierto; las entradas para seguidores se quedan en su círculo.
      </p>
    </header>

    <div class="search">
      <Search class="search__icon" aria-hidden="true" />
      <label for="explorar-buscar" class="sr-only">Buscar en la comunidad</label>
      <input
        id="explorar-buscar"
        v-model="query"
        type="search"
        class="search__input"
        placeholder="Laguna del Otún, Valentina, páramo…"
        autocomplete="off"
      />
      <button
        v-if="query"
        type="button"
        class="search__clear"
        aria-label="Borrar búsqueda"
        @click="query = ''"
      >
        <X aria-hidden="true" />
      </button>
    </div>

    <div class="explore-tabs" role="tablist" aria-label="Tipo de búsqueda">
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'entradas'"
        :class="{ 'is-active': tab === 'entradas' }"
        @click="setTab('entradas')"
      >
        <Bookmark aria-hidden="true" />
        Entradas
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'personas'"
        :class="{ 'is-active': tab === 'personas' }"
        @click="setTab('personas')"
      >
        <Users aria-hidden="true" />
        Personas
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'etiquetas'"
        :class="{ 'is-active': tab === 'etiquetas' }"
        @click="setTab('etiquetas')"
      >
        <Hash aria-hidden="true" />
        Etiquetas
      </button>
    </div>

    <p class="sr-only" role="status" aria-live="polite">{{ resultLabel }}</p>

    <div class="chips" role="group" aria-label="Etiquetas frecuentes">
      <button
        v-for="tag in tags.slice(0, 8)"
        :key="tag.label"
        type="button"
        class="chip"
        :class="{ 'is-active': activeTag === tag.label }"
        :aria-pressed="activeTag === tag.label"
        @click="setTag(tag.label)"
      >
        #{{ tag.label }}
        <span>{{ tag.count }}</span>
      </button>
      <button
        v-if="activeTag"
        type="button"
        class="chip chip--clear"
        @click="activeTag = ''"
      >
        Quitar filtro
        <X aria-hidden="true" />
      </button>
    </div>

    <section v-if="tab === 'entradas'" id="panel-entradas" aria-label="Entradas">
      <div v-if="filteredPosts.length" class="explore-grid">
        <RouterLink
          v-for="post in filteredPosts"
          :key="post.id"
          :to="`/comunidad/${post.id}`"
          class="cell"
          :aria-label="`Abrir ${post.title}`"
        >
          <PostArt
            :seed="post.photos[0]?.seed ?? post.id.length * 19"
            :category="post.category"
            :alt="post.photos[0]?.alt ?? post.title"
            :src="post.photos[0]?.src"
            quiet
          />
          <span class="cell__shade" aria-hidden="true" />
          <span class="cell__top">
            <ProtectedAreaBadge v-if="post.protectedAreaId" :area-id="post.protectedAreaId" compact />
            <BadgeCheck v-if="post.verified" aria-label="Publicación verificada" />
          </span>
          <span class="cell__stats" aria-hidden="true">
            <span><Heart /> {{ post.useful.length }}</span>
            <span><MapPin /> {{ CATEGORY_META[post.category].short }}</span>
          </span>
          <span class="cell__foot">
            <strong>{{ post.title }}</strong>
            <small>@{{ social.userById(post.authorId).handle }}</small>
          </span>
        </RouterLink>
      </div>

      <div v-else class="s-empty">
        <Search aria-hidden="true" />
        <h2>Sin resultados.</h2>
        <p>Prueba con otra palabra o quita el filtro de etiqueta.</p>
        <button
          v-if="activeTag || query"
          type="button"
          class="btn btn--primary btn--sm"
          @click="activeTag = ''; query = ''"
        >
          Limpiar búsqueda
        </button>
      </div>
    </section>

    <section v-else-if="tab === 'personas'" id="panel-personas" aria-label="Personas">
      <ul v-if="filteredPeople.length" class="people">
        <li v-for="person in filteredPeople" :key="person.id" class="person">
          <RouterLink :to="`/perfil/${person.handle}`" class="person__link">
            <UserAvatar :user="person" :size="46" />
            <span class="person__id">
              <strong>
                {{ person.name }}
                <BadgeCheck v-if="person.huellas >= 2000" aria-label="Perfil destacado" />
              </strong>
              <small>@{{ person.handle }} · {{ formatNumber(person.followers) }} seguidores</small>
              <span class="person__bio">{{ person.bio }}</span>
            </span>
          </RouterLink>
          <button
            type="button"
            class="btn btn--sm"
            :class="social.isFollowing(person.id) ? 'btn--ghost' : 'btn--primary'"
            @click="social.toggleFollow(person.id)"
          >
            <UserRoundPlus v-if="!social.isFollowing(person.id)" aria-hidden="true" />
            {{ social.isFollowing(person.id) ? 'Siguiendo' : 'Seguir' }}
          </button>
        </li>
      </ul>

      <div v-else class="s-empty">
        <Users aria-hidden="true" />
        <h2>Nadie con ese nombre.</h2>
        <p>Busca por usuario, nombre o vereda.</p>
      </div>
    </section>

    <section v-else id="panel-etiquetas" aria-label="Etiquetas">
      <ul v-if="filteredTags.length" class="tag-list">
        <li v-for="tag in filteredTags" :key="tag.label">
          <button type="button" class="tag-row" @click="setTag(tag.label)">
            <span class="tag-row__mark" aria-hidden="true">#</span>
            <span class="tag-row__label">{{ tag.label }}</span>
            <span class="tag-row__count">{{ tag.count }} {{ tag.count === 1 ? 'entrada' : 'entradas' }}</span>
            <span class="tag-row__go" aria-hidden="true">Explorar</span>
          </button>
        </li>
      </ul>

      <div v-else class="s-empty">
        <Hash aria-hidden="true" />
        <h2>Sin etiquetas.</h2>
        <p>Las etiquetas salen de lo que la comunidad publica.</p>
      </div>
    </section>
  </SocialShell>
</template>

<style scoped>
.search {
  position: relative;
  display: flex;
  align-items: center;
  margin-top: 20px;
}

.search__icon {
  position: absolute;
  left: 14px;
  width: 17px;
  height: 17px;
  color: var(--color-ink-mute);
  pointer-events: none;
}

.search__input {
  width: 100%;
  height: 46px;
  padding: 0 42px 0 42px;
  border: 1px solid var(--color-line-strong);
  border-radius: 13px;
  background: var(--color-card);
  font-family: var(--font-sans);
  font-size: var(--fs-13);
  color: var(--color-ink);
}

@media (max-width: 899px) {
  .search__input {
    font-size: var(--fs-16);
  }
}

.search__input::placeholder {
  color: var(--color-ink-mute);
}

.search__input:focus {
  border-color: var(--color-moss);
  outline: 2px solid color-mix(in srgb, var(--color-moss) 35%, transparent);
  outline-offset: 1px;
}

.search__clear {
  position: absolute;
  right: 10px;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 999px;
  background: var(--color-paper-2);
  color: var(--color-ink-mute);
}

.search__clear svg {
  width: 13px;
  height: 13px;
}

.explore-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 14px;
}

.explore-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 33px;
  padding: 0 12px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-card);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink-mute);
}

.explore-tabs button svg {
  width: 13px;
  height: 13px;
}

.explore-tabs button.is-active {
  border-color: var(--color-moss);
  background: var(--color-moss-soft);
  color: var(--color-moss-dark);
}

.explore-tabs button:focus-visible {
  outline: 2px solid var(--color-moss);
  outline-offset: 2px;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 14px 0 14px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 25px;
  padding: 0 9px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-paper);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.02em;
  color: var(--color-ink-soft);
}

@media (max-width: 480px) {
  .chip {
    height: auto;
    min-height: 44px;
    padding: 0 14px;
  }
}

.chip span {
  color: var(--color-ink-mute);
}

.chip:hover {
  border-color: var(--color-line-strong);
}

.chip.is-active {
  border-color: var(--color-moss);
  background: var(--color-moss-soft);
  color: var(--color-moss-dark);
}

.chip--clear {
  border-style: dashed;
  color: var(--color-clay-ink);
}

.chip--clear svg {
  width: 11px;
  height: 11px;
}

.explore-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.cell {
  position: relative;
  display: block;
  aspect-ratio: 1;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--color-paper-2);
  text-decoration: none;
}

.cell > :deep(.post-art) {
  position: absolute;
  inset: 0;
}

.cell__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(20, 20, 20, 0.34) 0%, transparent 32%, transparent 48%, rgba(20, 20, 20, 0.82) 100%);
}

.cell:hover .cell__shade {
  background: linear-gradient(180deg, rgba(20, 20, 20, 0.4) 0%, transparent 28%, transparent 42%, rgba(20, 20, 20, 0.88) 100%);
}

.cell:focus-visible {
  outline: 2px solid var(--color-moss);
  outline-offset: 2px;
}

.cell__top {
  position: absolute;
  top: 7px;
  right: 7px;
  display: flex;
  align-items: center;
  gap: 4px;
  color: #fffffe;
}

.cell__top svg {
  width: 14px;
  height: 14px;
}

.cell__top :deep(.park-badge) {
  border-color: rgba(255, 254, 254, 0.34);
  background: rgba(20, 40, 40, 0.62);
  color: #fffffe;
  backdrop-filter: blur(4px);
}

.cell__stats {
  position: absolute;
  top: 7px;
  left: 7px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: #fffffe;
  text-shadow: 0 1px 5px rgba(0, 0, 0, 0.45);
}

.cell__stats span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.cell__stats svg {
  width: 11px;
  height: 11px;
}

.cell__foot {
  position: absolute;
  right: 9px;
  bottom: 8px;
  left: 9px;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.cell__foot strong {
  display: -webkit-box;
  overflow: hidden;
  font-size: var(--fs-11);
  font-weight: 600;
  line-height: 1.3;
  color: #fffffe;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.5);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.cell__foot small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: rgba(255, 254, 254, 0.78);
}

.people {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.person {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 12px;
  border: 1px solid var(--color-line);
  border-radius: 12px;
  background: var(--color-card);
}

.person__link {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 11px;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

.person__link:hover .person__id strong {
  color: var(--color-moss-dark);
}

.person__id {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.person__id strong {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--fs-13);
  color: var(--color-ink);
}

.person__id strong svg {
  width: 12px;
  height: 12px;
  color: var(--color-river-ink);
}

.person__id small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.person__bio {
  overflow: hidden;
  max-width: 54ch;
  font-size: var(--fs-11);
  line-height: 1.45;
  color: var(--color-ink-soft);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.person .btn {
  flex: none;
}

.tag-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tag-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--color-line);
  border-radius: 11px;
  background: var(--color-card);
  text-align: left;
}

.tag-row:hover {
  border-color: var(--color-moss);
  background: color-mix(in srgb, var(--color-moss-soft) 26%, var(--color-card));
}

.tag-row__mark {
  display: grid;
  place-items: center;
  width: 27px;
  height: 27px;
  flex: none;
  border-radius: 999px;
  background: var(--color-paper-2);
  font-family: var(--font-mono);
  font-size: var(--fs-13);
  color: var(--color-moss-dark);
}

.tag-row__label {
  flex: 1;
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--color-ink);
}

.tag-row__count {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.tag-row__go {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

@media (max-width: 720px) {
  .explore-grid {
    gap: 4px;
  }

  .cell {
    border-radius: 7px;
  }

  .cell__foot {
    right: 6px;
    bottom: 5px;
    left: 6px;
  }

  .cell__foot strong {
    font-size: var(--fs-11);
    -webkit-line-clamp: 1;
  }

  .cell__stats,
  .cell__foot small {
    display: none;
  }

  .person__bio {
    display: none;
  }
}

@media (max-width: 520px) {
  .person {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .person .btn {
    width: 100%;
    justify-content: center;
  }
}
</style>
