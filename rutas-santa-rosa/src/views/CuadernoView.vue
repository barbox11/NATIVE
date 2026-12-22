<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowUpRight, Bookmark, Download, MapPin, Mountain, Trash2 } from '@lucide/vue'
import PostArt from '@/components/social/PostArt.vue'
import ProtectedAreaBadge from '@/components/parks/ProtectedAreaBadge.vue'
import RouteArt from '@/components/routes/RouteArt.vue'
import SiteFooter from '@/components/ui/SiteFooter.vue'
import SiteHeader from '@/components/ui/SiteHeader.vue'
import { CATEGORY_META } from '@/data/categories'
import { routeIndex, type TrailRoute } from '@/data/routes'
import { usePageMeta } from '@/composables/usePageMeta'
import { useCuadernoStore } from '@/stores/cuaderno'
import { useSocialStore } from '@/stores/social'
import { DIFFICULTY_LABEL, formatDecimal, formatDuration, formatNumber } from '@/utils/format'
import type { Place } from '@/types'

const cuaderno = useCuadernoStore()
const social = useSocialStore()

usePageMeta(() => ({
  title: 'Mi cuaderno',
  description:
    'Rutas, lugares y notas de campo guardados en este dispositivo. Exporta tu cuaderno de NATIVE en JSON cuando quieras.',
}))

const savedRoutes = computed(() => cuaderno.savedRoutes)
const savedPlaces = computed(() => cuaderno.savedPlaces)
const notes = computed(() => cuaderno.notes)
const savedSocial = computed(() => social.savedPosts)
const total = computed(() => cuaderno.total)
const confirmClear = ref(false)
const notice = ref('')

const stats = computed(() => [
  { value: String(savedRoutes.value.length).padStart(2, '0'), label: 'rutas' },
  { value: String(savedPlaces.value.length).padStart(2, '0'), label: 'lugares' },
  { value: String(savedSocial.value.length).padStart(2, '0'), label: 'entradas' },
  { value: String(notes.value.length).padStart(2, '0'), label: 'notas' },
])

function durationOf(route: TrailRoute): string {
  return route.durationLabel ?? formatDuration(route.durationMin)
}

function metaOf(place: Place) {
  return CATEGORY_META[place.category]
}

function noteOf(type: 'route' | 'place', id: string): string {
  return cuaderno.noteFor(type, id)
}

function removeRoute(route: TrailRoute) {
  cuaderno.toggleRoute(route.id)
  announce(`“${route.name}” salió del cuaderno.`)
}

function removePlace(place: Place) {
  cuaderno.togglePlace(place.id)
  announce(`“${place.name}” salió del cuaderno.`)
}

function updateNote(note: { key: string; type: string; id: string }, event: Event) {
  const value = (event.target as HTMLTextAreaElement).value
  cuaderno.setNote(note.type === 'route' ? 'route' : 'place', note.id, value)
}

function removeNote(key: string) {
  cuaderno.removeNote(key)
  announce('Nota eliminada.')
}

function clearAll() {
  cuaderno.clear()
  confirmClear.value = false
  announce('Cuaderno vacío. Empieza de nuevo cuando quieras.')
}

function exportNotebook() {
  const payload = cuaderno.exportPayload()
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'native-cuaderno.json'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
  announce('Cuaderno descargado en JSON.')
}

function announce(message: string) {
  notice.value = message
  window.setTimeout(() => {
    if (notice.value === message) notice.value = ''
  }, 3200)
}
</script>

<template>
  <div class="site">
    <SiteHeader />

    <main id="contenido" tabindex="-1" class="wrap page">
      <header class="chead">
        <p class="chead__kicker">Cuaderno de campo · NATIVE</p>

        <div class="chead__row">
          <h1>Lo que llevas <em>anotado.</em></h1>
          <p class="chead__lede">
            Rutas, lugares y notas guardados en este dispositivo. Sin cuenta y sin nube: si
            borras los datos del navegador, el cuaderno también se va.
          </p>
        </div>

        <div class="chead__foot">
          <dl class="stats">
            <div v-for="item in stats" :key="item.label">
              <dt>{{ item.label }}</dt>
              <dd>{{ item.value }}</dd>
            </div>
          </dl>

          <div class="chead__actions">
            <button
              type="button"
              class="btn btn--primary"
              :disabled="total === 0"
              @click="exportNotebook"
            >
              <Download aria-hidden="true" />
              Descargar cuaderno
            </button>
            <button
              v-if="!confirmClear"
              type="button"
              class="btn btn--ghost"
              :disabled="total === 0"
              @click="confirmClear = true"
            >
              <Trash2 aria-hidden="true" />
              Vaciar
            </button>
            <span v-else class="confirm">
              <span>¿Borrar todo?</span>
              <button type="button" class="confirm__yes" @click="clearAll">Sí, vaciar</button>
              <button type="button" class="confirm__no" @click="confirmClear = false">Cancelar</button>
            </span>
          </div>
        </div>
      </header>

      <section v-if="savedRoutes.length" class="block">
        <header class="block__head">
          <h2>Rutas guardadas</h2>
          <span>{{ String(savedRoutes.length).padStart(2, '0') }}</span>
        </header>

        <ul class="rows">
          <li
            v-for="route in savedRoutes"
            :key="route.id"
            class="row"
          >
            <RouterLink :to="`/rutas/${route.slug}`" class="row__media" tabindex="-1" aria-hidden="true">
              <RouteArt :route="route" quiet />
            </RouterLink>

            <div class="row__body">
              <p class="row__kicker">
                <span>{{ String(routeIndex(route)).padStart(2, '0') }}</span>
                <i :style="{ background: CATEGORY_META[route.category].color }" aria-hidden="true" />
                {{ CATEGORY_META[route.category].short }} · {{ DIFFICULTY_LABEL[route.difficulty] }}
              </p>

              <h3>
                <RouterLink :to="`/rutas/${route.slug}`">{{ route.name }}</RouterLink>
              </h3>
              <p class="row__desc">{{ route.summary }}</p>

              <p class="row__meta">
                {{ formatDecimal(route.distanceKm) }} km
                <span aria-hidden="true">·</span>
                +{{ formatNumber(route.elevationGainM) }} m
                <span aria-hidden="true">·</span>
                {{ durationOf(route) }}
              </p>

              <p v-if="noteOf('route', route.id)" class="row__note">
                “{{ noteOf('route', route.id) }}”
              </p>
            </div>

            <div class="row__actions">
              <RouterLink :to="`/rutas/${route.slug}`" class="row__open">
                Abrir
                <ArrowUpRight aria-hidden="true" />
              </RouterLink>
              <button
                type="button"
                class="row__remove"
                :aria-label="`Quitar ${route.name} del cuaderno`"
                @click="removeRoute(route)"
              >
                <Trash2 aria-hidden="true" />
              </button>
            </div>
          </li>
        </ul>
      </section>

      <section v-if="savedPlaces.length" class="block">
        <header class="block__head">
          <h2>Lugares guardados</h2>
          <span>{{ String(savedPlaces.length).padStart(2, '0') }}</span>
        </header>

        <ul class="rows rows--places">
          <li
            v-for="place in savedPlaces"
            :key="place.id"
            class="row row--place"
          >
            <span
              class="row__swatch"
              :style="{ backgroundImage: metaOf(place).scene }"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
                v-html="metaOf(place).iconSvg"
              />
            </span>

            <div class="row__body">
              <p class="row__kicker">
                <span>{{ metaOf(place).short }}</span>
                <i :style="{ background: metaOf(place).color }" aria-hidden="true" />
                {{ DIFFICULTY_LABEL[place.difficulty] }}
              </p>

              <h3>
                <RouterLink :to="`/mapa?lugar=${place.id}`">{{ place.name }}</RouterLink>
              </h3>
              <p class="row__desc">{{ place.description }}</p>

              <p class="row__meta">
                <MapPin aria-hidden="true" />
                {{ formatDecimal(place.lat, 4) }}° N · {{ formatDecimal(place.lng, 4) }}° O
                <span aria-hidden="true">·</span>
                <Mountain aria-hidden="true" />
                +{{ formatNumber(place.elevationGainM) }} m
              </p>

              <p v-if="noteOf('place', place.id)" class="row__note">
                “{{ noteOf('place', place.id) }}”
              </p>
            </div>

            <div class="row__actions">
              <RouterLink :to="`/mapa?lugar=${place.id}`" class="row__open">
                Ver en el mapa
                <ArrowUpRight aria-hidden="true" />
              </RouterLink>
              <button
                type="button"
                class="row__remove"
                :aria-label="`Quitar ${place.name} del cuaderno`"
                @click="removePlace(place)"
              >
                <Trash2 aria-hidden="true" />
              </button>
            </div>
          </li>
        </ul>
      </section>

      <section v-if="savedSocial.length" class="block">
        <header class="block__head">
          <h2>Entradas guardadas</h2>
          <span>{{ String(savedSocial.length).padStart(2, '0') }}</span>
        </header>

        <ul class="social-saves">
          <li v-for="post in savedSocial" :key="post.id">
            <div class="save">
              <RouterLink :to="`/comunidad/${post.id}`" class="save__link">
                <span class="save__media">
                  <PostArt
                    :seed="post.photos[0]?.seed ?? post.id.length * 17"
                    :category="post.category"
                    :alt="post.photos[0]?.alt ?? post.title"
                    :src="post.photos[0]?.src"
                    quiet
                  />
                </span>
                <span class="save__body">
                  <span class="save__kicker">
                    <ProtectedAreaBadge v-if="post.protectedAreaId" :area-id="post.protectedAreaId" compact />
                    <template v-else>{{ social.userById(post.authorId).name }}</template>
                  </span>
                  <strong>{{ post.title }}</strong>
                  <small>
                    <MapPin aria-hidden="true" />
                    {{ post.location }}
                  </small>
                </span>
              </RouterLink>
              <button
                type="button"
                class="save__remove"
                :aria-label="`Quitar ${post.title} de guardados`"
                @click="social.toggleSave(post.id)"
              >
                <Bookmark aria-hidden="true" />
              </button>
            </div>
          </li>
        </ul>
      </section>

      <section v-if="notes.length" class="block">
        <header class="block__head">
          <h2>Notas de campo</h2>
          <span>{{ String(notes.length).padStart(2, '0') }}</span>
        </header>

        <ul class="memos">
          <li v-for="note in notes" :key="note.key" class="memo">
            <div class="memo__head">
              <RouterLink :to="note.href" class="memo__name">{{ note.name }}</RouterLink>
              <button
                type="button"
                class="memo__remove"
                :aria-label="`Eliminar la nota de ${note.name}`"
                @click="removeNote(note.key)"
              >
                <Trash2 aria-hidden="true" />
              </button>
            </div>
            <textarea
              :value="note.text"
              rows="3"
              maxlength="600"
              :aria-label="`Nota de ${note.name}`"
              @input="updateNote(note, $event)"
            />
          </li>
        </ul>
      </section>

      <section v-if="total === 0 && savedSocial.length === 0" class="empty">
        <span class="empty__mark" aria-hidden="true">✦</span>
        <h2>Tu cuaderno está en blanco.</h2>
        <p>
          Guarda una ruta desde su ficha o un lugar desde el mapa y aparecerán aquí, con su
          espacio para notas.
        </p>
        <div class="empty__actions">
          <RouterLink to="/" class="btn btn--primary">
            Ver las rutas
            <ArrowUpRight aria-hidden="true" />
          </RouterLink>
          <RouterLink to="/mapa" class="btn btn--ghost">Abrir el mapa</RouterLink>
        </div>
      </section>

      <p class="privacy">
        <span aria-hidden="true">◈</span>
        El cuaderno se guarda en el almacenamiento local de este navegador. Nada viaja a un
        servidor.
      </p>

      <p class="sr-only" role="status" aria-live="polite">{{ notice }}</p>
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
  width: min(1120px, 100% - 48px);
  margin: 0 auto;
}

.page {
  padding-bottom: clamp(52px, 7vw, 96px);
}

/* ------------------------------------------------------------------
   Cabecera
------------------------------------------------------------------ */
.chead {
  padding: clamp(34px, 5vw, 64px) 0 clamp(26px, 3.5vw, 44px);
  border-bottom: 1px solid var(--color-line);
}

.chead__kicker {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--color-amber-ink);
}

.chead__kicker::before {
  content: '';
  width: 28px;
  height: 1px;
  background: currentColor;
}

.chead__row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: clamp(26px, 5vw, 72px);
  margin-top: 16px;
}

.chead h1 {
  max-width: 14ch;
  font-size: clamp(42px, 6.4vw, 86px);
  line-height: 0.92;
  letter-spacing: -0.045em;
  text-wrap: balance;
}

.chead h1 em {
  font-style: italic;
  color: var(--color-moss-ink);
}

.chead__lede {
  max-width: 40ch;
  padding-bottom: 6px;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--color-ink-soft);
}

.chead__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 22px;
  margin-top: clamp(24px, 3vw, 38px);
}

.stats {
  display: flex;
  gap: clamp(20px, 4vw, 46px);
  margin: 0;
}

.stats div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stats dt {
  order: 2;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.stats dd {
  margin: 0;
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.chead__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.chead__actions .btn {
  height: 40px;
  font-size: 12.5px;
}

.chead__actions .btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.confirm {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 6px 0 14px;
  border: 1px solid var(--color-clay-ink);
  border-radius: 999px;
  font-size: 11.5px;
  color: var(--color-clay-ink);
}

.confirm__yes,
.confirm__no {
  height: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
}

.confirm__yes {
  background: var(--color-clay-ink);
  color: var(--color-on-dark);
}

.confirm__no {
  background: transparent;
  color: var(--color-ink-soft);
}

.confirm__no:hover {
  background: var(--color-paper-2);
}

/* ------------------------------------------------------------------
   Bloques
------------------------------------------------------------------ */
.block {
  padding-top: clamp(32px, 4.5vw, 56px);
}

.block__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--color-line);
}

.block__head h2 {
  font-size: clamp(24px, 3vw, 36px);
  line-height: 1;
  letter-spacing: -0.035em;
}

.block__head span {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  color: var(--color-ink-mute);
  font-variant-numeric: tabular-nums;
}

.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: grid;
  grid-template-columns: 168px minmax(0, 1fr) auto;
  align-items: center;
  gap: 22px;
  padding: 20px 0;
  border-bottom: 1px solid var(--color-line);
}

.row__media {
  display: block;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 12px;
  background: var(--color-paper-2);
}

.row__swatch {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 4 / 3;
  border-radius: 12px;
  color: var(--color-on-dark);
  box-shadow: inset 0 0 0 1px rgba(35, 35, 35, 0.12);
}

.row__swatch svg {
  width: 34px;
  height: 34px;
  opacity: 0.92;
}

.row__body {
  min-width: 0;
}

.row__kicker {
  display: flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.row__kicker span {
  font-weight: 600;
  color: var(--color-ink-soft);
}

.row__kicker i {
  width: 6px;
  height: 6px;
  border-radius: 999px;
}

.row h3 {
  margin-top: 7px;
  font-size: clamp(21px, 2.2vw, 28px);
  line-height: 1.05;
  letter-spacing: -0.03em;
}

.row h3 a {
  color: var(--color-ink);
  text-decoration: none;
}

.row h3 a:hover {
  color: var(--color-moss-ink);
}

.row__desc {
  display: -webkit-box;
  margin-top: 6px;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-ink-mute);
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.row__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 9px;
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--color-ink-soft);
  font-variant-numeric: tabular-nums;
}

.row__meta svg {
  width: 12px;
  height: 12px;
  color: var(--color-moss);
}

.row__note {
  margin-top: 9px;
  padding-left: 10px;
  border-left: 2px solid var(--color-amber);
  font-family: var(--font-accent);
  font-style: italic;
  font-size: 15px;
  line-height: 1.4;
  color: var(--color-ink-soft);
}

.row__actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.row__open {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 700;
  color: var(--color-moss-ink);
  text-decoration: none;
  white-space: nowrap;
}

.row__open svg {
  width: 14px;
  height: 14px;
  transition: transform 0.18s ease;
}

.row__open:hover svg {
  transform: translate(2px, -2px);
}

.row__remove {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink-mute);
  transition:
    border-color 0.16s ease,
    color 0.16s ease,
    background 0.16s ease;
}

.row__remove svg {
  width: 14px;
  height: 14px;
}

.row__remove:hover {
  border-color: var(--color-clay-ink);
  background: var(--color-clay-soft);
  color: var(--color-clay-ink);
}

/* ------------------------------------------------------------------
   Notas
------------------------------------------------------------------ */
.memos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin: 18px 0 0;
  padding: 0;
  list-style: none;
}

.memo {
  padding: 15px 16px 12px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
  box-shadow: 0 20px 40px -36px rgba(35, 35, 35, 0.8);
}

.memo__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.memo__name {
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-amber-ink);
  text-decoration: none;
}

.memo__name:hover {
  text-decoration: underline;
}

.memo__remove {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink-mute);
}

.memo__remove svg {
  width: 13px;
  height: 13px;
}

.memo__remove:hover {
  background: var(--color-clay-soft);
  color: var(--color-clay-ink);
}

.memo textarea {
  display: block;
  width: 100%;
  min-height: 64px;
  padding: 0;
  border: 0;
  outline: none;
  resize: vertical;
  background: transparent;
  font-family: var(--font-display);
  font-size: 15.5px;
  line-height: 1.4;
  color: var(--color-ink);
}

@media (max-width: 899px) {
  .memo textarea {
    font-size: 16px;
  }
}

.memo textarea:focus-visible {
  outline: 2px solid var(--color-moss);
  outline-offset: 4px;
}

/* ------------------------------------------------------------------
   Vacío y aviso
------------------------------------------------------------------ */
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin-top: clamp(30px, 5vw, 54px);
  padding: clamp(38px, 6vw, 68px) 24px;
  border: 1px dashed var(--color-line-strong);
  border-radius: 20px;
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--color-card) 62%, transparent),
    color-mix(in srgb, var(--color-paper-2) 42%, transparent)
  );
  text-align: center;
}

.empty__mark {
  font-size: 22px;
  color: var(--color-amber);
}

.empty h2 {
  font-size: clamp(28px, 4vw, 42px);
  line-height: 1;
  letter-spacing: -0.04em;
}

.empty p {
  max-width: 46ch;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--color-ink-mute);
}

.empty__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 8px;
}

.empty__actions .btn {
  height: 40px;
  font-size: 12.5px;
}

.privacy {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: clamp(34px, 4vw, 54px);
  padding-top: 16px;
  border-top: 1px solid var(--color-line);
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.03em;
  color: var(--color-ink-mute);
}

.privacy span {
  color: var(--color-amber-ink);
}

@media (max-width: 860px) {
  .chead__row {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }

  .chead__lede {
    max-width: 52ch;
  }

  .chead__foot {
    align-items: flex-start;
    flex-direction: column;
  }

  .memos {
    grid-template-columns: 1fr;
  }

  .row {
    grid-template-columns: 108px minmax(0, 1fr) auto;
    gap: 14px;
    align-items: start;
  }

  .row__actions {
    padding-top: 2px;
  }
}

@media (max-width: 620px) {
  .row {
    grid-template-columns: 84px minmax(0, 1fr);
    gap: 12px;
  }

  .row__actions {
    grid-column: 1 / -1;
    flex-direction: row;
    align-items: center;
    justify-content: flex-end;
    gap: 14px;
  }

  .row__desc {
    -webkit-line-clamp: 2;
  }
}

@media (max-width: 899px) {
  .wrap {
    width: calc(100% - 28px);
  }
}

@media (max-width: 767px) {
  .wrap {
    width: calc(100% - 32px);
  }

  .row {
    grid-template-columns: 84px minmax(0, 1fr);
    gap: 12px;
  }

  .row__actions {
    grid-column: 1 / -1;
    flex-direction: row;
    align-items: center;
    justify-content: flex-end;
    gap: 14px;
  }

  .row__desc {
    -webkit-line-clamp: 2;
  }
}

/* --- Entradas sociales guardadas --- */
.social-saves {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.save {
  position: relative;
  display: flex;
  align-items: stretch;
  overflow: hidden;
  height: 100%;
  border: 1px solid var(--color-line);
  border-radius: 13px;
  background: var(--color-card);
  transition:
    border-color 0.16s ease,
    transform 0.16s ease;
}

.save:hover {
  border-color: var(--color-line-strong);
  transform: translateY(-1px);
}

.save__link {
  display: flex;
  flex: 1;
  align-items: stretch;
  gap: 11px;
  min-width: 0;
  padding-right: 34px;
  color: inherit;
  text-decoration: none;
}

.save__media {
  position: relative;
  width: 92px;
  flex: none;
  overflow: hidden;
  background: var(--color-paper-2);
}

.save__media :deep(.post-art) {
  position: absolute;
  inset: 0;
}

.save__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 11px 0 11px;
}

.save__kicker {
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.03em;
  color: var(--color-ink-mute);
}

.save__body strong {
  display: -webkit-box;
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--color-ink);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.save__body small {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 9.5px;
  color: var(--color-ink-mute);
}

.save__body small svg {
  width: 10px;
  height: 10px;
  flex: none;
}

.save__remove {
  position: absolute;
  top: 7px;
  right: 7px;
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-card);
  color: var(--color-moss-dark);
}

.save__remove svg {
  width: 12px;
  height: 12px;
}

.save__remove:hover {
  border-color: var(--color-clay);
  color: var(--color-clay-ink);
}

@media (max-width: 767px) {
  .social-saves {
    grid-template-columns: 1fr;
  }
}
</style>
