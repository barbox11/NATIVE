<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Bookmark,
  CircleCheck,
  EyeOff,
  Flag,
  Lightbulb,
  MapPin,
  MessageCircle,
  Mountain,
  Pencil,
  Ruler,
  Send,
  Share2,
  ShieldCheck,
  Timer,
  Trash2,
  TriangleAlert,
} from '@lucide/vue'
import ProtectedAreaBadge from '@/components/parks/ProtectedAreaBadge.vue'
import RouteArt from '@/components/routes/RouteArt.vue'
import PostArt from '@/components/social/PostArt.vue'
import RankBadge from '@/components/social/RankBadge.vue'
import RankProgress from '@/components/social/RankProgress.vue'
import SocialShell from '@/components/social/SocialShell.vue'
import UserAvatar from '@/components/social/UserAvatar.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { nombreTransicionPublicacion } from '@/anim/transiciones'
import { CATEGORY_META } from '@/data/categories'
import { PLACES } from '@/data/places'
import { protectedAreaById } from '@/data/protected-areas'
import { rankFor } from '@/data/ranks'
import { reportStatusById } from '@/data/reports'
import { ROUTES } from '@/data/routes'
import { useSocialStore } from '@/stores/social'
import { formatDecimal, formatDuration, formatNumber } from '@/utils/format'
import { timeAgo } from '@/utils/time'
import type { Post, PostComment } from '@/types/social'

const route = useRoute()
const router = useRouter()
const social = useSocialStore()
const draft = ref('')
const notice = ref('')

const post = computed<Post | undefined>(() => {
  const id = route.params.id
  return typeof id === 'string' ? social.postById(id) : undefined
})
const author = computed(() => (post.value ? social.userById(post.value.authorId) : social.me))
const authorRank = computed(() => (author.value ? rankFor(author.value.huellas) : social.myRank))
const trail = computed(() =>
  post.value?.routeId ? ROUTES.find((item) => item.id === post.value?.routeId) : undefined,
)
const place = computed(() =>
  post.value?.placeId ? PLACES.find((item) => item.id === post.value?.placeId) : undefined,
)
const category = computed(() =>
  post.value ? CATEGORY_META[post.value.category] : CATEGORY_META.sendero,
)
const parkArea = computed(() => protectedAreaById(post.value?.protectedAreaId))
const usefuled = computed(() => (post.value ? social.isUseful(post.value) : false))
const saved = computed(() => (post.value ? social.isSaved(post.value) : false))
const reportMeta = computed(() =>
  post.value?.report ? reportStatusById(post.value.report.status) : undefined,
)
const reportConfirmed = computed(() =>
  Boolean(post.value?.report?.confirmations.includes(social.me.id)),
)
const following = computed(() =>
  author.value ? social.isFollowing(author.value.id) : false,
)
const related = computed(() => {
  if (!post.value) return []
  return social.state.posts
    .filter(
      (item) =>
        item.id !== post.value?.id &&
        (item.category === post.value?.category || item.authorId === post.value?.authorId),
    )
    .slice(0, 3)
})
const typeLabel = computed(
  () =>
    ({
      salida: 'Salida',
      hallazgo: 'Hallazgo',
      reporte: 'Reporte',
      pregunta: 'Pregunta',
      nota: 'Nota de campo',
    })[post.value?.type ?? 'nota'],
)
const commentLength = computed(() => draft.value.trim().length)
const canComment = computed(() => commentLength.value >= 2)
const isMine = computed(() => post.value?.authorId === social.me.id)

/* --- Denuncia: motivo en un toque, sin formularios largos. --- */
const reportOpen = ref(false)
const REPORT_REASONS = [
  'Spam o publicidad',
  'Contenido ofensivo',
  'Información falsa',
  'No aporta al territorio',
]

function sendReport(reason: string) {
  if (!post.value) return
  const result = social.reportContent('post', post.value.id, reason)
  reportOpen.value = false
  if (!result.ok) {
    announce(result.error ?? 'No pudimos enviar el reporte.')
    return
  }
  announce(
    result.already
      ? 'Ya habías reportado esta entrada: está en la cola.'
      : 'Reporte enviado. Gracias por cuidar la comunidad.',
  )
}

/* --- Conversación de segunda generación: hilos de un nivel, orden y
       borrado de lo propio. --- */
const commentSort = ref<'recientes' | 'mejores'>('recientes')
const replyTo = ref<{ id: string; name: string } | null>(null)
const replyDraft = ref('')
const armedComment = ref('')
const editingComment = ref<{ id: string; body: string } | null>(null)
const editingCommentLength = computed(() => editingComment.value?.body.trim().length ?? 0)
const canSaveEditedComment = computed(
  () => editingCommentLength.value >= 2 && editingCommentLength.value <= 500,
)

function rootCommentsOf(current: Post) {
  const ids = new Set(current.comments.map((item) => item.id))
  return current.comments.filter((item) => !item.parentId || !ids.has(item.parentId))
}

function repliesOf(current: Post, rootId: string) {
  return current.comments
    .filter((item) => item.parentId === rootId)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
}

const sortedRoots = computed<PostComment[]>(() => {
  const current = post.value
  if (!current) return []
  const byRecency = (a: PostComment, b: PostComment) =>
    +new Date(b.createdAt) - +new Date(a.createdAt)
  const roots = rootCommentsOf(current)
  if (commentSort.value === 'recientes') return [...roots].sort(byRecency)
  /* «Mejores»: los hilos que más gente ha retomado, y a igualdad, lo más
     reciente. Sin mecanismos ocultos: solo se cuenta conversación. */
  return [...roots].sort(
    (a, b) => repliesOf(current, b.id).length - repliesOf(current, a.id).length ||
      byRecency(a, b),
  )
})

function startReply(comment: PostComment) {
  const current = post.value
  if (!current) return
  const ids = new Set(current.comments.map((item) => item.id))
  /* Responder a una respuesta se cuelga del hilo principal (un nivel). */
  const rootId = comment.parentId && ids.has(comment.parentId) ? comment.parentId : comment.id
  replyTo.value = { id: rootId, name: social.userById(comment.authorId).name }
  replyDraft.value = ''
  armedComment.value = ''
}

function startEditComment(comment: PostComment) {
  if (comment.authorId !== social.me.id) return
  editingComment.value = { id: comment.id, body: comment.body }
  armedComment.value = ''
  replyTo.value = null
  replyDraft.value = ''
}

function cancelEditComment() {
  editingComment.value = null
}

function saveEditComment(commentId: string) {
  const current = post.value
  const edit = editingComment.value
  if (!current || !edit || edit.id !== commentId) return
  if (!canSaveEditedComment.value) {
    announce('El comentario necesita entre 2 y 500 caracteres.')
    return
  }
  if (social.updateComment(current.id, commentId, edit.body)) {
    editingComment.value = null
    announce('Comentario actualizado.')
  } else {
    announce('No pudimos guardar el comentario.')
  }
}

function cancelReply() {
  replyTo.value = null
  replyDraft.value = ''
}

function submitReply() {
  const current = post.value
  const target = replyTo.value
  if (!current || !target || replyDraft.value.trim().length < 2) return
  social.addComment(current.id, replyDraft.value, target.id)
  replyDraft.value = ''
  replyTo.value = null
  announce('Respuesta publicada.')
}

function onDeleteComment(comment: PostComment) {
  if (!post.value) return
  if (armedComment.value !== comment.id) {
    armedComment.value = comment.id
    announce('Esta acción no se puede deshacer. Pulsa otra vez para borrar.')
    window.setTimeout(() => {
      if (armedComment.value === comment.id) armedComment.value = ''
    }, 4000)
    return
  }
  armedComment.value = ''
  if (editingComment.value?.id === comment.id) editingComment.value = null
  if (social.deleteComment(post.value.id, comment.id)) announce('Comentario borrado.')
}

/* Cara al grafo: quién marcó la entrada como útil. */
const usefulWho = computed(() => {
  const ids = post.value?.useful ?? []
  const names = ids.map((id) => social.userById(id).name)
  if (names.length <= 3) return { faces: ids, label: names.join(', ') }
  return {
    faces: ids,
    label: `${names.slice(0, 3).join(', ')} y ${names.length - 3} más`,
  }
})

/* Edición de la entrada propia: titular, relato, etiquetas y visibilidad. */
const editing = ref(false)
const editError = ref('')
const editForm = reactive({
  title: '',
  body: '',
  tags: '',
  visibility: 'publico' as 'publico' | 'seguidores',
})
/* Borrar exige dos pulsaciones: la primera arma, la segunda borra. */
const confirmDelete = ref(false)

usePageMeta(() => {
  if (!post.value) {
    return {
      title: 'Entrada no encontrada',
      description: 'Esta entrada de la comunidad NATIVE no existe o fue retirada.',
      noindex: true,
    }
  }
  return {
    title: post.value.title,
    description: post.value.body.slice(0, 155),
    type: 'article' as const,
  }
})

function toggleUseful() {
  if (!post.value) return
  const result = social.toggleUseful(post.value.id)
  if (!result.active) {
    announce('Quitaste tu “Útil”.')
    return
  }
  announce(
    result.awarded > 0
      ? 'Marcado como útil. +2 huellas para quien lo escribió.'
      : result.capped
        ? 'Marcado como útil. Esta entrada ya llegó al tope de huellas.'
        : 'Marcado como útil.',
  )
}

function toggleReport() {
  if (!post.value) return
  const result = social.toggleReportConfirmation(post.value.id)
  if (!result.ok) return
  announce(
    result.active
      ? `Confirmado: sigue igual. ${result.count} personas lo respaldan.`
      : 'Retiraste tu confirmación.',
  )
}

function toggleSave() {
  if (!post.value) return
  social.toggleSave(post.value.id)
  announce(saved.value ? 'Entrada guardada en tu cuaderno.' : 'Entrada quitada del cuaderno.')
}

function toggleFollow() {
  if (author.value) social.toggleFollow(author.value.id)
}

async function share() {
  if (!post.value) return
  const url = `${window.location.origin}/comunidad/${post.value.id}`
  try {
    if (navigator.share) {
      await navigator.share({ title: post.value.title, url })
      return
    }
    await navigator.clipboard.writeText(url)
    announce('Enlace copiado al portapapeles.')
  } catch {
    announce('No pudimos copiar el enlace.')
  }
}

function announce(message: string) {
  notice.value = message
  window.setTimeout(() => {
    if (notice.value === message) notice.value = ''
  }, 2800)
}

function startEdit() {
  if (!post.value) return
  editForm.title = post.value.title
  editForm.body = post.value.body
  editForm.tags = post.value.tags.join(', ')
  editForm.visibility = post.value.visibility
  editError.value = ''
  confirmDelete.value = false
  editing.value = true
}

function cancelEdit() {
  editing.value = false
  editError.value = ''
}

function saveEdit() {
  if (!post.value) return
  const result = social.updatePost(post.value.id, { ...editForm })
  if (!result.ok) {
    editError.value = result.error ?? 'No pudimos guardar los cambios.'
    return
  }
  editing.value = false
  editError.value = ''
  announce('Entrada actualizada.')
}

function onDelete() {
  if (!post.value || !isMine.value) return
  if (!confirmDelete.value) {
    confirmDelete.value = true
    announce('Esta acción no se puede deshacer. Pulsa otra vez para borrar.')
    window.setTimeout(() => {
      if (confirmDelete.value) confirmDelete.value = false
    }, 4000)
    return
  }
  const title = post.value.title
  if (social.deletePost(post.value.id)) {
    void router.push({ path: '/comunidad', query: { borrada: title } })
  }
}

function submitComment() {
  if (!post.value || !canComment.value) return
  const gained = social.addComment(post.value.id, draft.value)
  draft.value = ''
  announce(
    gained > 0
      ? `Comentario publicado. +${gained} huellas.`
      : 'Comentario publicado. Ya no suma huellas esta semana.',
  )
}
</script>

<template>
  <SocialShell>
    <RouterLink to="/comunidad" class="back">
      <ArrowLeft aria-hidden="true" />
      Volver a la comunidad
    </RouterLink>

    <div v-if="!post" class="s-empty">
      <MapPin aria-hidden="true" />
      <h1>Esta entrada no está en el cuaderno.</h1>
      <p>Puede que la hayan retirado o que el enlace esté incompleto.</p>
      <RouterLink to="/comunidad" class="btn btn--primary btn--sm">Ver la comunidad</RouterLink>
    </div>

    <article v-else class="entry">
        <p v-if="post.hidden" class="entry__hidden" role="status">
          <EyeOff aria-hidden="true" />
          <span>
            Esta entrada está <strong>oculta por moderación</strong> y no aparece en los
            feeds. <template v-if="isMine">Los rangos altos revisaron la denuncia.</template>
          </span>
        </p>

        <header class="entry__head">
          <div class="entry__author">
            <RouterLink :to="`/perfil/${author.handle}`" class="entry__avatar">
              <UserAvatar :user="author" :size="46" />
            </RouterLink>
            <div class="entry__who">
              <p>
                <RouterLink :to="`/perfil/${author.handle}`">{{ author.name }}</RouterLink>
                <RankBadge :rank="authorRank" size="md" />
              </p>
              <span>
                @{{ author.handle }} · <time :datetime="post.createdAt">{{ timeAgo(post.createdAt) }}</time>
              </span>
            </div>
            <button
              v-if="author.id !== social.me.id"
              type="button"
              class="follow"
              :class="{ 'is-on': following }"
              @click="toggleFollow"
            >
              {{ following ? 'Siguiendo' : 'Seguir' }}
            </button>
          </div>

          <p class="entry__kicker">
            <span class="entry__cat-icon" :style="{ color: category.color }">
              <svg viewBox="0 0 24 24" aria-hidden="true" v-html="category.iconSvg" />
            </span>
            {{ typeLabel }} · {{ category.short }}
            <BadgeCheck v-if="post.verified" aria-label="Verificada por la comunidad" />
          </p>

          <h1 v-if="!editing">{{ post.title }}</h1>

          <p class="entry__where">
            <MapPin aria-hidden="true" />
            {{ post.location }}
            <span v-if="post.visibility === 'seguidores'">· Solo seguidores</span>
          </p>

          <section v-if="parkArea" class="park" aria-labelledby="park-note">
            <div class="park__head">
              <span class="park__seal" aria-hidden="true"><ShieldCheck /></span>
              <div>
                <p class="park__kicker">Salida dentro de área protegida</p>
                <h2 id="park-note">{{ parkArea.name }}</h2>
              </div>
              <ProtectedAreaBadge :area-id="parkArea.id" compact />
            </div>
            <p class="park__text">
              <template v-if="post.guide">
                Guía u operador avalado: <strong>{{ post.guide.name }}</strong> ·
                radicado {{ post.guide.credentialId }}. El aval se revisó en la solicitud de
                NATIVE; el permiso de ingreso lo expide {{ parkArea.authority }}.
              </template>
              <template v-else>
                Esta salida ocurre dentro del parque. El ingreso exige guía u operador con aval
                vigente y registro previo con {{ parkArea.authority }}.
              </template>
            </p>
            <RouterLink to="/aval" class="park__link">
              Cómo funciona el aval de guía
              <ArrowUpRight aria-hidden="true" />
            </RouterLink>
          </section>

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
              <time :datetime="post.report.updatedAt">
                Actualizado {{ timeAgo(post.report.updatedAt) }}
              </time>
            </div>
            <p class="report__advice">{{ reportMeta.advice }}</p>
            <div class="report__foot">
              <span>{{ post.report.confirmations.length }} confirmaciones de la comunidad</span>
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

          <div class="entry__actions">
            <button
              type="button"
              class="act act--useful"
              :class="{ 'is-on': usefuled }"
              :aria-pressed="usefuled"
              :disabled="post.authorId === social.me.id"
              :title="post.authorId === social.me.id ? 'No puedes marcar tu propia entrada' : 'Aporta algo útil'"
              @click="toggleUseful"
            >
              <Lightbulb aria-hidden="true" />
              {{ post.useful.length }} útiles
            </button>
            <a class="act" :href="`#conversacion`">
              <MessageCircle aria-hidden="true" />
              {{ post.comments.length }} comentarios
            </a>
            <button type="button" class="act" :class="{ 'is-on': saved }" :aria-pressed="saved" @click="toggleSave">
              <Bookmark aria-hidden="true" />
              {{ saved ? 'Guardada' : 'Guardar' }}
            </button>
            <button type="button" class="act" @click="share">
              <Share2 aria-hidden="true" />
              Compartir
            </button>
            <template v-if="isMine">
              <button
                type="button"
                class="act"
                :aria-pressed="editing"
                @click="editing ? cancelEdit() : startEdit()"
              >
                <Pencil aria-hidden="true" />
                {{ editing ? 'Cancelar edición' : 'Editar' }}
              </button>
              <button
                type="button"
                class="act act--danger"
                :class="{ 'is-armed': confirmDelete }"
                @click="onDelete"
              >
                <Trash2 aria-hidden="true" />
                {{ confirmDelete ? '¿Seguro? Borrar' : 'Borrar' }}
              </button>
            </template>
            <button
              v-else-if="!editing"
              type="button"
              class="act"
              :aria-expanded="reportOpen"
              @click="reportOpen = !reportOpen"
            >
              <Flag aria-hidden="true" />
              Reportar
            </button>
          </div>

          <div
            v-if="reportOpen && !isMine"
            class="entry__report"
            role="group"
            aria-label="Motivo de la denuncia"
          >
            <p class="entry__report-kicker">¿Por qué la reportas?</p>
            <div class="entry__report-reasons">
              <button
                v-for="reason in REPORT_REASONS"
                :key="reason"
                type="button"
                class="btn btn--ghost btn--sm"
                @click="sendReport(reason)"
              >
                {{ reason }}
              </button>
            </div>
            <button type="button" class="entry__report-cancel" @click="reportOpen = false">
              Cancelar
            </button>
          </div>

          <form v-if="editing" class="entry__edit" @submit.prevent="saveEdit">
            <p class="entry__edit-kicker">Editando tu entrada</p>

            <label class="entry__edit-field">
              <span>Titular</span>
              <input v-model="editForm.title" type="text" maxlength="120" autocomplete="off" />
            </label>

            <label class="entry__edit-field">
              <span>Relato</span>
              <textarea v-model="editForm.body" rows="5" maxlength="1200" />
            </label>

            <label class="entry__edit-field">
              <span>Etiquetas <small>separadas por coma, hasta 6</small></span>
              <input v-model="editForm.tags" type="text" maxlength="120" autocomplete="off" />
            </label>

            <fieldset class="entry__edit-field entry__edit-visibility">
              <legend>Quién puede verla</legend>
              <label :class="{ 'is-active': editForm.visibility === 'publico' }">
                <input v-model="editForm.visibility" type="radio" value="publico" />
                Público
              </label>
              <label :class="{ 'is-active': editForm.visibility === 'seguidores' }">
                <input v-model="editForm.visibility" type="radio" value="seguidores" />
                Solo seguidores
              </label>
            </fieldset>

            <p v-if="editError" class="entry__edit-error" role="alert">{{ editError }}</p>

            <div class="entry__edit-actions">
              <button type="submit" class="btn btn--primary btn--sm">Guardar cambios</button>
              <button type="button" class="btn btn--sm entry__edit-cancel" @click="cancelEdit">
                Descartar
              </button>
            </div>
          </form>

          <p v-if="post.useful.length && !editing" class="entry__useful-who">
            <span class="entry__useful-faces" aria-hidden="true">
              <UserAvatar
                v-for="id in usefulWho.faces.slice(0, 5)"
                :key="id"
                :user="social.userById(id)"
                :size="22"
                :ring="false"
              />
            </span>
            <span>Le sirvió a <strong>{{ usefulWho.label }}</strong></span>
          </p>
        </header>

        <div v-if="post.photos.length" class="gallery" :class="{ 'gallery--one': post.photos.length === 1 }">
          <figure v-for="(photo, index) in post.photos" :key="photo.id" class="gallery__item">
            <!-- La primera foto es el destino del elemento compartido
                 tarjeta → ficha (misma semilla/foto que en el feed). -->
            <PostArt
              :seed="photo.seed"
              :category="post.category"
              :alt="photo.alt"
              :src="photo.src"
              :quiet="post.photos.length > 1"
              :style="
                index === 0
                  ? `view-transition-name: ${nombreTransicionPublicacion(post.id)}`
                  : undefined
              "
              v-bind="index === 0 ? { 'data-vt-destino': '' } : {}"
            />
            <figcaption>
              <span>{{ String(index + 1).padStart(2, '0') }}</span>
              {{ photo.alt }}
            </figcaption>
          </figure>
        </div>

        <div v-if="!editing" class="entry__body">
          <p>{{ post.body }}</p>

          <dl v-if="post.stats && post.type === 'salida'" class="entry__stats">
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
            <div>
              <dt>Ruta</dt>
              <dd class="entry__stats-route">{{ trail?.name ?? post.location }}</dd>
            </div>
          </dl>

          <ul v-if="post.tags.length" class="entry__tags">
            <li v-for="tag in post.tags" :key="tag">
              <RouterLink :to="{ path: '/explorar', query: { tag } }">#{{ tag }}</RouterLink>
            </li>
          </ul>
        </div>

        <section id="conversacion" class="comments" aria-labelledby="comments-title">
          <header class="comments__head">
            <h2 id="comments-title">Conversación</h2>
            <span>{{ post.comments.length }}</span>
            <div class="comments__sort" role="group" aria-label="Ordenar la conversación">
              <button
                type="button"
                :aria-pressed="commentSort === 'recientes'"
                :class="{ 'is-active': commentSort === 'recientes' }"
                @click="commentSort = 'recientes'"
              >
                Recientes
              </button>
              <button
                type="button"
                :aria-pressed="commentSort === 'mejores'"
                :class="{ 'is-active': commentSort === 'mejores' }"
                @click="commentSort = 'mejores'"
              >
                Mejores
              </button>
            </div>
          </header>

          <ul v-if="post.comments.length" class="comments__list">
            <li v-for="comment in sortedRoots" :key="comment.id" class="comments__item">
              <UserAvatar :user="social.userById(comment.authorId)" :size="32" />
              <div class="comments__thread">
                <p class="comments__meta">
                  <RouterLink :to="`/perfil/${social.userById(comment.authorId).handle}`">
                    {{ social.userById(comment.authorId).name }}
                  </RouterLink>
                  <time :datetime="comment.createdAt">{{ timeAgo(comment.createdAt) }}</time>
                </p>
                <form
                  v-if="editingComment?.id === comment.id"
                  class="comments__reply comments__edit"
                  @submit.prevent="saveEditComment(comment.id)"
                >
                  <label class="sr-only" :for="`edit-comment-${comment.id}`">Editar comentario</label>
                  <textarea
                    :id="`edit-comment-${comment.id}`"
                    v-model="editingComment!.body"
                    class="s-textarea"
                    rows="3"
                    maxlength="500"
                  />
                  <div class="comments__foot">
                    <span class="s-hint">{{ editingCommentLength }}/500 · mínimo 2</span>
                    <span class="comments__reply-btns">
                      <button type="button" class="btn btn--sm comments__cancel" @click="cancelEditComment">
                        Cancelar
                      </button>
                      <button type="submit" class="btn btn--primary btn--sm" :disabled="!canSaveEditedComment">
                        Guardar
                      </button>
                    </span>
                  </div>
                </form>
                <p v-else class="comments__body">{{ comment.body }}</p>

                <div v-if="editingComment?.id !== comment.id" class="comments__actions">
                  <button type="button" @click="startReply(comment)">Responder</button>
                  <button
                    v-if="comment.authorId === social.me.id"
                    type="button"
                    @click="startEditComment(comment)"
                  >
                    Editar
                  </button>
                  <button
                    v-if="comment.authorId === social.me.id"
                    type="button"
                    class="comments__danger"
                    :class="{ 'is-armed': armedComment === comment.id }"
                    @click="onDeleteComment(comment)"
                  >
                    {{ armedComment === comment.id ? '¿Seguro? Borrar' : 'Borrar' }}
                  </button>
                </div>

                <form
                  v-if="replyTo?.id === comment.id"
                  class="comments__reply"
                  @submit.prevent="submitReply"
                >
                  <label class="sr-only" :for="`reply-${comment.id}`">
                    Responder a {{ replyTo.name }}
                  </label>
                  <textarea
                    :id="`reply-${comment.id}`"
                    v-model="replyDraft"
                    class="s-textarea"
                    rows="2"
                    maxlength="500"
                    :placeholder="`Respondiendo a ${replyTo.name}…`"
                  />
                  <div class="comments__foot">
                    <span class="s-hint">{{ replyDraft.trim().length }}/500</span>
                    <span class="comments__reply-btns">
                      <button type="button" class="btn btn--sm comments__cancel" @click="cancelReply">
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        class="btn btn--primary btn--sm"
                        :disabled="replyDraft.trim().length < 2"
                      >
                        Responder
                      </button>
                    </span>
                  </div>
                </form>

                <ul v-if="repliesOf(post, comment.id).length" class="comments__replies">
                  <li v-for="reply in repliesOf(post, comment.id)" :key="reply.id">
                    <UserAvatar :user="social.userById(reply.authorId)" :size="26" />
                    <div class="comments__thread">
                      <p class="comments__meta">
                        <RouterLink :to="`/perfil/${social.userById(reply.authorId).handle}`">
                          {{ social.userById(reply.authorId).name }}
                        </RouterLink>
                        <time :datetime="reply.createdAt">{{ timeAgo(reply.createdAt) }}</time>
                      </p>
                      <form
                        v-if="editingComment?.id === reply.id"
                        class="comments__reply comments__edit"
                        @submit.prevent="saveEditComment(reply.id)"
                      >
                        <label class="sr-only" :for="`edit-comment-${reply.id}`">Editar comentario</label>
                        <textarea
                          :id="`edit-comment-${reply.id}`"
                          v-model="editingComment!.body"
                          class="s-textarea"
                          rows="3"
                          maxlength="500"
                        />
                        <div class="comments__foot">
                          <span class="s-hint">{{ editingCommentLength }}/500 · mínimo 2</span>
                          <span class="comments__reply-btns">
                            <button type="button" class="btn btn--sm comments__cancel" @click="cancelEditComment">
                              Cancelar
                            </button>
                            <button type="submit" class="btn btn--primary btn--sm" :disabled="!canSaveEditedComment">
                              Guardar
                            </button>
                          </span>
                        </div>
                      </form>
                      <p v-else class="comments__body">{{ reply.body }}</p>
                      <div v-if="editingComment?.id !== reply.id" class="comments__actions">
                        <button type="button" @click="startReply(reply)">Responder</button>
                        <button
                          v-if="reply.authorId === social.me.id"
                          type="button"
                          @click="startEditComment(reply)"
                        >
                          Editar
                        </button>
                        <button
                          v-if="reply.authorId === social.me.id"
                          type="button"
                          class="comments__danger"
                          :class="{ 'is-armed': armedComment === reply.id }"
                          @click="onDeleteComment(reply)"
                        >
                          {{ armedComment === reply.id ? '¿Seguro? Borrar' : 'Borrar' }}
                        </button>
                      </div>
                    </div>
                  </li>
                </ul>
              </div>
            </li>
          </ul>

          <p v-else class="comments__empty">Todavía nadie ha comentado. Abre la conversación.</p>

          <form class="comments__form" @submit.prevent="submitComment">
            <UserAvatar :user="social.me" :size="32" />
            <div class="comments__field">
              <label class="sr-only" for="comentario">Escribe un comentario</label>
              <textarea
                id="comentario"
                v-model="draft"
                class="s-textarea"
                rows="3"
                maxlength="500"
                placeholder="Aporta algo útil: estado del sendero, agua, acceso…"
              />
              <div class="comments__foot">
                <span class="s-hint">
                  {{ commentLength }}/500 ·
                  {{ commentLength >= 8 ? 'suma 5 huellas' : 'mínimo 8 letras para sumar' }}
                </span>
                <button type="submit" class="btn btn--primary btn--sm" :disabled="!canComment">
                  <Send aria-hidden="true" />
                  Comentar
                </button>
              </div>
            </div>
          </form>
        </section>
    </article>

    <p v-if="notice" class="s-toast" role="status">
      <BadgeCheck aria-hidden="true" />
      {{ notice }}
    </p>

    <template #rail>
      <template v-if="post">
        <section class="s-panel author" aria-labelledby="autor-title">
          <div class="author__head">
            <UserAvatar :user="author" :size="52" />
            <div>
              <h2 id="autor-title">{{ author.name }}</h2>
              <p>@{{ author.handle }}</p>
            </div>
            <RankBadge :rank="authorRank" size="md" />
          </div>
          <p class="author__bio">{{ author.bio }}</p>
          <RankProgress :huellas="author.huellas" :link="false" />
          <div class="author__stats">
            <span><strong>{{ author.stats.outings }}</strong> salidas</span>
            <span><strong>{{ formatNumber(Math.round(author.stats.distanceKm)) }}</strong> km</span>
            <span><strong>{{ formatNumber(author.stats.elevationGainM) }}</strong> m+</span>
          </div>
          <div class="author__actions">
            <RouterLink :to="`/perfil/${author.handle}`" class="btn btn--ghost btn--sm">
              Ver perfil
              <ArrowUpRight aria-hidden="true" />
            </RouterLink>
            <button
              v-if="author.id !== social.me.id"
              type="button"
              class="btn btn--primary btn--sm"
              @click="toggleFollow"
            >
              {{ following ? 'Siguiendo' : 'Seguir' }}
            </button>
          </div>
        </section>

        <section v-if="trail" class="s-panel s-panel--flush" aria-labelledby="ruta-title">
          <div class="s-panel__head">
            <h2 id="ruta-title" class="s-panel__title">
              <MapPin aria-hidden="true" />
              Ruta de la salida
            </h2>
            <RouterLink :to="`/rutas/${trail.slug}`" class="s-panel__link">Abrir</RouterLink>
          </div>
          <RouterLink :to="`/rutas/${trail.slug}`" class="trail">
            <span class="trail__art"><RouteArt :route="trail" quiet /></span>
            <span class="trail__body">
              <strong>{{ trail.name }}</strong>
              <small>
                {{ formatDecimal(trail.distanceKm) }} km · +{{ formatNumber(trail.elevationGainM) }} m ·
                {{ formatDuration(trail.durationMin) }}
              </small>
            </span>
          </RouterLink>
        </section>

        <section v-else-if="place" class="s-panel" aria-labelledby="lugar-title">
          <div class="s-panel__head">
            <h2 id="lugar-title" class="s-panel__title">
              <MapPin aria-hidden="true" />
              Lugar reportado
            </h2>
            <RouterLink to="/mapa" class="s-panel__link">Mapa</RouterLink>
          </div>
          <p class="place__name">{{ place.name }}</p>
          <p class="place__desc">{{ place.description }}</p>
          <dl class="place__stats">
            <div><dt>Distancia</dt><dd>{{ formatDecimal(place.distanceKm) }} km</dd></div>
            <div><dt>Desnivel</dt><dd>+{{ formatNumber(place.elevationGainM) }} m</dd></div>
          </dl>
        </section>

        <section class="s-panel" aria-labelledby="relacionadas">
          <div class="s-panel__head">
            <h2 id="relacionadas" class="s-panel__title">Otras voces</h2>
          </div>
          <ul class="related">
            <li v-for="item in related" :key="item.id">
              <RouterLink :to="`/comunidad/${item.id}`">
                <span class="related__art">
                  <PostArt
                    :seed="item.photos[0]?.seed ?? 7"
                    :category="item.category"
                    :alt="item.photos[0]?.alt ?? item.title"
                    :src="item.photos[0]?.src"
                    quiet
                  />
                </span>
                <span class="related__body">
                  <strong>{{ item.title }}</strong>
                  <small>{{ social.userById(item.authorId).name }} · {{ timeAgo(item.createdAt) }}</small>
                </span>
              </RouterLink>
            </li>
          </ul>
        </section>
      </template>
    </template>
  </SocialShell>
</template>

<style scoped>
.back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding-block: 6px;
  margin-top: -6px;
  margin-bottom: 10px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
  text-decoration: none;
}

.back svg {
  width: 14px;
  height: 14px;
}

.back:hover {
  color: var(--color-moss-dark);
}

.entry {
  padding: clamp(18px, 3vw, 30px);
  border: 1px solid var(--color-line);
  border-radius: 20px;
  background: var(--color-card);
  box-shadow: 0 22px 54px -46px rgba(35, 35, 35, 0.6);
}

.entry__head {
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.entry__author {
  display: flex;
  align-items: center;
  gap: 10px;
}

.entry__avatar {
  flex: none;
  border-radius: 999px;
}

.entry__who {
  flex: 1;
  min-width: 0;
}

.entry__who p {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-13);
  font-weight: 600;
}

.entry__who a {
  color: var(--color-ink);
  text-decoration: none;
}

.entry__who a:hover {
  color: var(--color-moss-dark);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.entry__who > span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.follow {
  height: 32px;
  padding: 0 13px;
  border: 1px solid var(--color-ink);
  border-radius: 999px;
  background: var(--color-ink);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-paper);
  transition: transform 0.16s var(--ease-out);
}

.follow:active {
  transform: scale(0.97);
}

.follow.is-on {
  border-color: var(--color-line-strong);
  background: transparent;
  color: var(--color-ink-soft);
}

.follow:hover {
  background: var(--color-moss-dark);
}

.follow.is-on:hover {
  border-color: var(--color-ink);
  background: var(--color-paper-2);
  color: var(--color-ink);
}

.entry__kicker {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.entry__kicker > span {
  display: inline-flex;
  align-items: center;
}

.entry__cat-icon svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.entry h1 {
  font-size: clamp(var(--fs-28), 5vw, var(--fs-56));
  line-height: 1.05;
  letter-spacing: -0.02em;
  text-wrap: balance;
}

.entry__where {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: var(--fs-13);
  color: var(--color-ink-mute);
}

.entry__where svg {
  width: 13px;
  height: 13px;
  color: var(--color-clay);
}

/* Reporte de estado: misma lectura que en el feed, con más aire. */
.report {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 13px 14px;
  border: 1px solid color-mix(in srgb, var(--rep) 34%, transparent);
  border-radius: 11px;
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
  gap: 6px;
  font-family: var(--font-mono);
  font-size: var(--fs-9);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink);
}

.report__seal svg {
  width: 15px;
  height: 15px;
}

.report__head time {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
  font-variant-numeric: tabular-nums;
}

.report__advice {
  font-size: var(--fs-13);
  line-height: 1.5;
  color: var(--color-ink-soft);
}

.report__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 7px;
  border-top: 1px dashed color-mix(in srgb, var(--rep) 26%, transparent);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.report__confirm {
  height: 27px;
  padding: 0 10px;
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

.entry__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 2px;
  padding-top: 12px;
  border-top: 1px solid color-mix(in srgb, var(--color-line) 65%, transparent);
}

.act {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 11px;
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

.act:not(:disabled):active {
  transform: scale(0.97);
}

.act svg {
  width: 15px;
  height: 15px;
}

.act:hover {
  background: var(--color-paper-2);
  color: var(--color-ink);
}

.act.is-on {
  background: color-mix(in srgb, var(--color-clay-soft) 55%, transparent);
  color: var(--color-clay-ink);
}

.act--useful.is-on {
  background: var(--color-reward-soft);
  color: var(--color-reward-ink);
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

.act--danger {
  color: var(--color-clay-ink);
}

.act--danger:hover {
  background: color-mix(in srgb, var(--color-clay-soft) 55%, transparent);
  color: var(--color-clay-ink);
}

.act--danger.is-armed {
  background: var(--color-amber);
  color: var(--color-inverse-ink);
}

.act--danger.is-armed:hover {
  background: var(--color-amber);
  color: var(--color-inverse-ink);
}

.entry__edit {
  display: flex;
  flex-direction: column;
  gap: 13px;
  margin-top: 16px;
  padding: 16px;
  border: 1px solid color-mix(in srgb, var(--color-river) 40%, var(--color-line));
  border-radius: 16px;
  background: color-mix(in srgb, var(--color-moss-soft) 26%, var(--color-card));
}

.entry__edit-kicker {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-river);
}

.entry__edit-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  border: 0;
}

.entry__edit-field > span,
.entry__edit-field legend {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.entry__edit-field > span small {
  font-weight: 400;
  text-transform: none;
  letter-spacing: 0;
}

.entry__edit-field input[type='text'],
.entry__edit-field textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--color-line-strong);
  border-radius: 11px;
  background: var(--color-card);
  color: var(--color-ink);
  font-family: inherit;
  font-size: var(--fs-16);
  line-height: 1.5;
}

@media (max-width: 899px) {
  .entry__edit-field input[type='text'],
  .entry__edit-field textarea {
    font-size: var(--fs-16);
  }
}

.entry__edit-field input[type='text']:focus-visible,
.entry__edit-field textarea:focus-visible {
  outline: 2px solid var(--color-river);
  outline-offset: 1px;
}

.entry__edit-visibility {
  flex-direction: row;
  flex-wrap: wrap;
  gap: 8px;
}

.entry__edit-visibility legend {
  width: 100%;
  margin-bottom: 6px;
}

.entry__edit-visibility label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 13px;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  background: var(--color-card);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
  cursor: pointer;
}

.entry__edit-visibility label.is-active {
  border-color: var(--color-river);
  background: color-mix(in srgb, var(--color-river) 12%, var(--color-card));
  color: var(--color-river);
}

.entry__edit-visibility input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.entry__edit-error {
  margin: 0;
  font-size: var(--fs-13);
  color: var(--color-clay-ink);
}

.entry__edit-actions {
  display: flex;
  gap: 8px;
  padding-top: 4px;
}

.entry__edit-cancel {
  border: 1px solid var(--color-line-strong);
  background: transparent;
  color: var(--color-ink);
}

.entry__hidden {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 0 14px;
  padding: 10px 13px;
  border: 1px solid color-mix(in srgb, var(--color-amber) 40%, transparent);
  border-radius: 12px;
  background: var(--color-amber-soft);
  font-size: var(--fs-13);
  line-height: 1.5;
  color: var(--color-amber-ink);
}

.entry__hidden svg {
  width: 15px;
  height: 15px;
  flex: none;
  margin-top: 1px;
}

.entry__hidden strong {
  font-weight: 700;
}

.entry__report {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
  padding: 14px 16px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-paper);
}

.entry__report-kicker {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.entry__report-reasons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.entry__report-cancel {
  align-self: flex-start;
  border: 1px solid var(--color-line-strong);
  background: transparent;
  color: var(--color-ink);
}

.entry__useful-who {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 14px 0 0;
  font-size: var(--fs-13);
  color: var(--color-ink-mute);
}

.entry__useful-who strong {
  color: var(--color-ink);
  font-weight: 600;
}

.entry__useful-faces {
  display: inline-flex;
}

.entry__useful-faces :deep(.avatar) {
  border: 2px solid var(--color-card);
  margin-left: -7px;
}

.entry__useful-faces :deep(.avatar:first-child) {
  margin-left: 0;
}

.gallery {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 18px;
}

.gallery--one {
  grid-template-columns: 1fr;
}

.gallery__item {
  margin: 0;
  overflow: hidden;
  border-radius: 13px;
  background: var(--color-paper-2);
}

.gallery--one .gallery__item {
  border-radius: 16px;
}

.gallery__item :deep(.post-art) {
  aspect-ratio: 16 / 10;
}

.gallery--one .gallery__item :deep(.post-art) {
  aspect-ratio: 16 / 9;
}

.gallery__item figcaption {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 11px;
  font-size: var(--fs-11);
  line-height: 1.4;
  color: var(--color-ink-mute);
}

.gallery__item figcaption span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-moss-dark);
}

.entry__body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 18px;
}

.entry__body > p {
  max-width: 68ch;
  font-size: var(--fs-16);
  line-height: 1.75;
  color: var(--color-ink-soft);
  white-space: pre-line;
}

.entry__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2px;
  margin: 0;
  padding: 13px 0;
  border-top: 1px solid var(--color-line);
  border-bottom: 1px solid var(--color-line);
}

.entry__stats div {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-right: 10px;
}

.entry__stats div + div {
  padding-left: 12px;
  border-left: 1px solid color-mix(in srgb, var(--color-line) 60%, transparent);
}

.entry__stats dt {
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.entry__stats dt svg {
  width: 11px;
  height: 11px;
}

.entry__stats dd {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.entry__stats-route {
  overflow: hidden;
  font-family: var(--font-sans) !important;
  font-size: var(--fs-11) !important;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.entry__tags li {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-river-ink);
}

.entry__tags a {
  color: inherit;
  text-decoration: none;
}

.entry__tags a:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.comments {
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--color-line);
  scroll-margin-top: 90px;
}

.comments__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 12px;
}

.comments__head h2 {
  font-size: var(--fs-22);
  letter-spacing: -0.02em;
}

.comments__head span {
  display: grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--color-paper-2);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.comments__list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0 0 16px;
  padding: 0;
  list-style: none;
}

.comments__list > li {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.comments__thread {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.comments__sort {
  display: inline-flex;
  gap: 2px;
  margin-left: auto;
  padding: 2px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-paper-2);
}

.comments__sort button {
  height: 22px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
  cursor: pointer;
  transition:
    background 0.14s ease,
    color 0.14s ease;
}

.comments__sort button:hover {
  color: var(--color-ink);
}

.comments__sort button.is-active {
  background: var(--color-card);
  color: var(--color-ink);
  box-shadow: 0 2px 6px -2px rgba(35, 35, 35, 0.2);
}

.comments__actions {
  display: flex;
  gap: 12px;
}

.comments__actions button {
  padding: 0;
  border: 0;
  background: none;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
  cursor: pointer;
  transition: color 0.14s ease;
}

.comments__actions button:hover {
  color: var(--color-ink);
}

.comments__actions .comments__danger.is-armed {
  color: var(--color-amber-ink);
}

.comments__replies {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 10px 0 2px;
  padding: 10px 0 0 12px;
  border-left: 2px solid var(--color-line);
  list-style: none;
}

.comments__replies li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.comments__reply {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
  padding: 10px 12px;
  border: 1px solid var(--color-line);
  border-radius: 12px;
  background: var(--color-paper);
}

.comments__reply .s-textarea {
  width: 100%;
  min-height: 52px;
  padding: 0;
  border: 0;
  background: transparent;
}

.comments__reply-btns {
  display: inline-flex;
  gap: 8px;
}

.comments__cancel {
  border: 1px solid var(--color-line-strong);
  background: transparent;
  color: var(--color-ink);
}

.comments__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  margin-bottom: 2px;
}

.comments__meta a {
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink);
  text-decoration: none;
}

.comments__meta a:hover {
  color: var(--color-moss-dark);
}

.comments__meta time {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.comments__body {
  max-width: 62ch;
  font-size: var(--fs-13);
  line-height: 1.55;
  color: var(--color-ink-soft);
}

.comments__empty {
  margin-bottom: 14px;
  font-size: var(--fs-13);
  color: var(--color-ink-mute);
}

.comments__form {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding-top: 14px;
  border-top: 1px dashed var(--color-line);
}

.comments__field {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.comments__field .s-textarea {
  min-height: 74px;
  font-size: var(--fs-13);
}

@media (max-width: 899px) {
  .comments__field .s-textarea {
    font-size: var(--fs-16);
  }
}

.comments__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.comments__foot .btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.author {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.author__head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.author__head div {
  flex: 1;
  min-width: 0;
}

.author__head h2 {
  overflow: hidden;
  font-family: var(--font-sans);
  font-size: var(--fs-13);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.author__head p {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.author__bio {
  font-size: var(--fs-11);
  line-height: 1.55;
  color: var(--color-ink-mute);
}

.author__stats {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  padding-top: 10px;
  border-top: 1px dashed var(--color-line);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.author__stats strong {
  font-size: var(--fs-11);
  color: var(--color-ink);
}

.author__actions {
  display: flex;
  gap: 6px;
}

.author__actions .btn {
  flex: 1;
  padding: 0 10px;
}

.trail {
  display: block;
  text-decoration: none;
}

.trail__art {
  display: block;
  height: 118px;
  overflow: hidden;
}

.trail__art :deep(.art) {
  transition: transform 0.25s var(--ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .trail:hover .trail__art :deep(.art) {
    transform: scale(1.03);
  }
}

@media (prefers-reduced-motion: reduce) {
  .follow:active,
  .act:not(:disabled):active,
  .trail:hover .trail__art :deep(.art) {
    transform: none;
  }
}

.trail__body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 11px 14px 14px;
}

.trail__body strong {
  font-size: var(--fs-13);
  color: var(--color-ink);
}

.trail__body small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.trail:hover strong {
  color: var(--color-moss-dark);
}

.place__name {
  font-family: var(--font-display);
  font-size: var(--fs-18);
  line-height: 1.15;
}

.place__desc {
  margin-top: 5px;
  font-size: var(--fs-11);
  line-height: 1.55;
  color: var(--color-ink-mute);
}

.place__stats {
  display: flex;
  gap: 14px;
  margin: 10px 0 0;
  padding-top: 10px;
  border-top: 1px dashed var(--color-line);
}

.place__stats dt {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.place__stats dd {
  margin: 2px 0 0;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink);
}

.related {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.related a {
  display: flex;
  align-items: center;
  gap: 9px;
  text-decoration: none;
}

.related__art {
  display: block;
  width: 48px;
  height: 44px;
  flex: none;
  overflow: hidden;
  border-radius: 7px;
}

.related__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.related__body strong {
  display: -webkit-box;
  overflow: hidden;
  font-size: var(--fs-11);
  font-weight: 600;
  line-height: 1.35;
  color: var(--color-ink);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.related__body small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.related a:hover strong {
  color: var(--color-moss-dark);
}

@media (max-width: 560px) {
  .entry {
    padding: 17px 14px;
    border-radius: 16px;
  }

  .gallery {
    grid-template-columns: 1fr;
  }

  .gallery__item :deep(.post-art),
  .gallery--one .gallery__item :deep(.post-art) {
    aspect-ratio: 4 / 3;
  }

  .entry__stats {
    grid-template-columns: 1fr 1fr;
    gap: 10px 0;
  }

  .entry__stats div:nth-child(3) {
    padding-left: 0;
    border-left: 0;
  }

  .comments__form > :deep(.avatar) {
    display: none;
  }

  .comments__foot {
    flex-wrap: wrap;
  }
}

/* --- Aviso de salida en área protegida --- */
.park {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 14px 0 4px;
  padding: 12px 14px;
  border: 1px solid color-mix(in srgb, var(--color-moss) 32%, var(--color-line));
  border-radius: 12px;
  background: color-mix(in srgb, var(--color-moss-soft) 34%, var(--color-card));
}

.park__head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.park__seal {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-card) 64%, transparent);
  color: var(--color-moss-dark);
}

.park__seal svg {
  width: 15px;
  height: 15px;
}

.park__head > div {
  flex: 1;
  min-width: 0;
}

.park__kicker {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.park__head h2 {
  margin-top: 1px;
  font-size: var(--fs-13);
  line-height: 1.2;
  letter-spacing: -0.01em;
  color: var(--color-ink);
}

.park__text {
  font-size: var(--fs-11);
  line-height: 1.55;
  color: var(--color-ink-soft);
}

.park__text strong {
  color: var(--color-ink);
}

.park__link {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  width: fit-content;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
  text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, var(--color-moss) 40%, transparent);
}

.park__link svg {
  width: 11px;
  height: 11px;
}

.park__link:hover {
  border-color: var(--color-moss);
  color: var(--color-ink);
}

@media (max-width: 520px) {
  .park__head {
    flex-wrap: wrap;
  }
}
</style>
