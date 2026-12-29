<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  BadgeCheck,
  Bookmark,
  CircleCheck,
  Lightbulb,
  MapPin,
  MessageCircle,
  Mountain,
  Ruler,
  Share2,
  Timer,
  TriangleAlert,
} from '@lucide/vue'
import PostArt from '@/components/social/PostArt.vue'
import ProtectedAreaBadge from '@/components/parks/ProtectedAreaBadge.vue'
import RankBadge from '@/components/social/RankBadge.vue'
import UserAvatar from '@/components/social/UserAvatar.vue'
import { CATEGORY_META } from '@/data/categories'
import { rankFor } from '@/data/ranks'
import { reportStatusById } from '@/data/reports'
import { ROUTES } from '@/data/routes'
import { useSocialStore } from '@/stores/social'
import { nombreTransicionPublicacion } from '@/anim/transiciones'
import { formatDecimal, formatDuration, formatNumber } from '@/utils/format'
import { timeAgo } from '@/utils/time'
import type { Post } from '@/types/social'

const props = withDefaults(defineProps<{ post: Post; dense?: boolean }>(), { dense: false })

const social = useSocialStore()
const notice = ref('')
const justUseful = ref(false)
let noticeTimer = 0

const author = computed(() => social.userById(props.post.authorId))
const authorRank = computed(() => rankFor(author.value.huellas))
const href = computed(() => `/comunidad/${props.post.id}`)
const route = computed(() =>
  props.post.routeId ? ROUTES.find((item) => item.id === props.post.routeId) : undefined,
)
const category = computed(() => CATEGORY_META[props.post.category])
const saved = computed(() => social.isSaved(props.post))
const usefuled = computed(() => social.isUseful(props.post))
const following = computed(() => social.isFollowing(props.post.authorId))
const reportMeta = computed(() =>
  props.post.report ? reportStatusById(props.post.report.status) : undefined,
)
const reportConfirmed = computed(() =>
  Boolean(props.post.report?.confirmations.includes(social.me.id)),
)
const typeLabel = computed(
  () =>
    ({
      salida: 'Salida',
      hallazgo: 'Hallazgo',
      reporte: 'Reporte',
      pregunta: 'Pregunta',
      nota: 'Nota de campo',
    })[props.post.type],
)
const previewComments = computed(() => {
  const comments = props.post.comments
  /* La vista previa muestra hilos principales: una respuesta suelta en el
     feed se lee sin contexto. */
  const roots = comments.filter((item) => !item.parentId)
  return (roots.length ? roots : comments).slice(-2)
})

const replyCount = computed(() => props.post.comments.filter((item) => item.parentId).length)
const hasLongBody = computed(() => props.post.body.length > 240)

function announce(message: string) {
  notice.value = message
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => {
    if (notice.value === message) notice.value = ''
  }, 2600)
}

function toggleUseful() {
  const result = social.toggleUseful(props.post.id)
  if (!result.active) {
    announce('Quitaste tu “Útil”.')
    return
  }
  justUseful.value = true
  window.setTimeout(() => (justUseful.value = false), 420)
  announce(
    result.awarded > 0
      ? 'Marcado como útil. +2 huellas para quien lo escribió.'
      : result.capped
        ? 'Marcado como útil. Esta entrada ya llegó al tope de huellas.'
        : 'Marcado como útil.',
  )
}

function toggleReport() {
  const result = social.toggleReportConfirmation(props.post.id)
  if (!result.ok) return
  announce(
    result.active
      ? `Confirmado: sigue igual. ${result.count} personas lo respaldan.`
      : 'Retiraste tu confirmación.',
  )
}

function toggleSave() {
  social.toggleSave(props.post.id)
  announce(saved.value ? 'Guardado en tu cuaderno.' : 'Quitado de tu cuaderno.')
}

/* Seguir desde el feed: el bucle más barato del grafo, sin abrir la ficha. */
function toggleFollow() {
  social.toggleFollow(props.post.authorId)
  announce(
    following.value
      ? `Sigues a ${author.value.name}.`
      : `Dejaste de seguir a ${author.value.name}.`,
  )
}

async function share() {
  const url = `${window.location.origin}${href.value}`
  try {
    if (navigator.share) {
      await navigator.share({ title: props.post.title, text: props.post.title, url })
      announce('Enlace compartido.')
      return
    }
    await navigator.clipboard.writeText(url)
    announce('Enlace copiado al portapapeles.')
  } catch {
    announce('No pudimos copiar el enlace.')
  }
}
</script>

<template>
  <article class="post" :class="{ 'post--dense': dense }" :style="{ '--cat': category.color }">
    <header class="post__head">
      <RouterLink
        :to="`/perfil/${author.handle}`"
        class="post__author"
        tabindex="-1"
        :aria-label="`Ver el perfil de ${author.name}`"
      >
        <UserAvatar :user="author" :size="dense ? 34 : 40" />
      </RouterLink>

      <div class="post__id">
        <p class="post__name">
          <RouterLink :to="`/perfil/${author.handle}`">{{ author.name }}</RouterLink>
          <RankBadge :rank="authorRank" />
        </p>
        <p class="post__sub">
          <span>@{{ author.handle }}</span>
          <span aria-hidden="true">·</span>
          <time :datetime="post.createdAt">{{ timeAgo(post.createdAt) }}</time>
          <span aria-hidden="true">·</span>
          <span class="post__type">{{ typeLabel }}</span>
        </p>
      </div>

      <button
        v-if="author.id !== social.me.id"
        type="button"
        class="post__follow"
        :class="{ 'is-on': following }"
        :aria-pressed="following"
        @click="toggleFollow"
      >
        {{ following ? 'Siguiendo' : 'Seguir' }}
      </button>

      <RouterLink :to="href" class="post__open" :aria-label="`Abrir ${post.title}`">
        <span
          class="post__cat"
          :class="`post__cat--${category.pattern}`"
          :style="{ '--cat': category.color }"
        >
          <svg class="post__cat-icon" viewBox="0 0 24 24" aria-hidden="true" v-html="category.iconSvg" />
          {{ category.short }}
        </span>
      </RouterLink>
    </header>

    <h2 class="post__title">
      <RouterLink :to="href">
        {{ post.title }}
        <BadgeCheck
          v-if="post.verified"
          class="post__verified"
          aria-label="Publicación verificada"
        />
      </RouterLink>
    </h2>

    <p class="post__where">
      <MapPin aria-hidden="true" />
      <RouterLink v-if="route" :to="`/rutas/${route.slug}`">{{ post.location }}</RouterLink>
      <span v-else>{{ post.location }}</span>
      <span v-if="post.visibility === 'seguidores'" class="post__private">Solo seguidores</span>
    </p>

    <p v-if="post.protectedAreaId" class="post__park">
      <ProtectedAreaBadge :area-id="post.protectedAreaId" compact />
      <span>{{ post.guide ? `Guía avalado: ${post.guide.name}` : 'Ingreso con guía avalado' }}</span>
    </p>

    <section
      v-if="post.report && reportMeta"
      class="report"
      :class="`report--${post.report.severity}`"
      :style="{ '--rep': reportMeta.color }"
      :aria-label="`Reporte: ${reportMeta.label}`"
    >
      <div class="report__head">
        <span class="report__seal">
          <CircleCheck v-if="post.report.severity === 'info'" aria-hidden="true" />
          <TriangleAlert v-else aria-hidden="true" />
          {{ reportMeta.label }}
        </span>
        <time :datetime="post.report.updatedAt">Actualizado {{ timeAgo(post.report.updatedAt) }}</time>
      </div>
      <p class="report__advice">{{ reportMeta.advice }}</p>
      <div class="report__foot">
        <span>{{ post.report.confirmations.length }} confirmaciones</span>
        <button
          type="button"
          class="report__confirm"
          :class="{ 'is-on': reportConfirmed }"
          :aria-pressed="reportConfirmed"
          :disabled="post.authorId === social.me.id"
          :title="
            post.authorId === social.me.id
              ? 'No puedes confirmar tu propio reporte'
              : 'Confirma que el reporte sigue vigente'
          "
          @click="toggleReport"
        >
          {{ reportConfirmed ? 'Ya no lo confirmo' : 'Sigue igual' }}
        </button>
      </div>
    </section>

    <RouterLink
      v-if="post.photos.length"
      :to="href"
      class="post__media"
      :data-vt="nombreTransicionPublicacion(post.id)"
      :aria-label="`Ver fotos de ${post.title}`"
    >
      <PostArt
        :seed="post.photos[0].seed"
        :category="post.category"
        :alt="post.photos[0].alt"
        :src="post.photos[0].src"
        :quiet="post.photos.length > 1"
      />
      <span v-if="post.photos.length > 1" class="post__more">
        +{{ post.photos.length - 1 }} foto{{ post.photos.length - 1 > 1 ? 's' : '' }}
      </span>
      <span class="post__coords" aria-hidden="true">4°52′N · 75°37′O</span>
    </RouterLink>

    <p class="post__body" :class="{ 'post__body--clamp': !dense }">{{ post.body }}</p>
    <RouterLink v-if="hasLongBody && !dense" :to="href" class="post__read">
      Seguir leyendo
    </RouterLink>

    <dl v-if="post.stats && post.type === 'salida'" class="post__stats">
      <div>
        <dt><Ruler aria-hidden="true" />Distancia</dt>
        <dd>{{ formatDecimal(post.stats.distanceKm) }} km</dd>
      </div>
      <div>
        <dt><Mountain aria-hidden="true" />Desnivel</dt>
        <dd>+{{ formatNumber(post.stats.elevationGainM) }} m</dd>
      </div>
      <div>
        <dt><Timer aria-hidden="true" />Duración</dt>
        <dd>{{ formatDuration(post.stats.durationMin) }}</dd>
      </div>
    </dl>

    <ul v-if="post.tags.length" class="post__tags">
      <li v-for="tag in post.tags" :key="tag">
        <RouterLink :to="{ path: '/explorar', query: { tag } }">#{{ tag }}</RouterLink>
      </li>
    </ul>

    <div class="post__actions">
      <button
        type="button"
        class="act act--useful"
        :class="{ 'is-on': usefuled, 'is-pop': justUseful }"
        :aria-pressed="usefuled"
        :disabled="post.authorId === social.me.id"
        :title="post.authorId === social.me.id ? 'No puedes marcar tu propia entrada' : 'Aporta algo útil'"
        @click="toggleUseful"
      >
        <Lightbulb aria-hidden="true" />
        <span>{{ post.useful.length || 'Útil' }}</span>
      </button>

      <RouterLink :to="href" class="act">
        <MessageCircle aria-hidden="true" />
        <span>{{ post.comments.length || 'Comentar' }}</span>
      </RouterLink>

      <button
        type="button"
        class="act"
        :class="{ 'is-on': saved }"
        :aria-pressed="saved"
        @click="toggleSave"
      >
        <Bookmark aria-hidden="true" />
        <span>{{ saved ? 'Guardado' : 'Guardar' }}</span>
      </button>

      <button type="button" class="act act--share" @click="share">
        <Share2 aria-hidden="true" />
        <span>Compartir</span>
      </button>
    </div>

    <div v-if="post.comments.length && !dense" class="post__comments">
      <div v-for="comment in previewComments" :key="comment.id" class="pcomment">
        <UserAvatar :user="social.userById(comment.authorId)" :size="24" :ring="false" />
        <p>
          <strong>{{ social.userById(comment.authorId).name.split(' ')[0] }}</strong>
          {{ comment.body }}
        </p>
      </div>
      <RouterLink :to="href" class="post__allcomments">
        Ver {{ post.comments.length === 1 ? 'el comentario' : `los ${post.comments.length} comentarios` }}
        <template v-if="replyCount"> · {{ replyCount }} {{ replyCount === 1 ? 'respuesta' : 'respuestas' }}</template>
      </RouterLink>
    </div>

    <p class="sr-only" role="status">{{ notice }}</p>
  </article>
</template>

<style scoped>
.post {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px 18px 12px;
  border: 1px solid var(--color-line);
  border-radius: 18px;
  background: var(--color-card);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.7) inset,
    0 18px 40px -34px rgba(35, 35, 35, 0.5);
}

.post--dense {
  padding: 15px 15px 10px;
  gap: 8px;
}

.post__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.post__author {
  flex: none;
  border-radius: 999px;
  text-decoration: none;
}

.post__id {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.post__name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-13);
  font-weight: 600;
  line-height: 1.2;
}

.post__name a {
  color: var(--color-ink);
  text-decoration: none;
}

.post__name a:hover {
  color: var(--color-moss-dark);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.post__sub {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
  font-variant-numeric: tabular-nums;
}

.post__type {
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--cat) 70%, var(--color-ink));
}

.post__follow {
  flex: none;
  height: 30px;
  padding: 0 11px;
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
  transition:
    background 0.15s var(--ease-out),
    color 0.15s var(--ease-out),
    border-color 0.15s var(--ease-out),
    transform 0.16s var(--ease-out);
}

.post__follow:hover {
  border-color: var(--color-ink);
}

.post__follow:active {
  transform: scale(0.97);
}

.post__follow.is-on {
  border-color: var(--color-ink);
  background: var(--color-ink);
  color: var(--color-paper);
}

.post__open {
  flex: none;
  text-decoration: none;
}

.post__cat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border: 1px solid color-mix(in srgb, var(--cat) 26%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--cat) 9%, transparent);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  /* La tinta de categoría no llegaba a 4.5:1 sobre la píldora; el texto va
     en tinta suave y la categoría se queda en icono y borde. */
  color: var(--color-ink-soft);
}

.post__cat-icon {
  width: 11px;
  height: 11px;
  flex: none;
  fill: none;
  stroke: var(--cat);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.post__cat--dash {
  border-style: dashed;
}

.post__cat--dot {
  border-style: dotted;
}

.post__cat--wave {
  border-style: double;
  border-width: 3px;
  padding: 2px 6px;
}

.post__title {
  font-size: clamp(var(--fs-22), 2.5vw, var(--fs-28));
  line-height: 1.08;
  letter-spacing: -0.01em;
  text-wrap: balance;
}

.post--dense .post__title {
  font-size: var(--fs-22);
}

.post__title a {
  color: var(--color-ink);
  text-decoration: none;
}

.post__title a:hover {
  color: var(--color-moss-dark);
}

.post__verified {
  display: inline-block;
  width: 15px;
  height: 15px;
  margin-left: 5px;
  vertical-align: -1px;
  color: var(--color-river-ink);
}

.post__where {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.post__where svg {
  width: 12px;
  height: 12px;
  color: var(--color-clay);
}

.post__where a {
  color: var(--color-ink-soft);
  text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, var(--color-line-strong) 70%, transparent);
}

.post__where a:hover {
  border-color: var(--color-ink);
}

.post__park {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  font-size: var(--fs-11);
  color: var(--color-ink-soft);
}

.post__private {
  margin-left: 4px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--color-paper-2);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

/* Reporte de estado: fecha, vigencia y confirmaciones de la comunidad. */
.report {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 11px;
  border: 1px solid color-mix(in srgb, var(--rep) 34%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--rep) 7%, var(--color-card));
}

.report__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.report__seal {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-mono);
  font-size: var(--fs-9);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink);
}

.report__seal svg {
  width: 13px;
  height: 13px;
}

.report__head time {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
  font-variant-numeric: tabular-nums;
}

.report__advice {
  font-size: var(--fs-11);
  line-height: 1.45;
  color: var(--color-ink-soft);
}

.report__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px dashed color-mix(in srgb, var(--rep) 26%, transparent);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.report__confirm {
  height: 25px;
  padding: 0 9px;
  border: 1px solid color-mix(in srgb, var(--rep) 40%, transparent);
  border-radius: 999px;
  background: var(--color-card);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink);
}

.report__confirm:hover {
  background: color-mix(in srgb, var(--rep) 10%, var(--color-card));
}

.report__confirm.is-on {
  background: var(--rep);
  color: var(--color-on-moss);
}

.report__confirm:disabled {
  opacity: 0.55;
  cursor: default;
}

.report__confirm:disabled:hover {
  background: var(--color-card);
}

.post__media {
  position: relative;
  display: block;
  margin: 2px -4px 0;
  overflow: hidden;
  border-radius: 12px;
  aspect-ratio: 16 / 10;
  background: var(--color-paper-2);
}

.post--dense .post__media {
  aspect-ratio: 16 / 11;
}

/* Zoom suave del arte dentro de su marco (overflow hidden arriba),
   solo con puntero fino. La tarjeta del feed no se eleva: es una
   lista densa de uso frecuente. */
.post__media :deep(.post-art) {
  transition: transform 0.25s var(--ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .post__media:hover :deep(.post-art) {
    transform: scale(1.03);
  }
}

.post__more {
  position: absolute;
  right: 10px;
  bottom: 10px;
  z-index: 3;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(27, 27, 27, 0.68);
  backdrop-filter: blur(6px);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-on-dark);
}

.post__coords {
  position: absolute;
  bottom: 11px;
  left: 12px;
  z-index: 3;
  font-family: var(--font-mono);
  font-size: var(--fs-9);
  letter-spacing: 0.08em;
  color: rgba(248, 245, 242, 0.74);
}

.post__body {
  font-size: var(--fs-13);
  line-height: 1.6;
  color: var(--color-ink-soft);
  white-space: pre-line;
}

.post--dense .post__body {
  font-size: var(--fs-13);
  line-height: 1.55;
}

.post__body--clamp {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

.post__read {
  width: fit-content;
  margin-top: -4px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
  text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, var(--color-moss) 32%, transparent);
}

.post__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2px;
  margin: 2px 0 0;
  padding: 9px 0;
  border-top: 1px solid color-mix(in srgb, var(--color-line) 65%, transparent);
  border-bottom: 1px solid color-mix(in srgb, var(--color-line) 65%, transparent);
}

.post__stats div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.post__stats div + div {
  padding-left: 12px;
  border-left: 1px solid color-mix(in srgb, var(--color-line) 55%, transparent);
}

.post__stats dt {
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.post__stats dt svg {
  width: 11px;
  height: 11px;
}

.post__stats dd {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.post__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.post__tags li {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.02em;
  color: var(--color-river-ink);
}

.post__tags a {
  color: inherit;
  text-decoration: none;
}

.post__tags a:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.post__actions {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-top: 2px;
  padding-top: 8px;
  border-top: 1px solid color-mix(in srgb, var(--color-line) 65%, transparent);
}

.act {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 44px;
  height: 44px;
  padding: 0 9px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink-mute);
  text-decoration: none;
  transition:
    background 0.16s var(--ease-out),
    color 0.16s var(--ease-out),
    transform 0.16s var(--ease-out);
}

.act svg {
  width: 15px;
  height: 15px;
  stroke-width: 1.8;
}

@media (hover: hover) and (pointer: fine) {
  .act:hover {
    background: var(--color-paper-2);
    color: var(--color-ink);
  }
}

.act:not(:disabled):active {
  transform: scale(0.97);
}

.act.is-on {
  color: var(--color-clay-ink);
  background: color-mix(in srgb, var(--color-clay-soft) 55%, transparent);
}

.act--useful.is-on {
  color: var(--color-reward-ink);
  background: var(--color-reward-soft);
}

.act:disabled {
  opacity: 0.55;
  cursor: default;
}

.act:disabled:hover {
  background: transparent;
  color: var(--color-ink-mute);
}

.act.is-on svg {
  fill: currentColor;
}

.act.is-pop svg {
  animation: useful-pop 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}

.act--share {
  margin-left: auto;
}

.post__comments {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 9px;
  border-top: 1px dashed color-mix(in srgb, var(--color-line) 75%, transparent);
}

.pcomment {
  display: flex;
  align-items: flex-start;
  gap: 7px;
}

.pcomment p {
  font-size: var(--fs-11);
  line-height: 1.45;
  color: var(--color-ink-soft);
}

.pcomment strong {
  font-weight: 600;
  color: var(--color-ink);
}

.post__allcomments {
  width: fit-content;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.04em;
  color: var(--color-ink-mute);
  text-decoration: none;
}

.post__allcomments:hover {
  color: var(--color-moss-dark);
}

@keyframes useful-pop {
  0% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.35) rotate(-8deg);
  }
  100% {
    transform: scale(1);
  }
}

@media (max-width: 560px) {
  .post {
    padding: 15px 14px 10px;
    border-radius: 15px;
  }

  .post__media {
    aspect-ratio: 4 / 3;
    margin-right: -2px;
    margin-left: -2px;
  }

  .act {
    padding: 0 7px;
  }

  .act span {
    display: none;
  }

  .act--share span {
    display: inline;
  }
}

@media (prefers-reduced-motion: reduce) {
  .act.is-pop svg {
    animation: none;
  }

  .act:not(:disabled):active,
  .post__follow:active,
  .post__media:hover :deep(.post-art) {
    transform: none;
  }
}
</style>
