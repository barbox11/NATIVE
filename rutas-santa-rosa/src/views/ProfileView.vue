<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowUpRight,
  Award,
  BadgeCheck,
  Bookmark,
  Camera,
  Compass,
  Crown,
  Footprints,
  Grid3x3,
  KeyRound,
  MapPin,
  Mountain,
  Pencil,
  Route as RouteIcon,
  Sprout,
  Trash2,
  Users,
} from '@lucide/vue'
import PostArt from '@/components/social/PostArt.vue'
import ProtectedAreaBadge from '@/components/parks/ProtectedAreaBadge.vue'
import RankBadge from '@/components/social/RankBadge.vue'
import RankProgress from '@/components/social/RankProgress.vue'
import SocialShell from '@/components/social/SocialShell.vue'
import UserAvatar from '@/components/social/UserAvatar.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { ROUTES } from '@/data/routes'
import { rankFor } from '@/data/ranks'
import {
  buildUserDataExport,
  downloadUserDataExport,
} from '@/lib/export-data'
import { useCuadernoStore } from '@/stores/cuaderno'
import { useSesionStore } from '@/stores/sesion'
import { useSocialStore } from '@/stores/social'
import { formatNumber } from '@/utils/format'
import { compressImage } from '@/utils/image'
import type { SocialUser } from '@/types/social'

const route = useRoute()
const router = useRouter()
const social = useSocialStore()
const cuaderno = useCuadernoStore()
const sesion = useSesionStore()

const handleParam = computed(() =>
  typeof route.params.handle === 'string' ? route.params.handle : social.me.handle,
)
const user = computed<SocialUser | undefined>(() => social.userByHandle(handleParam.value))
const isMe = computed(() => user.value?.id === social.me.id)
const rank = computed(() => (user.value ? rankFor(user.value.huellas) : social.myRank))

const posts = computed(() => {
  if (!user.value) return []
  return social.state.posts
    .filter((post) => post.authorId === user.value?.id)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
})

const tab = ref<'entradas' | 'guardadas' | 'gente'>('entradas')

/* En «Gente» solo caben las listas propias: el grafo de otros usuarios no
   expone ids, solo su contador de seguidores. */
const peopleBlock = computed(() => tab.value === 'gente')

const saved = computed(() => {
  if (!user.value) return []
  return social.state.posts
    .filter((post) => post.savedBy.includes(user.value?.id ?? ''))
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
})

const visiblePosts = computed(() => (tab.value === 'guardadas' ? saved.value : posts.value))

const monthlyPosition = computed(() => {
  if (!user.value) return 0
  return social.leaderboardMonthly.findIndex((item) => item.id === user.value?.id) + 1
})

const favourites = computed(() => {
  const ids = new Set(posts.value.map((post) => post.routeId).filter(Boolean))
  return [...ids]
    .map((id) => ROUTES.find((item) => item.id === id))
    .filter((item): item is (typeof ROUTES)[number] => Boolean(item))
    .slice(0, 3)
})

const BADGE_ICONS: Record<string, Component> = {
  sprout: Sprout,
  footprints: Footprints,
  route: RouteIcon,
  camera: Camera,
  pen: Pencil,
  mountain: Mountain,
  compass: Compass,
  badge: BadgeCheck,
  crown: Crown,
}

const badges = computed(() => {
  if (!user.value) return []
  if (isMe.value) return social.myBadges

  const own = posts.value
  const list = [
    { id: 'miembro', label: 'Miembro NATIVE', detail: 'Perfil de comunidad', icon: 'sprout' },
  ]
  if (own.length > 0) {
    list.push({ id: 'primera', label: 'Primera salida', detail: 'Registró una salida', icon: 'footprints' })
  }
  if (own.length >= 3) {
    list.push({ id: 'tres', label: 'Tres veredas', detail: 'Tres salidas publicadas', icon: 'route' })
  }
  if (own.some((post) => post.photos.length > 0)) {
    list.push({ id: 'foto', label: 'Fotógrafo', detail: 'Compartió fotos de campo', icon: 'camera' })
  }
  if (rank.value.index >= 3) {
    list.push({ id: 'rango', label: rank.value.name, detail: 'Rango alcanzado', icon: 'mountain' })
  }
  return list
})

const editing = ref(false)
const editError = ref('')
const notice = ref('')
const form = reactive({ name: '', handle: '', bio: '' })
const confirmResetDemo = ref(false)
let resetDemoTimer = 0

usePageMeta(() => {
  if (!user.value) {
    return {
      title: 'Perfil no encontrado',
      description: 'Este perfil de la comunidad NATIVE no existe.',
      noindex: true,
    }
  }
  return {
    title: `${user.value.name} (@${user.value.handle})`,
    description: user.value.bio,
  }
})

function joined(value: string): string {
  return new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' }).format(
    new Date(value),
  )
}

function startEdit() {
  if (!user.value) return
  form.name = user.value.name
  form.handle = user.value.handle
  form.bio = user.value.bio
  editError.value = ''
  editing.value = true
}

/* --- Foto de perfil: se comprime en cliente. Con sesión real se sube a
       Supabase Storage (`perfiles.avatar_url`); sin sesión se guarda en
       IndexedDB como hasta ahora. --- */
const avatarBusy = ref(false)

/** Foto visible en la edición: la de la cuenta real si hay sesión. */
const fotoVisible = computed(() => sesion.perfil?.avatar_url || social.me.avatarSrc || '')

/**
 * Usuario que pinta el avatar en la edición: el perfil local con la foto de
 * la cuenta real encima cuando hay sesión (así se ve lo que se va a mostrar).
 */
const avatarDeEdicion = computed<SocialUser>(() => ({
  ...social.me,
  avatarSrc: sesion.perfil?.avatar_url ? undefined : social.me.avatarSrc,
  avatar_url: sesion.perfil?.avatar_url ?? undefined,
}))

async function onAvatarPick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // permite volver a elegir la misma foto
  if (!file) return

  avatarBusy.value = true
  editError.value = ''
  try {
    /* Cuenta real: la foto viaja a Supabase Storage. */
    if (sesion.dentro) {
      const resultado = await sesion.subirAvatar(file)
      if (!resultado.ok) {
        editError.value = resultado.error ?? 'No pudimos subir la imagen.'
        return
      }
      notice.value = 'Foto de perfil actualizada.'
      return
    }

    /* Sin sesión: modo local como siempre. */
    const dataUrl = await compressImage(file, 320, 0.78)
    const result = social.setAvatar(dataUrl)
    if (!result.ok) {
      editError.value = result.error ?? 'No pudimos usar esa imagen.'
      return
    }
    notice.value = 'Foto de perfil actualizada.'
  } catch (error) {
    editError.value = error instanceof Error ? error.message : 'No pudimos leer la imagen.'
  } finally {
    avatarBusy.value = false
  }
}

/** Quita la foto: de Storage si hay sesión y de lo local siempre. */
async function quitarFoto() {
  avatarBusy.value = true
  editError.value = ''
  try {
    if (sesion.dentro) {
      const resultado = await sesion.quitarFoto()
      if (!resultado.ok) {
        editError.value = resultado.error ?? 'No pudimos quitar la imagen.'
        return
      }
    }
    social.removeAvatar()
    notice.value = 'Foto eliminada.'
  } finally {
    avatarBusy.value = false
  }
}

function save() {
  const result = social.updateProfile({ ...form })
  if (!result.ok) {
    editError.value = result.error ?? 'No pudimos guardar el perfil.'
    return
  }
  /* Editar el perfil completo la bienvenida: es registro local real. */
  social.completeOnboarding()
  editing.value = false
  notice.value = 'Perfil actualizado.'
  void router.replace(`/perfil/${social.me.handle}`)
}

function onResetDemo() {
  if (!confirmResetDemo.value) {
    confirmResetDemo.value = true
    notice.value = 'Esta acción no se puede deshacer. Pulsa otra vez para reiniciar la demo.'
    window.clearTimeout(resetDemoTimer)
    resetDemoTimer = window.setTimeout(() => {
      confirmResetDemo.value = false
    }, 4000)
    return
  }

  window.clearTimeout(resetDemoTimer)
  confirmResetDemo.value = false
  social.resetDemo()
  form.name = social.me.name
  form.handle = social.me.handle
  form.bio = social.me.bio
  editError.value = ''
  notice.value = 'Demo reiniciada. Se restauraron los datos iniciales.'
  void router.replace({ name: 'perfil', params: { handle: social.me.handle } })
}

function toggleFollow() {
  if (user.value) social.toggleFollow(user.value.id)
}

/**
 * Descarga «mis datos»: perfil, entradas propias, comentarios, seguimientos
 * y cuaderno. Las imágenes NO se incluyen (`photosIncluded: false`): las
 * fotos viven en IndexedDB y pueden pesar más de ~2 MB; solo viajan los
 * metadatos. El contenido se genera en el dispositivo; nada sale a ningún
 * servidor.
 */
function onDownloadData() {
  const payload = buildUserDataExport(social, cuaderno)
  downloadUserDataExport(payload)
  notice.value = 'Tus datos se descargaron en JSON. Las imágenes no se incluyen.'
}

/* Eliminar mi cuenta (Ley 1581, art. 9): dos pasos — primero «Quiero
   eliminar mi cuenta» y luego escribir ELIMINAR o el propio apodo. */
const confirmandoEliminar = ref(false)
const textoConfirmacion = ref('')
const eliminandoCuenta = ref(false)
const deleteError = ref('')
const cuentaEliminada = ref(false)
const inputConfirmacion = ref<HTMLInputElement | null>(null)
let redirectTimer: number | undefined

/** La confirmación vale con la palabra ELIMINAR o con el apodo de la cuenta. */
const confirmacionValida = computed(() => {
  const texto = textoConfirmacion.value.trim()
  if (!texto) return false
  if (texto.toUpperCase() === 'ELIMINAR') return true
  const apodo = sesion.perfil?.apodo ?? ''
  return apodo.length > 0 && texto.replace(/^@/, '').toLowerCase() === apodo.toLowerCase()
})

function empezarEliminacion() {
  deleteError.value = ''
  confirmandoEliminar.value = true
  void nextTick(() => inputConfirmacion.value?.focus())
}

function cancelarEliminacion() {
  if (eliminandoCuenta.value) return
  confirmandoEliminar.value = false
  textoConfirmacion.value = ''
  deleteError.value = ''
}

async function confirmarEliminacion() {
  if (eliminandoCuenta.value || !confirmacionValida.value) return
  eliminandoCuenta.value = true
  deleteError.value = ''
  try {
    const resultado = await sesion.eliminarCuenta()
    if (!resultado.ok) {
      deleteError.value = resultado.error ?? 'No pudimos eliminar tu cuenta. Inténtalo otra vez.'
      return
    }
    cuentaEliminada.value = true
    try {
      window.sessionStorage.setItem('native.cuenta-eliminada', '1')
    } catch {
      /* Sin sessionStorage: el aviso visible en esta vista sigue valiendo. */
    }
    redirectTimer = window.setTimeout(() => {
      void router.replace('/')
    }, 1800)
  } finally {
    eliminandoCuenta.value = false
  }
}

onBeforeUnmount(() => {
  if (redirectTimer !== undefined) window.clearTimeout(redirectTimer)
})

/* Denuncia de usuario: mismo motivo-en-un-toque que en las entradas. */
const reportOpen = ref(false)
const REPORT_REASONS = [
  'Spam o publicidad',
  'Contenido ofensivo',
  'Perfil falso',
  'Acoso a la comunidad',
]

function sendReport(reason: string) {
  if (!user.value) return
  const result = social.reportContent('user', user.value.id, reason)
  reportOpen.value = false
  if (!result.ok) {
    notice.value = result.error ?? 'No pudimos enviar el reporte.'
    return
  }
  notice.value = result.already
    ? 'Ya habías reportado este perfil: está en la cola.'
    : 'Reporte enviado. Los rangos altos lo revisarán.'
}

/* Enlace profundo ?editar=1 (botón «Entrar» del mapa): abre el formulario de
   perfil local y limpia la URL para que no reabra al volver. */
onMounted(() => {
  if (route.query.editar && isMe.value) {
    startEdit()
    void router.replace({ query: {} })
  }
})
</script>

<template>
  <SocialShell>
    <div v-if="!user" class="s-empty">
      <MapPin aria-hidden="true" />
      <h1>Este perfil no existe.</h1>
      <p>El usuario cambió de handle o la dirección está incompleta.</p>
      <RouterLink to="/comunidad" class="btn btn--primary btn--sm">Volver al feed</RouterLink>
    </div>

    <template v-else>
      <section class="cover" aria-labelledby="perfil-nombre">
        <svg class="cover__topo" viewBox="0 0 900 380" fill="none" aria-hidden="true">
          <g stroke="currentColor" stroke-width="1" stroke-linecap="round">
            <path d="M-40 74c120-34 168 32 290 18s164-56 300-38 190 48 400 22" opacity="0.26" />
            <path d="M-40 118c118-30 166 28 288 14s166-50 302-32 188 42 400 20" opacity="0.2" />
            <path d="M-40 162c116-26 164 24 286 10s168-44 304-26 186 36 400 18" opacity="0.15" />
            <path d="M-40 206c114-22 162 20 284 6s170-38 306-20 184 30 400 16" opacity="0.1" />
          </g>
        </svg>

        <div class="cover__main">
          <UserAvatar :user="user" :size="86" />
          <div class="cover__id">
            <p class="cover__kicker">Bitácora de campo · NATIVE</p>
            <h1 id="perfil-nombre">{{ user.name }}</h1>
            <p class="cover__meta">
              <span>@{{ user.handle }}</span>
              <span aria-hidden="true">·</span>
              <span>{{ formatNumber(user.followers) }} seguidores</span>
              <span aria-hidden="true">·</span>
              <MapPin aria-hidden="true" />
              <span>{{ user.location }}</span>
              <span aria-hidden="true">·</span>
              <span>desde {{ joined(user.joinedAt) }}</span>
            </p>
            <p class="cover__bio">{{ user.bio }}</p>
          </div>

          <div class="cover__actions">
            <button v-if="isMe" type="button" class="btn btn--light btn--sm" @click="editing ? (editing = false) : startEdit()">
              <Pencil aria-hidden="true" />
              {{ editing ? 'Cerrar edición' : 'Editar perfil' }}
            </button>
            <template v-else>
              <button
                type="button"
                class="btn btn--light btn--sm"
                @click="toggleFollow"
              >
                {{ social.isFollowing(user.id) ? 'Siguiendo' : 'Seguir' }}
              </button>
              <RouterLink to="/comunidad" class="btn cover__ghost btn--sm">Comunidad</RouterLink>
              <button
                type="button"
                class="btn cover__ghost btn--sm"
                :aria-expanded="reportOpen"
                @click="reportOpen = !reportOpen"
              >
                Reportar
              </button>
            </template>
          </div>

          <div
            v-if="reportOpen && !isMe"
            class="cover__report"
            role="group"
            aria-label="Motivo de la denuncia"
          >
            <p>¿Por qué reportas a @{{ user.handle }}?</p>
            <div class="cover__report-reasons">
              <button
                v-for="reason in REPORT_REASONS"
                :key="reason"
                type="button"
                class="btn btn--ghost btn--sm cover__ghost"
                @click="sendReport(reason)"
              >
                {{ reason }}
              </button>
              <button
                type="button"
                class="btn btn--sm cover__report-cancel"
                @click="reportOpen = false"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>

        <aside class="passport" aria-label="Pasaporte de rango">
          <p class="passport__top">Pasaporte NATIVE</p>
          <RankBadge :rank="rank" size="md" />
          <p class="passport__value">{{ formatNumber(user.huellas) }}</p>
          <p class="passport__label">huellas acumuladas</p>
          <p class="passport__rank">Rango {{ String(rank.index).padStart(2, '0') }} · {{ rank.name }}</p>
        </aside>
      </section>

      <dl class="stats">
        <div>
          <dt>Huellas</dt>
          <dd>{{ formatNumber(user.huellas) }}</dd>
        </div>
        <div>
          <dt>Salidas</dt>
          <dd>{{ formatNumber(user.stats.outings) }}</dd>
        </div>
        <div>
          <dt>Kilómetros</dt>
          <dd>{{ formatNumber(Math.round(user.stats.distanceKm)) }}</dd>
        </div>
        <div>
          <dt>Desnivel</dt>
          <dd>{{ formatNumber(user.stats.elevationGainM) }}<small>m</small></dd>
        </div>
        <div>
          <dt>Liga mensual</dt>
          <dd>#{{ monthlyPosition }}<small>de {{ social.leaderboardMonthly.length }}</small></dd>
        </div>
      </dl>

      <section v-if="isMe && sesion.disponible" class="s-panel cuenta" aria-labelledby="cuenta-title">
        <div class="s-panel__head">
          <h2 id="cuenta-title" class="s-panel__title">
            <KeyRound aria-hidden="true" />
            Tu cuenta
          </h2>
          <span class="edit__hint">
            {{ sesion.dentro ? 'Sesión activa' : 'Acceso con código o Google' }}
          </span>
        </div>

        <p v-if="cuentaEliminada" class="cuenta-eliminada" role="status">
          Tu cuenta y tus datos se eliminaron. Gracias por caminar con NATIVE:
          si vuelves, aquí seguirá el territorio.
        </p>
        <p v-else-if="deleteError" class="s-error" role="alert">{{ deleteError }}</p>

        <template v-if="cuentaEliminada">
          <RouterLink to="/" class="btn btn--primary btn--sm cuenta__entrar">
            Ir al inicio
          </RouterLink>
        </template>

        <template v-else-if="sesion.dentro">
          <p class="s-hint">
            {{ sesion.correoUsuario }}
            <template v-if="sesion.perfil"> · @{{ sesion.perfil.apodo }}</template>
          </p>
          <div class="cuenta__acciones">
            <RouterLink to="/acceso" class="btn btn--ghost btn--sm">Gestionar cuenta</RouterLink>
            <button type="button" class="btn btn--ghost btn--sm" @click="void sesion.salir()">
              Cerrar sesión
            </button>
          </div>

          <div class="cuenta-eliminar">
            <h3 class="cuenta-eliminar__titulo" id="eliminar-cuenta-title">
              <Trash2 aria-hidden="true" />
              Eliminar mi cuenta
            </h3>
            <p class="s-hint">
              Se borran tu perfil, tus publicaciones, tus comentarios, tus
              guardados, tus notas y tu foto de perfil. Esto no se puede
              deshacer: si quieres volver, tendrás que crear otra cuenta.
              Si prefieres, antes puedes descargar tus datos arriba en
              «Descargar mis datos (JSON)».
            </p>

            <button
              v-if="!confirmandoEliminar"
              type="button"
              class="btn btn--ghost btn--sm cuenta-eliminar__btn"
              :aria-describedby="'eliminar-cuenta-title'"
              @click="empezarEliminacion"
            >
              Quiero eliminar mi cuenta
            </button>

            <form
              v-else
              class="cuenta-eliminar__confirm"
              :aria-busy="eliminandoCuenta"
              @submit.prevent="confirmarEliminacion"
            >
              <div class="s-field">
                <label for="eliminar-confirmacion">
                  Para confirmar, escribe
                  <strong>ELIMINAR</strong>
                  <template v-if="sesion.perfil"> o tu apodo <strong>@{{ sesion.perfil.apodo }}</strong></template>
                </label>
                <input
                  id="eliminar-confirmacion"
                  ref="inputConfirmacion"
                  v-model="textoConfirmacion"
                  class="s-input"
                  type="text"
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                  :disabled="eliminandoCuenta"
                />
                <p class="s-hint">Escribe la palabra exacta para habilitar el botón final.</p>
              </div>
              <div class="cuenta-eliminar__acciones">
                <button
                  type="button"
                  class="btn btn--ghost btn--sm"
                  :disabled="eliminandoCuenta"
                  @click="cancelarEliminacion"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  class="btn btn--sm cuenta-eliminar__btn-final"
                  :disabled="!confirmacionValida || eliminandoCuenta"
                  :aria-busy="eliminandoCuenta"
                >
                  {{ eliminandoCuenta ? 'Eliminando…' : 'Sí, eliminar mi cuenta y mis datos' }}
                </button>
              </div>
            </form>
          </div>
        </template>

        <template v-else>
          <p class="s-hint">
            Guarda tus publicaciones en una cuenta real y accede desde cualquier
            dispositivo. Sin contraseña: un código de 6 dígitos.
          </p>
          <RouterLink to="/acceso" class="btn btn--primary btn--sm cuenta__entrar">
            Entrar o crear cuenta
          </RouterLink>
          <p class="s-hint cuenta__sin-sesion">Inicia sesión para eliminar tu cuenta.</p>
        </template>
      </section>

      <form v-if="editing && isMe" class="s-panel edit" @submit.prevent="save">
        <div class="s-panel__head">
          <h2 class="s-panel__title">
            <Pencil aria-hidden="true" />
            Editar perfil
          </h2>
          <span class="edit__hint">Se guarda en este dispositivo</span>
        </div>

        <div class="edit__avatar">
          <UserAvatar :user="avatarDeEdicion" :size="64" />
          <div class="edit__avatar-actions">
            <label
              class="btn btn--ghost btn--sm"
              :class="{ 'is-busy': avatarBusy }"
              :aria-busy="avatarBusy"
            >
              <Camera aria-hidden="true" />
              {{ avatarBusy ? 'Procesando…' : fotoVisible ? 'Cambiar foto' : 'Subir foto' }}
              <input
                type="file"
                accept="image/*"
                class="sr-only"
                :disabled="avatarBusy"
                @change="onAvatarPick"
              />
            </label>
            <button
              v-if="fotoVisible"
              type="button"
              class="edit__avatar-remove"
              :disabled="avatarBusy"
              @click="quitarFoto"
            >
              Quitar foto
            </button>
            <p class="s-hint">
              {{
                sesion.dentro
                  ? 'Se reduce y se guarda en tu cuenta. Tú decides cuándo quitarla.'
                  : 'Se reduce a 320 px en tu dispositivo. No sale de aquí.'
              }}
            </p>
          </div>
        </div>

        <div class="edit__grid">
          <div class="s-field">
            <label for="edit-name">Nombre</label>
            <input id="edit-name" v-model="form.name" class="s-input" maxlength="40" />
          </div>
          <div class="s-field">
            <label for="edit-handle">Usuario</label>
            <div class="edit__handle">
              <span>@</span>
              <input id="edit-handle" v-model="form.handle" class="s-input" maxlength="24" />
            </div>
          </div>
        </div>

        <div class="s-field">
          <label for="edit-bio">Bio</label>
          <textarea id="edit-bio" v-model="form.bio" class="s-textarea" maxlength="160" rows="3" />
          <p class="s-hint">{{ form.bio.length }}/160 · di cómo lees el territorio</p>
        </div>

        <p v-if="editError" class="s-error" role="alert">{{ editError }}</p>

        <div class="edit__reset">
          <div class="edit__reset-actions">
            <button type="button" class="btn btn--ghost btn--sm" @click="onDownloadData">
              Descargar mis datos (JSON)
            </button>
            <button
              type="button"
              class="btn btn--sm"
              :class="confirmResetDemo ? 'btn--primary' : 'btn--ghost'"
              @click="onResetDemo"
            >
              {{ confirmResetDemo ? 'Confirmar reinicio' : 'Reiniciar demo' }}
            </button>
          </div>
          <p class="s-hint">
            {{ confirmResetDemo ? 'Se perderán tus cambios locales de esta demo.' : 'Restaura los datos iniciales.' }}
          </p>
          <p class="s-hint edit__loss">
            Los datos viven solo en este navegador. Borrar sus datos del sitio los eliminará.
          </p>
        </div>

        <div class="edit__actions">
          <button type="button" class="btn btn--ghost btn--sm" @click="editing = false; confirmResetDemo = false">
            Cancelar
          </button>
          <button type="submit" class="btn btn--primary btn--sm">Guardar cambios</button>
        </div>
      </form>

      <section class="bitacora" aria-labelledby="bitacora-title">
        <header class="bitacora__head">
          <h2 id="bitacora-title">
            {{ isMe ? 'Mi bitácora' : 'Su bitácora' }}
          </h2>
          <span>{{ posts.length }} {{ posts.length === 1 ? 'entrada' : 'entradas' }}</span>
        </header>

        <div v-if="isMe" class="bitacora__tabs" role="tablist" aria-label="Contenido del perfil">
          <button
            type="button"
            role="tab"
            :aria-selected="tab === 'entradas'"
            :class="{ 'is-active': tab === 'entradas' }"
            @click="tab = 'entradas'"
          >
            <Grid3x3 aria-hidden="true" />
            Entradas
            <span>{{ posts.length }}</span>
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="tab === 'guardadas'"
            :class="{ 'is-active': tab === 'guardadas' }"
            @click="tab = 'guardadas'"
          >
            <Bookmark aria-hidden="true" />
            Guardadas
            <span>{{ saved.length }}</span>
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="tab === 'gente'"
            :class="{ 'is-active': tab === 'gente' }"
            @click="tab = 'gente'"
          >
            <Users aria-hidden="true" />
            Gente
            <span>{{ social.followingUsers.length + social.followersUsers.length }}</span>
          </button>
        </div>

        <div v-if="peopleBlock" class="people-blocks">
          <section class="people-block" aria-labelledby="gente-siguiendo">
            <h3 id="gente-siguiendo">
              Quien sigo <span>{{ social.followingUsers.length }}</span>
            </h3>
            <ul v-if="social.followingUsers.length" class="people-list">
              <li v-for="person in social.followingUsers" :key="person.id" class="person-row">
                <RouterLink :to="`/perfil/${person.handle}`" class="person-row__link">
                  <UserAvatar :user="person" :size="40" :ring="false" />
                  <span class="person-row__id">
                    <strong>{{ person.name }}</strong>
                    <small>@{{ person.handle }} · {{ formatNumber(person.followers) }} seguidores</small>
                  </span>
                </RouterLink>
                <button
                  type="button"
                  class="btn btn--ghost btn--sm person-row__follow"
                  @click="social.toggleFollow(person.id)"
                >
                  {{ social.isFollowing(person.id) ? 'Siguiendo' : 'Seguir' }}
                </button>
              </li>
            </ul>
            <p v-else class="people-empty">
              Aún no sigues a nadie. En la comunidad puedes seguir a quien te sirva de guía.
            </p>
          </section>

          <section class="people-block" aria-labelledby="gente-seguidores">
            <h3 id="gente-seguidores">
              Me siguen <span>{{ social.followersUsers.length }}</span>
            </h3>
            <ul v-if="social.followersUsers.length" class="people-list">
              <li v-for="person in social.followersUsers" :key="person.id" class="person-row">
                <RouterLink :to="`/perfil/${person.handle}`" class="person-row__link">
                  <UserAvatar :user="person" :size="40" :ring="false" />
                  <span class="person-row__id">
                    <strong>{{ person.name }}</strong>
                    <small>@{{ person.handle }} · {{ formatNumber(person.followers) }} seguidores</small>
                  </span>
                </RouterLink>
                <button
                  type="button"
                  class="btn btn--ghost btn--sm person-row__follow"
                  @click="social.toggleFollow(person.id)"
                >
                  {{ social.isFollowing(person.id) ? 'Siguiendo' : 'Seguir' }}
                </button>
              </li>
            </ul>
            <p v-else class="people-empty">Todavía nadie te sigue. Publica algo bueno y llegará.</p>
          </section>
        </div>

        <div v-if="!peopleBlock && visiblePosts.length" class="grid" role="list">
          <RouterLink
            v-for="post in visiblePosts"
            :key="post.id"
            :to="`/comunidad/${post.id}`"
            class="tile"
            role="listitem"
            :aria-label="`Abrir ${post.title}`"
          >
            <PostArt
              :seed="post.photos[0]?.seed ?? post.id.length * 17"
              :category="post.category"
              :alt="post.photos[0]?.alt ?? post.title"
              :src="post.photos[0]?.src"
              quiet
            />
            <span class="tile__shade" aria-hidden="true" />
            <span class="tile__top">
              <ProtectedAreaBadge v-if="post.protectedAreaId" :area-id="post.protectedAreaId" compact />
              <BadgeCheck v-if="post.verified" aria-label="Publicación verificada" />
            </span>
            <span class="tile__foot">
              <strong>{{ post.title }}</strong>
              <small>{{ post.location }}</small>
            </span>
          </RouterLink>
        </div>

        <div v-else-if="!peopleBlock" class="s-empty">
          <component :is="tab === 'guardadas' ? Bookmark : Footprints" aria-hidden="true" />
          <h2>{{ tab === 'guardadas' ? 'Todavía no guardaste nada.' : 'Todavía no hay entradas.' }}</h2>
          <p v-if="tab === 'guardadas'">
            Lo que guardes en la comunidad aparece aquí, como una colección privada.
          </p>
          <p v-else-if="isMe">
            Tu primera salida abre la bitácora y te acerca al siguiente rango.
          </p>
          <p v-else>Cuando publique una salida, aparecerá aquí.</p>
          <RouterLink v-if="tab === 'entradas' && isMe" to="/publicar" class="btn btn--primary btn--sm">
            Registrar mi primera salida
          </RouterLink>
          <RouterLink v-else-if="tab === 'guardadas'" to="/explorar" class="btn btn--primary btn--sm">
            Explorar la comunidad
          </RouterLink>
        </div>
      </section>

      <p v-if="notice" class="s-toast" role="status">
        <Award aria-hidden="true" />
        {{ notice }}
      </p>
    </template>

    <template #rail>
      <template v-if="user">
        <section class="s-panel" aria-labelledby="rango-perfil">
          <div class="s-panel__head">
            <h2 id="rango-perfil" class="s-panel__title">
              <Award aria-hidden="true" />
              Rango y progreso
            </h2>
            <RouterLink to="/rangos" class="s-panel__link">Altímetro</RouterLink>
          </div>
          <RankProgress :huellas="user.huellas" />
          <div class="reward">
            <span class="reward__kind">{{ rank.reward.kind === 'digital' ? 'Digital' : rank.reward.kind === 'local' ? 'Convenio local' : 'Física' }}</span>
            <strong>{{ rank.reward.title }}</strong>
            <p>{{ rank.reward.detail }}</p>
          </div>
        </section>

        <section class="s-panel" aria-labelledby="insignias-title">
          <div class="s-panel__head">
            <h2 id="insignias-title" class="s-panel__title">Insignias</h2>
            <span class="rail-count">{{ badges.length }}</span>
          </div>
          <ul class="badges">
            <li v-for="badge in badges" :key="badge.id">
              <span class="badges__icon">
                <component :is="BADGE_ICONS[badge.icon] ?? Sprout" aria-hidden="true" />
              </span>
              <div>
                <strong>{{ badge.label }}</strong>
                <small>{{ badge.detail }}</small>
              </div>
            </li>
          </ul>
        </section>

        <section v-if="favourites.length" class="s-panel" aria-labelledby="frecuentes-title">
          <div class="s-panel__head">
            <h2 id="frecuentes-title" class="s-panel__title">
              <RouteIcon aria-hidden="true" />
              Rutas frecuentes
            </h2>
          </div>
          <ul class="routes">
            <li v-for="item in favourites" :key="item.id">
              <RouterLink :to="`/rutas/${item.slug}`">
                <span>{{ item.name }}</span>
                <ArrowUpRight aria-hidden="true" />
              </RouterLink>
            </li>
          </ul>
        </section>

        <section v-if="isMe" class="s-panel rail-cta">
          <p class="rail-cta__kicker">Tu cuaderno</p>
          <p class="rail-cta__text">
            Las rutas y lugares que guardaste siguen aquí, incluso sin señal.
          </p>
          <RouterLink to="/cuaderno" class="btn btn--primary btn--sm">Abrir cuaderno</RouterLink>
        </section>
      </template>
    </template>
  </SocialShell>
</template>

<style scoped>
.cover {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 22px;
  overflow: hidden;
  padding: clamp(22px, 4vw, 34px);
  border-radius: 20px;
  background:
    radial-gradient(110% 120% at 92% 0%, rgba(244, 93, 72, 0.22), transparent 54%),
    linear-gradient(152deg, #262626 0%, #202020 58%, #1b1b1b 100%);
  color: var(--color-on-dark);
  box-shadow: 0 28px 60px -44px rgba(27, 27, 27, 0.9);
}

.cover__topo {
  position: absolute;
  inset: -10% -4% auto auto;
  width: 72%;
  height: 120%;
  color: #7cc4c2;
  opacity: 0.38;
  pointer-events: none;
}

.cover__main {
  position: relative;
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
}

.cover__id {
  flex: 1;
  min-width: 220px;
}

.cover__kicker {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(255, 254, 254, 0.62);
}

.cover h1 {
  margin-top: 3px;
  font-size: clamp(30px, 4.4vw, 44px);
  line-height: 0.98;
  letter-spacing: -0.035em;
  color: var(--color-on-dark);
}

.cover__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-top: 5px;
  font-family: var(--font-mono);
  font-size: 9px;
  color: rgba(255, 254, 254, 0.6);
}

.cover__meta svg {
  width: 11px;
  height: 11px;
}

.cover__bio {
  max-width: 48ch;
  margin-top: 9px;
  font-size: 12px;
  line-height: 1.55;
  color: rgba(255, 254, 254, 0.7);
}

.cover__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  width: 100%;
  margin-top: 2px;
}

.cover__ghost {
  border-color: rgba(255, 254, 254, 0.28);
  background: transparent;
  color: var(--color-on-dark);
}

.cover__ghost:hover {
  background: rgba(255, 254, 254, 0.08);
}

.cover__report {
  display: flex;
  flex-direction: column;
  gap: 9px;
  width: 100%;
  margin-top: 10px;
  padding: 12px 14px;
  border: 1px solid rgba(255, 254, 254, 0.22);
  border-radius: 14px;
  background: rgba(255, 254, 254, 0.07);
}

.cover__report p {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 254, 254, 0.75);
}

.cover__report-reasons {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.cover__report-cancel {
  border-color: rgba(255, 254, 254, 0.3);
  background: rgba(255, 254, 254, 0.14);
  color: var(--color-on-dark);
}

.passport {
  position: relative;
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  width: 172px;
  padding: 14px 15px;
  border: 1px solid rgba(216, 207, 186, 0.5);
  border-radius: 12px;
  background: var(--color-card);
  color: var(--color-ink);
  box-shadow: 0 14px 30px -18px rgba(0, 0, 0, 0.6);
  transform: rotate(1.5deg);
}

.passport::before {
  content: "";
  position: absolute;
  inset: 5px;
  border: 1px dashed color-mix(in srgb, var(--color-line-strong) 70%, transparent);
  border-radius: 8px;
  pointer-events: none;
}

.passport__top {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.passport__value {
  margin-top: 2px;
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 600;
  line-height: 0.9;
  letter-spacing: -0.04em;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.passport__label {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.passport__rank {
  margin-top: 5px;
  padding-top: 6px;
  border-top: 1px dashed var(--color-line);
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-ink-soft);
}

.stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0;
  margin: 14px 0 22px;
  padding: 14px 16px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
}

.stats > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-right: 10px;
}

.stats > div + div {
  padding-left: 14px;
  border-left: 1px solid var(--color-line);
}

.stats dt {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.stats dd {
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.stats dd small {
  margin-left: 2px;
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 500;
  color: var(--color-ink-mute);
}

.edit {
  display: flex;
  flex-direction: column;
  gap: 13px;
  margin-bottom: 22px;
}

.edit__hint {
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--color-ink-mute);
}

.edit__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.edit__avatar {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-paper);
}

.edit__avatar-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}

.edit__avatar-actions .btn {
  cursor: pointer;
}

/* El input del archivo está oculto: el anillo de foco se pinta en la label
   para que la navegación por teclado se vea igual que en un botón. */
.edit__avatar-actions .btn:focus-within {
  outline: 2px solid var(--color-moss);
  outline-offset: 2px;
}

.edit__avatar-actions .btn.is-busy {
  opacity: 0.6;
  pointer-events: none;
}

.edit__avatar-actions .s-hint {
  margin: 0;
}

.edit__avatar-remove {
  padding: 0;
  border: 0;
  background: none;
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.edit__avatar-remove:hover {
  color: var(--color-amber-ink);
}

.edit__handle {
  position: relative;
}

.edit__handle span {
  position: absolute;
  top: 50%;
  left: 12px;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--color-ink-mute);
  transform: translateY(-50%);
}

.edit__handle .s-input {
  padding-left: 26px;
}

.edit__reset {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  margin: 14px 0 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--color-line);
}

.edit__reset .s-hint {
  text-align: right;
}

.edit__reset-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  width: 100%;
}

.edit__loss {
  max-width: 52ch;
}

.edit__actions {
  display: flex;
  justify-content: flex-end;
  gap: 7px;
}

@media (max-width: 560px) {
  .edit__reset {
    align-items: stretch;
  }

  .edit__reset .s-hint {
    text-align: left;
  }

  .edit__reset-actions {
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
  }
}

.bitacora__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.bitacora__head h2 {
  font-size: 28px;
  letter-spacing: -0.025em;
}

.bitacora__head span {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.bitacora__list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.bitacora__tabs {
  display: flex;
  gap: 3px;
  width: fit-content;
  margin-bottom: 12px;
  padding: 3px;
  border: 1px solid var(--color-line);
  border-radius: 11px;
  background: var(--color-paper-2);
}

.bitacora__tabs button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 11px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  font-size: 11px;
  font-weight: 600;
  color: var(--color-ink-mute);
}

.bitacora__tabs button svg {
  width: 13px;
  height: 13px;
}

.bitacora__tabs button span {
  padding: 1px 5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-line) 55%, transparent);
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 500;
}

.bitacora__tabs button.is-active {
  background: var(--color-card);
  color: var(--color-ink);
  box-shadow: 0 1px 3px rgba(35, 35, 35, 0.14);
}

.bitacora__tabs button:focus-visible {
  outline: 2px solid var(--color-moss);
  outline-offset: 2px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.tile {
  position: relative;
  display: block;
  aspect-ratio: 1;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: 9px;
  background: var(--color-paper-2);
  text-decoration: none;
}

.tile > :deep(.post-art) {
  position: absolute;
  inset: 0;
}

.tile__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(20, 20, 20, 0.32) 0%, transparent 34%, transparent 52%, rgba(20, 20, 20, 0.78) 100%);
  opacity: 0.86;
  transition: opacity 0.18s ease;
}

.tile:hover .tile__shade {
  opacity: 1;
}

.tile:focus-visible {
  outline: 2px solid var(--color-moss);
  outline-offset: 2px;
}

.tile__top {
  position: absolute;
  top: 6px;
  right: 6px;
  display: flex;
  align-items: center;
  gap: 4px;
  color: #fffffe;
}

.tile__top svg {
  width: 13px;
  height: 13px;
}

.tile__top :deep(.park-badge) {
  border-color: rgba(255, 254, 254, 0.34);
  background: rgba(20, 40, 40, 0.6);
  color: #fffffe;
  backdrop-filter: blur(4px);
}

.tile__foot {
  position: absolute;
  right: 8px;
  bottom: 7px;
  left: 8px;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.tile__foot strong {
  display: -webkit-box;
  overflow: hidden;
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.3;
  color: #fffffe;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.5);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.tile__foot small {
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 9px;
  color: rgba(255, 254, 254, 0.78);
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 560px) {
  .grid {
    gap: 4px;
  }

  .tile {
    border-radius: 6px;
  }

  .tile__foot {
    right: 5px;
    bottom: 4px;
    left: 5px;
  }

  .tile__foot strong {
    font-size: 9.5px;
    -webkit-line-clamp: 1;
  }

  .tile__foot small {
    display: none;
  }
}

.reward {
  margin-top: 13px;
  padding-top: 12px;
  border-top: 1px dashed var(--color-line);
}

.reward__kind {
  display: block;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.reward strong {
  display: block;
  margin-top: 3px;
  font-family: var(--font-display);
  font-size: 15px;
  font-weight: 600;
  color: var(--color-ink);
}

.reward p {
  margin-top: 2px;
  font-size: 10.5px;
  line-height: 1.45;
  color: var(--color-ink-mute);
}

.rail-count {
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--color-ink-mute);
}

.badges {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.badges li {
  display: flex;
  align-items: center;
  gap: 8px;
}

.badges__icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-paper);
  color: var(--color-moss-dark);
}

.badges__icon svg {
  width: 14px;
  height: 14px;
}

.badges li div {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.badges strong {
  font-size: 11px;
  color: var(--color-ink);
}

.badges small {
  font-size: 9.5px;
  color: var(--color-ink-mute);
}

.routes {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.routes a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 4px;
  border-radius: 7px;
  font-size: 11.5px;
  color: var(--color-ink);
  text-decoration: none;
}

.routes a:hover {
  background: var(--color-paper);
  color: var(--color-moss-dark);
}

.routes a svg {
  width: 12px;
  height: 12px;
  flex: none;
  color: var(--color-ink-mute);
}

.rail-cta {
  background: var(--color-moss-soft);
  border-color: color-mix(in srgb, var(--color-moss) 25%, var(--color-line));
}

.rail-cta__kicker {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.rail-cta__text {
  margin: 5px 0 10px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--color-ink-soft);
}

@media (max-width: 767px) {
  .cover {
    flex-wrap: wrap;
    padding: 20px 17px;
    border-radius: 16px;
  }

  .passport {
    width: 100%;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 10px;
    transform: none;
  }

  .passport__value {
    margin: 0;
    font-size: 24px;
  }

  .passport__rank {
    width: 100%;
    margin-top: 0;
  }

  .stats {
    grid-template-columns: 1fr 1fr;
    gap: 12px 0;
  }

  .stats > div:nth-child(3),
  .stats > div:nth-child(5) {
    padding-left: 0;
    border-left: 0;
  }

  .edit__grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .cover__main {
    gap: 10px;
  }

  .cover :deep(.avatar) {
    width: 62px !important;
    height: 62px !important;
  }
}

.people-blocks {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.people-block h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 10px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.people-block h3 span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-river) 14%, transparent);
  color: var(--color-river);
  font-size: 9px;
}

.people-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.person-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
  transition: border-color 0.14s ease;
}

.person-row:hover {
  border-color: var(--color-line-strong);
}

.person-row__link {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
  flex: 1;
  color: inherit;
  text-decoration: none;
}

.person-row__id {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.person-row__id strong {
  font-size: 14.5px;
  font-weight: 600;
  color: var(--color-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.person-row__id small {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.03em;
  color: var(--color-ink-mute);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.person-row__follow {
  flex: none;
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.people-empty {
  margin: 0;
  padding: 14px 16px;
  border: 1px dashed var(--color-line-strong);
  border-radius: 14px;
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--color-ink-mute);
}

.cuenta__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.cuenta__entrar {
  margin-top: 10px;
}

.cuenta__sin-sesion {
  margin-top: 10px;
}

.cuenta-eliminada {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--color-ink-soft);
}

.cuenta-eliminar {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px dashed var(--color-line);
}

.cuenta-eliminar__titulo {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--color-alert-ink);
}

.cuenta-eliminar__titulo svg {
  width: 15px;
  height: 15px;
  flex: none;
}

.cuenta-eliminar .s-hint {
  margin: 0;
  max-width: 56ch;
}

.cuenta-eliminar__btn {
  border-color: color-mix(in srgb, var(--color-alert) 45%, var(--color-line));
  color: var(--color-alert-ink);
}

.cuenta-eliminar__btn:hover {
  border-color: var(--color-alert);
  background: var(--color-alert-soft);
  color: var(--color-alert-ink);
}

.cuenta-eliminar__confirm {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  max-width: 420px;
}

.cuenta-eliminar__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cuenta-eliminar__btn-final {
  border-color: var(--color-alert);
  background: var(--color-alert);
  color: var(--color-card);
}

.cuenta-eliminar__btn-final:hover:not(:disabled) {
  background: var(--color-alert-ink);
  border-color: var(--color-alert-ink);
  color: var(--color-card);
}

.cuenta-eliminar__btn-final:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
</style>
