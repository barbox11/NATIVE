<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Camera,
  Check,
  CircleQuestionMark,
  Footprints,
  Globe,
  Info,
  Lock,
  MapPin,
  Pencil,
  Send,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  X,
} from '@lucide/vue'
import RankProgress from '@/components/social/RankProgress.vue'
import SocialShell from '@/components/social/SocialShell.vue'
import UserAvatar from '@/components/social/UserAvatar.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { CATEGORY_META } from '@/data/categories'
import { PLACES } from '@/data/places'
import { protectedAreaById } from '@/data/protected-areas'
import { rankFor } from '@/data/ranks'
import { REPORT_SEVERITY_LABEL, REPORT_STATUSES, reportStatusById } from '@/data/reports'
import { ROUTES } from '@/data/routes'
import { scorePost } from '@/lib/points'
import { useGuidesStore } from '@/stores/guides'
import { useSocialStore } from '@/stores/social'
import { formatDecimal, formatNumber } from '@/utils/format'
import { compressImage, randomSeed } from '@/utils/image'
import type { PostPhoto, PostType, ReportStatusId } from '@/types/social'

const social = useSocialStore()
const guides = useGuidesStore()
const route = useRoute()
const router = useRouter()

usePageMeta(() => ({
  title: 'Publicar en la comunidad',
  description:
    'Registra una salida, un hallazgo o una nota de campo en Santa Rosa de Cabal. La ruta aporta los datos y tú pones el relato.',
}))

const type = ref<PostType>('salida')
const routeId = ref(ROUTES[0]?.id ?? '')
const placeId = ref(PLACES[0]?.id ?? '')
const linkTarget = ref<'ninguno' | 'ruta' | 'lugar'>('ninguno')
const reportStatus = ref<ReportStatusId>('crecido')
const title = ref('')
const body = ref('')
const visibility = ref<'publico' | 'seguidores'>('publico')
const photos = ref<PostPhoto[]>([])
const error = ref('')
const uploading = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const TYPES: Array<{ id: PostType; label: string; desc: string; icon: typeof Footprints }> = [
  {
    id: 'salida',
    label: 'Salida',
    desc: 'Una ruta recorrida, con sus datos.',
    icon: Footprints,
  },
  {
    id: 'hallazgo',
    label: 'Hallazgo',
    desc: 'Un cambio, un lugar o un arreglo.',
    icon: MapPin,
  },
  {
    id: 'reporte',
    label: 'Reporte',
    desc: 'El estado del camino, con fecha.',
    icon: TriangleAlert,
  },
  {
    id: 'pregunta',
    label: 'Pregunta',
    desc: 'Algo que la comunidad puede responder.',
    icon: CircleQuestionMark,
  },
  {
    id: 'nota',
    label: 'Nota de campo',
    desc: 'Una observación sin salida.',
    icon: Pencil,
  },
]

/* ---------------- Borrador local ----------------
   Salir del compositor no debe perder el texto: cada cambio se guarda
   solo en este dispositivo (`native:borrador`), con una pausa de 800 ms
   para no escribir en cada tecla. Al publicar se borra; al entrar con
   un borrador guardado, el formulario se rellena y se avisa. */
const DRAFT_KEY = 'native:borrador'
const DRAFT_SAVE_DELAY = 800

interface ComposeDraft {
  type: PostType
  title: string
  body: string
  routeId: string
  placeId: string
  linkTarget: 'ninguno' | 'ruta' | 'lugar'
  reportStatus: ReportStatusId
  visibility: 'publico' | 'seguidores'
  photos: PostPhoto[]
  savedAt: string
}

const POST_TYPES: PostType[] = ['salida', 'hallazgo', 'reporte', 'pregunta', 'nota']
const LINK_TARGETS = ['ninguno', 'ruta', 'lugar'] as const

/** Aviso visible solo cuando el borrador venía de una visita anterior. */
const restoredDraft = ref(false)
let draftTimer = 0
/** Tras publicar: el guardado automático no debe resucitar el borrador. */
let draftDiscarded = false

function currentDraft(): ComposeDraft {
  return {
    type: type.value,
    title: title.value,
    body: body.value,
    routeId: routeId.value,
    placeId: placeId.value,
    linkTarget: linkTarget.value,
    reportStatus: reportStatus.value,
    visibility: visibility.value,
    photos: photos.value,
    savedAt: new Date().toISOString(),
  }
}

/** Sin titular, sin relato y sin fotos no hay nada que merezca guardarse. */
function draftIsMeaningful(draft: ComposeDraft): boolean {
  return draft.title.trim() !== '' || draft.body.trim() !== '' || draft.photos.length > 0
}

function removeDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* Sin almacenamiento disponible la sesión sigue: simplemente no hay borrador. */
  }
}

function writeDraft(draft: ComposeDraft) {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    return
  } catch {
    /* Cuota llena (suele ser por las fotos en base64): se reintenta sin
       fotos para no perder al menos el texto. */
  }
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, photos: [] }))
  } catch {
    /* Ni el texto cabe: la sesión sigue funcionando en memoria. */
  }
}

function saveDraft() {
  if (draftDiscarded) {
    removeDraft()
    return
  }
  const draft = currentDraft()
  if (!draftIsMeaningful(draft)) {
    removeDraft()
    restoredDraft.value = false
    return
  }
  writeDraft(draft)
}

function loadDraft(): boolean {
  let parsed: Partial<ComposeDraft> | null = null
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY)
    if (!raw) return false
    parsed = JSON.parse(raw) as Partial<ComposeDraft>
  } catch {
    return false
  }
  if (!parsed || typeof parsed !== 'object') return false

  /* Cada campo se valida por su cuenta: un dato raro se descarta sin
     perder el resto del borrador. */
  if (parsed.type && POST_TYPES.includes(parsed.type)) type.value = parsed.type
  if (typeof parsed.title === 'string') title.value = parsed.title.slice(0, 120)
  if (typeof parsed.body === 'string') body.value = parsed.body.slice(0, 1200)
  if (parsed.routeId && ROUTES.some((item) => item.id === parsed.routeId)) {
    routeId.value = parsed.routeId
  }
  if (parsed.placeId && PLACES.some((item) => item.id === parsed.placeId)) {
    placeId.value = parsed.placeId
  }
  if (parsed.linkTarget && LINK_TARGETS.includes(parsed.linkTarget)) {
    linkTarget.value = parsed.linkTarget
  }
  if (
    parsed.reportStatus &&
    REPORT_STATUSES.some((item) => item.id === parsed.reportStatus)
  ) {
    reportStatus.value = parsed.reportStatus
  }
  if (parsed.visibility === 'seguidores' || parsed.visibility === 'publico') {
    visibility.value = parsed.visibility
  }
  if (Array.isArray(parsed.photos)) {
    photos.value = parsed.photos
      .filter(
        (photo): photo is PostPhoto =>
          Boolean(photo) &&
          typeof photo === 'object' &&
          typeof (photo as PostPhoto).id === 'string',
      )
      .map((photo) => ({
        id: photo.id,
        alt: typeof photo.alt === 'string' ? photo.alt : 'Foto de campo en Santa Rosa de Cabal',
        ...(typeof photo.src === 'string' ? { src: photo.src } : {}),
        seed: typeof photo.seed === 'number' ? photo.seed : 0,
      }))
      .slice(0, 5)
  }

  return restoredDraft.value = draftIsMeaningful(currentDraft())
}

/** «Borrar borrador»: limpia el almacén y devuelve el formulario a cero. */
function discardDraft() {
  window.clearTimeout(draftTimer)
  removeDraft()
  restoredDraft.value = false
  error.value = ''
  type.value = 'salida'
  routeId.value = ROUTES[0]?.id ?? ''
  placeId.value = PLACES[0]?.id ?? ''
  linkTarget.value = 'ninguno'
  reportStatus.value = 'crecido'
  title.value = ''
  body.value = ''
  visibility.value = 'publico'
  photos.value = []
  /* Si se llegó desde «Publicar sobre esta ruta» o «Proponer un lugar»,
     ese contexto explícito se mantiene tras descartar el texto viejo. */
  applyQueryContext()
}

watch(
  [type, title, body, routeId, placeId, linkTarget, reportStatus, visibility, photos],
  () => {
    window.clearTimeout(draftTimer)
    draftTimer = window.setTimeout(saveDraft, DRAFT_SAVE_DELAY)
  },
  { deep: true },
)

/* Si la persona sale antes de que venza la pausa, el último cambio se
   escribe al desmontar en lugar de perderse. */
onBeforeUnmount(() => {
  window.clearTimeout(draftTimer)
  saveDraft()
})

loadDraft()

const maxPhotos = computed(() => (social.myRank.index >= 2 ? 5 : 1))
const selectedRoute = computed(() => {
  if (
    type.value === 'salida' ||
    ((type.value === 'nota' || type.value === 'pregunta') && linkTarget.value === 'ruta')
  ) {
    return ROUTES.find((item) => item.id === routeId.value)
  }
  return undefined
})
const selectedPlace = computed(() => {
  if (
    type.value === 'hallazgo' ||
    type.value === 'reporte' ||
    ((type.value === 'nota' || type.value === 'pregunta') && linkTarget.value === 'lugar')
  ) {
    return PLACES.find((item) => item.id === placeId.value)
  }
  return undefined
})
const linkedCategory = computed(() => {
  const category = selectedRoute.value?.category ?? selectedPlace.value?.category
  return category ? CATEGORY_META[category] : undefined
})
const reportMeta = computed(() =>
  type.value === 'reporte' ? reportStatusById(reportStatus.value) : undefined,
)

/** Solo las salidas dentro de un área protegida exigen aval de guía. */
const parkArea = computed(() =>
  type.value === 'salida' ? protectedAreaById(selectedRoute.value?.protectedAreaId) : undefined,
)

const parkApproved = computed(() =>
  parkArea.value ? guides.canPublishFor(parkArea.value.id) : true,
)

const parkGuideName = computed(() => guides.application.legalName.trim())

const isNewRoute = computed(
  () =>
    Boolean(selectedRoute.value) &&
    !social.myPosts.some((post) => post.routeId === selectedRoute.value?.id),
)

const score = computed(() =>
  scorePost({
    type: type.value,
    distanceKm: selectedRoute.value?.distanceKm ?? selectedPlace.value?.distanceKm,
    elevationGainM:
      selectedRoute.value?.elevationGainM ?? selectedPlace.value?.elevationGainM,
    body: body.value,
    photos: photos.value.length,
    isNewRoute: isNewRoute.value,
    dailyCount: social.dailyPosts,
  }),
)

const projectedHuellas = computed(() => social.me.huellas + score.value.total)
const projectedRank = computed(() => rankFor(projectedHuellas.value))
const rankChanges = computed(() => projectedRank.value.id !== social.myRank.id)

const canSubmit = computed(
  () =>
    title.value.trim().length >= 6 &&
    body.value.trim().length >= 20 &&
    (type.value !== 'salida' || Boolean(selectedRoute.value)) &&
    (type.value !== 'hallazgo' || Boolean(selectedPlace.value)) &&
    (type.value !== 'reporte' || Boolean(selectedPlace.value) || Boolean(selectedRoute.value)) &&
    parkApproved.value &&
    !uploading.value,
)

/** Explica por qué el botón está apagado: un disabled mudo no dice nada. */
const missingHint = computed(() => {
  if (uploading.value) return ''
  if (!parkApproved.value && parkArea.value) {
    return `Esta salida entra a ${parkArea.value.name}. Necesitas un aval de guía aprobado y vigente para publicarla.`
  }
  const missingTitle = 6 - title.value.trim().length
  if (missingTitle > 0) {
    return `Faltan ${missingTitle} ${missingTitle === 1 ? 'carácter' : 'caracteres'} en el titular.`
  }
  const missingBody = 20 - body.value.trim().length
  if (missingBody > 0) {
    return `Faltan ${missingBody} ${missingBody === 1 ? 'carácter' : 'caracteres'} en el relato.`
  }
  return ''
})

const photoHint = computed(() =>
  photos.value.length >= maxPhotos.value
    ? `Llegaste al máximo de ${maxPhotos.value} fotos de tu rango.`
    : `Hasta ${maxPhotos.value} fotos en tu rango actual.`,
)

function setType(next: PostType) {
  type.value = next
  error.value = ''
}

/* Enlaces profundos: ?proponer=1 («Proponer un lugar» del mapa) abre el
   compositor en modo hallazgo; ?ruta=slug («Publicar sobre esta ruta» de
   la ficha) preselecciona esa ruta como contexto de la salida. Es un
   contexto explícito: manda sobre el borrador restaurado, pero no toca
   su texto. Se reaplica al descartar el borrador para no perderlo. */
function applyQueryContext() {
  if (route.query.proponer) setType('hallazgo')
  const slug = String(route.query.ruta ?? '')
  if (!slug) return
  const found = ROUTES.find((item) => item.slug === slug || item.id === slug)
  if (found) {
    routeId.value = found.id
    linkTarget.value = 'ruta'
    setType('salida')
  }
}

onMounted(() => {
  applyQueryContext()
})

function pickPhotos() {
  fileInput.value?.click()
}

async function onFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length || uploading.value) return

  uploading.value = true
  error.value = ''

  for (const file of files) {
    if (photos.value.length >= maxPhotos.value) {
      error.value = `Tu rango permite ${maxPhotos.value} fotos por entrada.`
      break
    }
    try {
      const src = await compressImage(file)
      photos.value.push({
        id: `ph-${Date.now()}-${photos.value.length}`,
        alt: title.value.trim() || 'Foto de campo en Santa Rosa de Cabal',
        src,
        seed: randomSeed(),
      })
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'No pudimos procesar la imagen.'
    }
  }

  uploading.value = false
}

function removePhoto(index: number) {
  photos.value.splice(index, 1)
}

function submit() {
  error.value = ''
  if (!canSubmit.value) {
    error.value = parkArea.value && !parkApproved.value
      ? 'Sin aval de guía vigente no se puede publicar una salida en el parque.'
      : 'Completa el titular, el relato y el lugar o la ruta antes de publicar.'
    return
  }

  const result = social.addPost({
    type: type.value,
    title: title.value,
    body: body.value,
    routeId: selectedRoute.value?.id,
    placeId: selectedPlace.value?.id,
    photos: photos.value,
    visibility: visibility.value,
    reportStatus: type.value === 'reporte' ? reportStatus.value : undefined,
    protectedAreaId: parkArea.value?.id,
    guide:
      parkArea.value && parkApproved.value
        ? {
            name: parkGuideName.value || social.me.name,
            credentialId: guides.application.id,
            kind: guides.application.kind,
          }
        : undefined,
  })

  /* Publicada: el borrador ya cumplió. Se apaga el guardado automático
     antes de salir para que el desmontaje no lo vuelva a escribir. */
  draftDiscarded = true
  window.clearTimeout(draftTimer)
  removeDraft()
  restoredDraft.value = false

  router.push(`/comunidad/${result.post.id}`)
}
</script>

<template>
  <SocialShell>
    <header class="s-page-head">
      <div class="s-page-head__row">
        <h1>Deja constancia del camino.</h1>
        <span class="s-stamp">Registro<br />de campo<br />NATIVE</span>
      </div>
      <p class="s-page-head__lede">
        La ruta pone los datos y tú pones el relato. Todo lo que publiques queda atado a un
        lugar real del territorio y suma huellas para tu rango.
      </p>
    </header>

    <form class="compose" @submit.prevent="submit">
      <div v-if="restoredDraft" class="draft-banner" role="status">
        <p>
          <strong>Tienes un borrador sin publicar.</strong>
          Lo recuperamos tal como lo dejaste; sigue guardándose solo en este dispositivo.
        </p>
        <button type="button" class="btn btn--ghost btn--sm" @click="discardDraft">
          Borrar borrador
        </button>
      </div>

      <fieldset class="compose__types">
        <legend class="sr-only">Tipo de entrada</legend>
        <button
          v-for="option in TYPES"
          :key="option.id"
          type="button"
          class="type"
          :class="{ 'is-active': type === option.id }"
          :aria-pressed="type === option.id"
          @click="setType(option.id)"
        >
          <component :is="option.icon" aria-hidden="true" />
          <span>
            <strong>{{ option.label }}</strong>
            <small>{{ option.desc }}</small>
          </span>
        </button>
      </fieldset>

      <div class="compose__grid">
        <div class="compose__main">
          <div v-if="type === 'salida'" class="s-field">
            <label for="ruta">Ruta recorrida</label>
            <select id="ruta" v-model="routeId" class="s-select">
              <option v-for="route in ROUTES" :key="route.id" :value="route.id">
                {{ route.name }} · {{ formatDecimal(route.distanceKm) }} km
              </option>
            </select>
            <p class="s-hint">
              Los kilómetros, el desnivel y la duración salen de la ficha. No se inventan.
            </p>
          </div>

          <div v-else-if="type === 'hallazgo' || type === 'reporte'" class="s-field">
            <label for="lugar">
              {{ type === 'reporte' ? '¿Dónde está el problema?' : 'Lugar del hallazgo' }}
            </label>
            <select id="lugar" v-model="placeId" class="s-select">
              <option v-for="place in PLACES" :key="place.id" :value="place.id">
                {{ place.name }}
              </option>
            </select>
            <p class="s-hint">
              {{
                type === 'reporte'
                  ? 'Un reporte vale por la fecha y el lugar exacto. La comunidad puede confirmarlo.'
                  : 'Cuenta qué cambió: un paso reparado, una fuente seca, un lugar nuevo.'
              }}
            </p>
          </div>

          <fieldset v-if="type === 'reporte'" class="s-field report-picker">
            <legend class="s-label">Estado del camino</legend>
            <div class="report-picker__grid" role="group" aria-label="Estado del camino">
              <button
                v-for="status in REPORT_STATUSES"
                :key="status.id"
                type="button"
                class="report-picker__option"
                :class="{ 'is-active': reportStatus === status.id }"
                :style="{ '--rep': status.color }"
                :aria-pressed="reportStatus === status.id"
                @click="reportStatus = status.id"
              >
                <span class="report-picker__dot" aria-hidden="true" />
                <span>
                  <strong>{{ status.label }}</strong>
                  <small>{{ REPORT_SEVERITY_LABEL[status.severity] }}</small>
                </span>
              </button>
            </div>
            <p v-if="reportMeta" class="s-hint report-picker__advice">
              <TriangleAlert v-if="reportMeta.severity !== 'info'" aria-hidden="true" />
              {{ reportMeta.advice }}
            </p>
          </fieldset>

          <div v-else-if="type === 'nota' || type === 'pregunta'" class="s-field">
            <span class="s-label">
              {{
                type === 'pregunta'
                  ? '¿Quieres atar la pregunta a un lugar?'
                  : '¿Quieres atar la nota a un lugar?'
              }}
            </span>
            <div class="segmented" role="group" aria-label="Lugar de la entrada">
              <button
                type="button"
                :class="{ 'is-active': linkTarget === 'ninguno' }"
                :aria-pressed="linkTarget === 'ninguno'"
                @click="linkTarget = 'ninguno'"
              >
                Sin lugar
              </button>
              <button
                type="button"
                :class="{ 'is-active': linkTarget === 'ruta' }"
                :aria-pressed="linkTarget === 'ruta'"
                @click="linkTarget = 'ruta'"
              >
                Una ruta
              </button>
              <button
                type="button"
                :class="{ 'is-active': linkTarget === 'lugar' }"
                :aria-pressed="linkTarget === 'lugar'"
                @click="linkTarget = 'lugar'"
              >
                Un lugar
              </button>
            </div>
            <select v-if="linkTarget === 'ruta'" v-model="routeId" class="s-select" aria-label="Ruta de la entrada">
              <option v-for="route in ROUTES" :key="route.id" :value="route.id">
                {{ route.name }}
              </option>
            </select>
            <select v-if="linkTarget === 'lugar'" v-model="placeId" class="s-select" aria-label="Lugar de la entrada">
              <option v-for="place in PLACES" :key="place.id" :value="place.id">
                {{ place.name }}
              </option>
            </select>
          </div>

          <p v-if="linkedCategory" class="context">
            <span :style="{ background: linkedCategory.color }" aria-hidden="true" />
            {{ linkedCategory.short }}
            <template v-if="selectedRoute">
              · {{ formatDecimal(selectedRoute.distanceKm) }} km · +{{
                formatNumber(selectedRoute.elevationGainM)
              }}
              m
            </template>
            <template v-else-if="selectedPlace">
              · {{ formatDecimal(selectedPlace.distanceKm) }} km · +{{
                formatNumber(selectedPlace.elevationGainM)
              }}
              m
            </template>
            <span v-if="isNewRoute" class="context__new">Ruta nueva para ti · +30</span>
          </p>

          <p
            v-if="reportMeta"
            class="context context--report"
            :style="{ '--rep': reportMeta.color }"
          >
            <span :style="{ background: reportMeta.color }" aria-hidden="true" />
            {{ reportMeta.label }} · {{ REPORT_SEVERITY_LABEL[reportMeta.severity] }}
          </p>

          <section v-if="parkArea" class="park-gate" :class="{ 'is-ok': parkApproved }">
            <div class="park-gate__head">
              <span class="park-gate__icon" aria-hidden="true"><ShieldCheck /></span>
              <div>
                <p class="park-gate__kicker">Área protegida · Ingreso regulado</p>
                <h2 class="park-gate__title">{{ parkArea.name }}</h2>
              </div>
              <span class="park-gate__status" :class="{ 'is-pending': !parkApproved }">
                {{ parkApproved ? 'Aval vigente' : 'Aval pendiente' }}
              </span>
            </div>

            <p class="park-gate__text">
              <template v-if="parkApproved">
                Tu aval está aprobado para este parque. La entrada mostrará tu nombre y el
                número de radicado. El registro y el cupo se siguen tramitando con
                {{ parkArea.authority }}.
              </template>
              <template v-else>
                Publicar una salida aquí exige un guía u operador con aval vigente del parque.
                El aval es una revisión de demostración en este dispositivo: no reemplaza el
                permiso oficial de {{ parkArea.authority }}.
              </template>
            </p>

            <div class="park-gate__actions">
              <RouterLink to="/aval" class="btn btn--primary btn--sm">
                <ShieldCheck aria-hidden="true" />
                {{ parkApproved ? 'Revisar mi aval' : 'Solicitar aval de guía' }}
              </RouterLink>
              <span class="park-gate__rule">
                Registro previo {{ parkArea.bookingLeadDays }} días · cupo {{ parkArea.maxGroupSize }}
              </span>
            </div>

            <p v-if="!parkApproved" class="park-gate__warn">
              <TriangleAlert aria-hidden="true" />
              Mientras no haya aval, el botón de publicar queda bloqueado para las salidas en
              este parque. Las notas, preguntas o reportes de otros lugares siguen disponibles.
            </p>
          </section>

          <div class="s-field">
            <label for="titulo">Titular de la entrada</label>
            <input
              id="titulo"
              v-model="title"
              class="s-input"
              type="text"
              maxlength="120"
              placeholder="El cañón amaneció con niebla baja"
            />
            <p class="s-hint">{{ title.length }}/120 · algo concreto, sin mayúsculas de titulares</p>
          </div>

          <div class="s-field">
            <label for="relato">Relato</label>
            <textarea
              id="relato"
              v-model="body"
              class="s-textarea"
              maxlength="1200"
              rows="7"
              placeholder="Cuenta cómo estaba el sendero, qué te sorprendió, qué debería saber la próxima persona…"
            />
            <p class="s-hint">
              {{ body.length }}/1200 ·
              {{ body.trim().length >= 120 ? 'relato completo: +10 huellas' : 'desde 120 caracteres suma 10' }}
            </p>
          </div>

          <div class="s-field">
            <span class="s-label">Fotos de campo</span>
            <div class="photos">
              <figure v-for="(photo, index) in photos" :key="photo.id" class="photo">
                <img :src="photo.src" :alt="photo.alt" loading="lazy" decoding="async" />
                <button type="button" :aria-label="`Quitar foto ${index + 1}`" @click="removePhoto(index)">
                  <X aria-hidden="true" />
                </button>
              </figure>

              <button
                v-if="photos.length < maxPhotos"
                type="button"
                class="photo-add"
                :disabled="uploading"
                @click="pickPhotos"
              >
                <Camera aria-hidden="true" />
                <span>{{ uploading ? 'Procesando…' : 'Añadir foto' }}</span>
              </button>
            </div>
            <input
              ref="fileInput"
              type="file"
              accept="image/*"
              multiple
              class="sr-only"
              tabindex="-1"
              aria-hidden="true"
              @change="onFiles"
            />
            <p class="s-hint">
              {{ photoHint }} Se comprimen en el teléfono y se les quita la ubicación GPS.
            </p>
            <p v-if="social.storageFull" class="s-error" role="alert">
              Este dispositivo se quedó sin espacio en el navegador. Quita alguna foto para que
              la entrada se guarde completa.
            </p>
          </div>

          <fieldset class="s-field visibility">
            <legend class="s-label">Quién puede verla</legend>
            <label class="visibility__option" :class="{ 'is-active': visibility === 'publico' }">
              <input v-model="visibility" type="radio" value="publico" />
              <Globe aria-hidden="true" />
              <span>
                <strong>Pública</strong>
                <small>Aparece en el feed y en tu perfil.</small>
              </span>
            </label>
            <label class="visibility__option" :class="{ 'is-active': visibility === 'seguidores' }">
              <input v-model="visibility" type="radio" value="seguidores" />
              <Lock aria-hidden="true" />
              <span>
                <strong>Solo seguidores</strong>
                <small>No aparece en la liga ni en el mapa público.</small>
              </span>
            </label>
          </fieldset>

          <p v-if="error" class="s-error" role="alert">{{ error }}</p>

          <p v-if="missingHint" id="compose-requisitos" class="s-hint compose__missing">
            {{ missingHint }}
          </p>

          <footer class="compose__foot">
            <div class="compose__summary">
              <UserAvatar :user="social.me" :size="34" />
              <div>
                <strong>{{ social.me.name }}</strong>
                <span>@{{ social.me.handle }} · {{ social.myRank.name }}</span>
              </div>
            </div>
            <div class="compose__submit">
              <span class="compose__points">
                <Sparkles aria-hidden="true" />
                {{ score.capped ? 'Sin huellas hoy' : `+${score.total} huellas` }}
              </span>
              <button
                type="submit"
                class="btn btn--primary"
                :disabled="!canSubmit"
                :aria-describedby="missingHint ? 'compose-requisitos' : undefined"
              >
                <Send aria-hidden="true" />
                Publicar entrada
              </button>
            </div>
          </footer>
        </div>

        <aside class="compose__aside" aria-label="Resumen de la entrada">
          <section class="s-panel preview" aria-labelledby="preview-title">
            <div class="s-panel__head">
              <h2 id="preview-title" class="s-panel__title">
                <Sparkles aria-hidden="true" />
                Huellas de esta entrada
              </h2>
            </div>

            <p class="preview__total">
              <strong>{{ score.capped ? 0 : score.total }}</strong>
              <span>huellas</span>
            </p>

            <ul class="preview__items">
              <li v-for="item in score.items" :key="item.id">
                <span>{{ item.label }}</span>
                <strong>+{{ item.points }}</strong>
              </li>
            </ul>

            <p v-if="score.capped" class="preview__cap">
              <Info aria-hidden="true" />
              Ya registraste dos entradas hoy. Esta se publica, pero no mueve el rango.
            </p>

            <div v-if="rankChanges" class="preview__rank">
              <Check aria-hidden="true" />
              Con esta entrada llegarías a <strong>{{ projectedRank.name }}</strong>.
            </div>

            <div class="preview__progress">
              <RankProgress :huellas="social.me.huellas" :link="false" />
              <p class="s-hint">
                {{ formatNumber(projectedHuellas) }} huellas después de publicar.
              </p>
            </div>
          </section>

          <section class="s-panel" aria-labelledby="checklist-title">
            <div class="s-panel__head">
              <h2 id="checklist-title" class="s-panel__title">Antes de publicar</h2>
            </div>
            <ul class="checklist">
              <li :class="{ 'is-done': type === 'pregunta' || Boolean(selectedRoute || selectedPlace) }">
                <Check aria-hidden="true" />
                Ruta o lugar identificado
              </li>
              <li :class="{ 'is-done': title.trim().length >= 6 }">
                <Check aria-hidden="true" />
                Un titular que diga algo
              </li>
              <li :class="{ 'is-done': body.trim().length >= 120 }">
                <Check aria-hidden="true" />
                Relato con detalle útil
              </li>
              <li :class="{ 'is-done': photos.length > 0 }">
                <Check aria-hidden="true" />
                Al menos una foto (opcional, suma)
              </li>
              <li v-if="type === 'reporte'" :class="{ 'is-done': true }">
                <Check aria-hidden="true" />
                Estado del camino marcado
              </li>
              <li v-if="parkArea" :class="{ 'is-done': parkApproved }">
                <Check aria-hidden="true" />
                Aval de guía vigente para el parque
              </li>
            </ul>
          </section>

          <section class="compose__note">
            <p>
              <strong>La comunidad verifica.</strong> Los reportes de estado muestran su fecha
              y las confirmaciones de otras personas. Un reporte falso resta confianza y puede
              retirarse. NATIVE no es un servicio de emergencia.
            </p>
          </section>
        </aside>
      </div>
    </form>

    <p v-if="uploading" class="sr-only" role="status">Procesando fotos…</p>
  </SocialShell>
</template>

<style scoped>
.compose {
  margin-top: 22px;
}

.draft-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 13px;
  margin-bottom: 14px;
  border: 1px solid var(--color-line);
  border-radius: 13px;
  background: var(--color-amber-soft);
}

.draft-banner p {
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-amber-ink);
}

.draft-banner strong {
  color: var(--color-amber-ink);
}

.compose__types {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  border: 0;
}

.type {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 13px;
  border: 1px solid var(--color-line);
  border-radius: 13px;
  background: var(--color-card);
  text-align: left;
  transition:
    border-color 0.16s ease,
    background 0.16s ease,
    transform 0.16s ease;
}

.type:hover {
  border-color: var(--color-line-strong);
  transform: translateY(-1px);
}

.type.is-active {
  border-color: var(--color-moss);
  background: color-mix(in srgb, var(--color-moss-soft) 42%, var(--color-card));
  box-shadow: 0 0 0 1px var(--color-moss) inset;
}

.type > svg {
  width: 18px;
  height: 18px;
  flex: none;
  margin-top: 1px;
  color: var(--color-ink-mute);
}

.type.is-active > svg {
  color: var(--color-moss-dark);
}

.type span {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.type strong {
  font-size: var(--fs-13);
  color: var(--color-ink);
}

.type small {
  font-size: var(--fs-11);
  line-height: 1.4;
  color: var(--color-ink-mute);
}

.compose__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 316px;
  align-items: start;
  gap: clamp(20px, 3vw, 34px);
  margin-top: 16px;
}

.compose__main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: clamp(16px, 3vw, 24px);
  border: 1px solid var(--color-line);
  border-radius: 18px;
  background: var(--color-card);
}

.segmented {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  padding: 3px;
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--color-paper-2);
  width: fit-content;
}

.segmented button {
  height: 30px;
  padding: 0 11px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink-mute);
}

.segmented button.is-active {
  background: var(--color-card);
  color: var(--color-ink);
  box-shadow: 0 1px 3px rgba(35, 35, 35, 0.15);
}

.context {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 9px;
  background: var(--color-paper);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.context > span:first-child {
  width: 7px;
  height: 7px;
  border-radius: 999px;
}

.context__new {
  margin-left: auto;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--color-moss-soft);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-moss-dark);
}

.context--report {
  background: color-mix(in srgb, var(--rep) 8%, var(--color-paper));
  color: color-mix(in srgb, var(--rep) 80%, var(--color-ink));
}

.report-picker__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.report-picker__option {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 9px 10px;
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--color-card);
  text-align: left;
}

.report-picker__option:hover {
  border-color: var(--color-line-strong);
}

.report-picker__option.is-active {
  border-color: var(--rep);
  background: color-mix(in srgb, var(--rep) 8%, var(--color-card));
  box-shadow: 0 0 0 1px var(--rep) inset;
}

.report-picker__dot {
  width: 8px;
  height: 8px;
  flex: none;
  margin-top: 4px;
  border-radius: 999px;
  background: var(--rep);
}

.report-picker__option span:last-child {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.report-picker__option strong {
  font-size: var(--fs-11);
  line-height: 1.25;
  color: var(--color-ink);
}

.report-picker__option small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.report-picker__advice {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin-top: 4px;
  color: color-mix(in srgb, var(--rep) 76%, var(--color-ink));
}

.report-picker__advice svg {
  width: 12px;
  height: 12px;
  flex: none;
  margin-top: 1px;
}

.photos {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
  gap: 7px;
}

.photo {
  position: relative;
  aspect-ratio: 1;
  margin: 0;
  overflow: hidden;
  border-radius: 10px;
  background: var(--color-paper-2);
}

.photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo button {
  position: absolute;
  top: 4px;
  right: 4px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: 0;
  border-radius: 999px;
  background: rgba(27, 27, 27, 0.72);
  color: var(--color-on-dark);
}

.photo button svg {
  width: 12px;
  height: 12px;
}

.photo-add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  aspect-ratio: 1;
  border: 1px dashed var(--color-line-strong);
  border-radius: 10px;
  background: color-mix(in srgb, var(--color-paper) 55%, transparent);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink-mute);
  transition:
    border-color 0.16s ease,
    color 0.16s ease;
}

.photo-add svg {
  width: 19px;
  height: 19px;
}

.photo-add:hover:not(:disabled) {
  border-color: var(--color-moss);
  color: var(--color-moss-dark);
}

.visibility {
  flex-direction: row;
  flex-wrap: wrap;
  gap: 7px;
  margin: 0;
  padding: 0;
  border: 0;
}

.visibility legend {
  width: 100%;
  margin-bottom: 1px;
}

.visibility__option {
  display: flex;
  flex: 1;
  align-items: flex-start;
  gap: 8px;
  min-width: 170px;
  padding: 10px 12px;
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--color-card);
  cursor: pointer;
}

.visibility__option.is-active {
  border-color: var(--color-moss);
  background: color-mix(in srgb, var(--color-moss-soft) 35%, var(--color-card));
}

.visibility__option:focus-within {
  outline: 2px solid var(--color-moss);
  outline-offset: 2px;
  border-color: var(--color-moss);
}

.visibility__option input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.visibility__option > svg {
  width: 16px;
  height: 16px;
  flex: none;
  margin-top: 1px;
  color: var(--color-ink-mute);
}

.visibility__option.is-active > svg {
  color: var(--color-moss-dark);
}

.visibility__option span {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.visibility__option strong {
  font-size: var(--fs-11);
  color: var(--color-ink);
}

.visibility__option small {
  font-size: var(--fs-11);
  line-height: 1.4;
  color: var(--color-ink-mute);
}

.compose__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--color-line);
}

/* Requisito pendiente del formulario: el botón deshabilitado nunca queda mudo. */
.compose__missing {
  margin: -2px 0 12px;
  color: var(--color-amber-ink);
}

.compose__summary {
  display: flex;
  align-items: center;
  gap: 8px;
}

.compose__summary div {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.compose__summary strong {
  font-size: var(--fs-11);
  color: var(--color-ink);
}

.compose__summary span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.compose__submit {
  display: flex;
  align-items: center;
  gap: 9px;
}

.compose__points {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--color-moss-dark);
  white-space: nowrap;
}

.compose__points svg {
  width: 13px;
  height: 13px;
}

.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  transform: none !important;
}

.compose__aside {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.preview {
  position: sticky;
  top: 92px;
}

.preview__total {
  display: flex;
  align-items: baseline;
  gap: 5px;
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--color-line);
}

.preview__total strong {
  font-family: var(--font-display);
  font-size: var(--fs-40);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--color-moss-dark);
  font-variant-numeric: tabular-nums;
}

.preview__total span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.preview__items {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin: 11px 0 0;
  padding: 0;
  list-style: none;
}

.preview__items li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.preview__items li strong {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-moss-dark);
}

.preview__cap {
  display: flex;
  gap: 6px;
  margin-top: 11px;
  padding: 8px 9px;
  border-radius: 8px;
  background: var(--color-amber-soft);
  font-size: var(--fs-11);
  line-height: 1.45;
  color: var(--color-amber-ink);
}

.preview__cap svg {
  width: 13px;
  height: 13px;
  flex: none;
  margin-top: 1px;
}

.preview__rank {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 11px;
  padding: 8px 9px;
  border-radius: 8px;
  background: var(--color-moss-soft);
  font-size: var(--fs-11);
  line-height: 1.45;
  color: var(--color-moss-dark);
}

.preview__rank svg {
  width: 13px;
  height: 13px;
  flex: none;
  margin-top: 1px;
}

.preview__progress {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--color-line);
}

.preview__progress .s-hint {
  margin-top: 6px;
}

.checklist {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.checklist li {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.checklist li svg {
  width: 13px;
  height: 13px;
  padding: 2px;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  color: transparent;
}

.checklist li.is-done {
  color: var(--color-ink-soft);
}

.checklist li.is-done svg {
  border-color: var(--color-moss);
  background: var(--color-moss);
  color: var(--color-paper);
}

.compose__note {
  padding: 13px 14px;
  border-radius: 12px;
  background: var(--color-paper-2);
}

.compose__note p {
  font-size: var(--fs-11);
  line-height: 1.55;
  color: var(--color-ink-mute);
}

.compose__note strong {
  color: var(--color-ink-soft);
}

/* --- Compuerta de área protegida --- */
.park-gate {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 13px 14px;
  border: 1px solid color-mix(in srgb, var(--color-clay) 34%, var(--color-line));
  border-radius: 13px;
  background: color-mix(in srgb, var(--color-clay-soft, var(--color-paper)) 22%, var(--color-card));
}

.park-gate.is-ok {
  border-color: color-mix(in srgb, var(--color-moss) 36%, var(--color-line));
  background: color-mix(in srgb, var(--color-moss-soft) 32%, var(--color-card));
}

.park-gate__head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.park-gate__icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-card) 70%, transparent);
  color: var(--color-clay-ink);
}

.park-gate.is-ok .park-gate__icon {
  color: var(--color-moss-dark);
}

.park-gate__icon svg {
  width: 16px;
  height: 16px;
}

.park-gate__kicker {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.park-gate__title {
  font-size: var(--fs-13);
  line-height: 1.2;
  letter-spacing: -0.01em;
  color: var(--color-ink);
}

.park-gate__status {
  margin-left: auto;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--color-moss-soft);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
  white-space: nowrap;
}

.park-gate__status.is-pending {
  background: color-mix(in srgb, var(--color-clay) 14%, var(--color-card));
  color: var(--color-clay-ink);
}

.park-gate__text {
  font-size: var(--fs-11);
  line-height: 1.55;
  color: var(--color-ink-soft);
}

.park-gate__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 9px;
}

.park-gate__rule {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.03em;
  color: var(--color-ink-mute);
}

.park-gate__warn {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-clay-ink);
}

.park-gate__warn svg {
  width: 12px;
  height: 12px;
  flex: none;
  margin-top: 1px;
}

@media (max-width: 1023px) {
  .compose__grid {
    grid-template-columns: minmax(0, 1fr) 280px;
  }

  .compose__types {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 899px) {
  .compose__grid {
    display: flex;
    flex-direction: column;
  }

  .compose__aside {
    width: 100%;
  }

  .preview {
    position: static;
  }
}

@media (max-width: 640px) {
  .compose__types {
    grid-template-columns: 1fr 1fr;
  }

  .report-picker__grid {
    grid-template-columns: 1fr 1fr;
  }

  .type small {
    display: none;
  }

  .compose__main {
    padding: 14px;
  }

  .compose__foot {
    align-items: stretch;
  }

  .compose__submit {
    justify-content: space-between;
  }

  .compose__submit .btn {
    flex: 1;
  }

  .visibility__option {
    min-width: 0;
  }
}
</style>
