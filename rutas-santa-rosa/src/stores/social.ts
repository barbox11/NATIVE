import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { PLACES } from '@/data/places'
import { ROUTES } from '@/data/routes'
import { rankFor, rankProgress, rankById, type Rank } from '@/data/ranks'
import { REPORT_STATUS } from '@/data/reports'
import {
  CURRENT_USER_ID,
  SEED_CHALLENGES,
  SEED_NOTIFICATIONS,
  SEED_POSTS,
  SEED_USERS,
} from '@/data/social'
import { record } from '@/lib/metrics'
import { scorePost } from '@/lib/points'
import { getAllPhotos, putPhotos, deletePhotos, clearPhotos, deletePhoto } from '@/lib/photos-db'
import {
  isToday,
  isWithinDays,
  monthKey,
  monthLabel,
  nextMonthStart,
} from '@/utils/time'
import type {
  AddPostResult,
  Challenge,
  FeedFilter,
  ModerationKind,
  ModerationLogAction,
  ModerationLogEntry,
  ModerationReport,
  NewPostInput,
  Post,
  ProfilePatch,
  SocialNotification,
  SocialUser,
} from '@/types/social'

const STORAGE_KEY = 'native.social.v2'
const LEGACY_KEY = 'native.social.v1'
const SAVE_DELAY = 240
const DEFAULT_FOLLOWING = ['u-valentina', 'u-mariana', 'u-lachagra']
/** Quiénes me siguen: da cara al grafo en el sentido inverso. */
const DEFAULT_FOLLOWERS = ['u-camilo', 'u-julian', 'u-sofia']
const USEFUL_PER_POST = 20

interface SocialState {
  version: 2
  /** Mes de la liga en curso (`YYYY-MM`). */
  leagueMonth: string
  users: SocialUser[]
  posts: Post[]
  following: string[]
  /** Ids de quienes me siguen (grafo inverso). */
  followers: string[]
  challenges: Challenge[]
  notifications: SocialNotification[]
  claimedRewards: string[]
  /** true tras completar (o saltar) la bienvenida de 3 pasos. */
  onboarded: boolean
  /** Cola de moderación: denuncias de entradas y usuarios. */
  moderation: ModerationReport[]
  /** Registro inmutable de decisiones: se añade, nunca se reescribe. */
  moderationLog: ModerationLogEntry[]
}

export interface UsefulResult {
  active: boolean
  awarded: number
  capped: boolean
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function emptyState(): SocialState {
  return {
    version: 2,
    leagueMonth: monthKey(),
    users: clone(SEED_USERS),
    posts: clone(SEED_POSTS),
    following: [...DEFAULT_FOLLOWING],
    followers: [...DEFAULT_FOLLOWERS],
    challenges: clone(SEED_CHALLENGES),
    notifications: clone(SEED_NOTIFICATIONS),
    claimedRewards: [],
    onboarded: false,
    moderation: [],
    moderationLog: [],
  }
}

function normalizeUsers(raw: unknown): SocialUser[] {
  if (!Array.isArray(raw)) return clone(SEED_USERS)

  const users = raw.map((item) => {
    const user = item as SocialUser & { weeklyHuellas?: number }
    return {
      ...user,
      monthlyHuellas:
        typeof user.monthlyHuellas === 'number'
          ? user.monthlyHuellas
          : (user.weeklyHuellas ?? 0),
      followers: typeof user.followers === 'number' ? user.followers : 0,
      stats: user.stats ?? { outings: 0, distanceKm: 0, elevationGainM: 0 },
      avatarSrc: typeof user.avatarSrc === 'string' ? user.avatarSrc : undefined,
    } as SocialUser
  })

  for (const seed of SEED_USERS) {
    if (!users.some((user) => user.id === seed.id)) users.push(clone(seed))
  }
  return users
}

function normalizePosts(raw: unknown): Post[] {
  if (!Array.isArray(raw)) return clone(SEED_POSTS)

  return raw.map((item) => {
    const post = item as Post & { bravo?: string[] }
    const useful = Array.isArray(post.useful)
      ? post.useful
      : Array.isArray(post.bravo)
        ? post.bravo
        : []

    return {
      ...post,
      useful,
      usefulPoints:
        typeof post.usefulPoints === 'number'
          ? post.usefulPoints
          : Math.min(USEFUL_PER_POST, useful.length * 2),
      usefulAwarded: Array.isArray(post.usefulAwarded) ? post.usefulAwarded : [...useful],
      photos: Array.isArray(post.photos) ? post.photos : [],
      comments: Array.isArray(post.comments) ? post.comments : [],
      savedBy: Array.isArray(post.savedBy) ? post.savedBy : [],
      tags: Array.isArray(post.tags) ? post.tags : [],
      verified: Boolean(post.verified),
      visibility: post.visibility === 'seguidores' ? 'seguidores' : 'publico',
      hidden: post.hidden === true,
    } as Post
  })
}

function mergeSeedPosts(posts: Post[]): Post[] {
  const ids = new Set(posts.map((post) => post.id))
  const merged = [...posts]
  for (const seed of SEED_POSTS) {
    if (!ids.has(seed.id)) merged.push(clone(seed))
  }
  return merged
}

function normalizeNotifications(raw: unknown): SocialNotification[] {
  if (!Array.isArray(raw)) return clone(SEED_NOTIFICATIONS)

  return raw.map((item) => {
    const notification = item as unknown as Record<string, unknown> & { kind?: string }
    return {
      ...notification,
      kind:
        notification.kind === 'bravo'
          ? 'useful'
          : (notification.kind ?? 'post'),
    } as unknown as SocialNotification
  })
}

function normalizeModeration(raw: unknown): ModerationReport[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is ModerationReport => {
    const report = item as ModerationReport
    return Boolean(report && report.id && report.targetId && report.status)
  })
}

const MODERATION_LOG_ACTIONS: ModerationLogAction[] = [
  'ocultar',
  'descartar',
  'restaurar',
  'reportar',
]

function normalizeModerationLog(raw: unknown): ModerationLogEntry[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is ModerationLogEntry => {
      const entry = item as ModerationLogEntry
      return Boolean(
        entry &&
          typeof entry.at === 'string' &&
          typeof entry.actorId === 'string' &&
          typeof entry.targetLabel === 'string' &&
          MODERATION_LOG_ACTIONS.includes(entry.action),
      )
    })
    .map((entry) => ({
      at: entry.at,
      actorId: entry.actorId,
      action: entry.action,
      targetLabel: entry.targetLabel,
      ...(typeof entry.reason === 'string' && entry.reason ? { reason: entry.reason } : {}),
    }))
}

/** Reinicia la liga si cambió el mes, sin tocar las huellas acumuladas del rango. */
function ensureMonth(target: SocialState, now = new Date()): SocialState {
  const current = monthKey(now)
  if (target.leagueMonth === current) return target

  target.leagueMonth = current
  for (const user of target.users) user.monthlyHuellas = 0
  const endsAt = nextMonthStart(now).toISOString()
  for (const challenge of target.challenges) {
    challenge.current = 0
    challenge.claimed = false
    challenge.endsAt = endsAt
  }
  return target
}

function migrateLegacy(parsed: Partial<SocialState> & Record<string, unknown>): SocialState {
  return ensureMonth({
    version: 2,
    leagueMonth: typeof parsed.leagueMonth === 'string' ? parsed.leagueMonth : monthKey(),
    users: normalizeUsers(parsed.users),
    posts: mergeSeedPosts(normalizePosts(parsed.posts)),
    following: Array.isArray(parsed.following) ? parsed.following : [...DEFAULT_FOLLOWING],
    followers: Array.isArray(parsed.followers) ? parsed.followers : [...DEFAULT_FOLLOWERS],
    challenges: Array.isArray(parsed.challenges)
      ? (parsed.challenges as Challenge[])
      : clone(SEED_CHALLENGES),
    notifications: normalizeNotifications(parsed.notifications),
    claimedRewards: Array.isArray(parsed.claimedRewards)
      ? (parsed.claimedRewards as string[])
      : [],
    onboarded: parsed.onboarded === true,
    moderation: normalizeModeration(parsed.moderation),
    moderationLog: normalizeModerationLog(parsed.moderationLog),
  })
}

function readStorage(): SocialState {
  if (typeof window === 'undefined') return emptyState()
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_KEY)
    if (!raw) return emptyState()

    const parsed = JSON.parse(raw) as Partial<SocialState> & Record<string, unknown>

    if (parsed.version !== 2) return migrateLegacy(parsed)

    /* Versión 2 ya escrita: el contenido persistido manda. Aquí NO se
       reinsertan las entradas semilla que falten — si el usuario borró
       p09/p10/p22, vuelven a leerse borradas. El merge sigue vivo en la
       migración desde v1 (donde el estado no sabía de esas entradas). */
    return ensureMonth({
      version: 2,
      leagueMonth:
        typeof parsed.leagueMonth === 'string' ? parsed.leagueMonth : monthKey(),
      users: normalizeUsers(parsed.users),
      posts: normalizePosts(parsed.posts),
      following: Array.isArray(parsed.following) ? parsed.following : [...DEFAULT_FOLLOWING],
      followers: Array.isArray(parsed.followers) ? parsed.followers : [...DEFAULT_FOLLOWERS],
      challenges: Array.isArray(parsed.challenges)
        ? (parsed.challenges as Challenge[])
        : clone(SEED_CHALLENGES),
      notifications: normalizeNotifications(parsed.notifications),
      claimedRewards: Array.isArray(parsed.claimedRewards)
        ? (parsed.claimedRewards as string[])
        : [],
      onboarded: parsed.onboarded === true,
      moderation: normalizeModeration(parsed.moderation),
      moderationLog: normalizeModerationLog(parsed.moderationLog),
    })
  } catch {
    return emptyState()
  }
}

function uid(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${random}`
}

function sanitizeHandle(value: string): string {
  return value
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 24)
}

export const useSocialStore = defineStore('social', () => {
  const state = ref<SocialState>(readStorage())
  const feedFilter = ref<FeedFilter>('parati')
  /* Ámbito territorial del feed: cuando llegas desde una ruta o un lugar,
     el feed se cierra a ese territorio y puede volver a la vista general. */
  const feedScope = ref<{ kind: 'ruta' | 'lugar'; id: string } | null>(null)
  /** Rango recién alcanzado: alimenta la tarjeta de ascenso. */
  const rankUpNotice = ref<Rank | null>(null)
  /** Se enciende cuando el navegador ya no acepta más datos (cuota llena). */
  const storageFull = ref(false)

  let saveTimer = 0

  /* Las fotos (de entradas y avatares) viven en IndexedDB; en localStorage
     solo queda el texto. Así la cuota deja de llenarse con base64 y las
     imágenes no se pierden al recargar. Solo se apagan las fotos que ya
     están escritas allí: si IndexedDB falla, la foto viaja en el estado
     como antes. Sin IndexedDB se conserva el comportamiento anterior. */
  const photosInIdb = typeof indexedDB !== 'undefined'
  /** Ids de fotos confirmadas en IndexedDB: las únicas que no viajan en JSON. */
  const persistedPhotos = new Set<string>()

  function photoEntries(): Array<{ id: string; src: string }> {
    const entries: Array<{ id: string; src: string }> = []
    for (const post of state.value.posts) {
      for (const photo of post.photos) {
        if (photo.src) entries.push({ id: photo.id, src: photo.src })
      }
    }
    for (const user of state.value.users) {
      if (user.avatarSrc) entries.push({ id: `avatar:${user.id}`, src: user.avatarSrc })
    }
    return entries
  }

  /**
   * Estado para el JSON de localStorage. Con IndexedDB vivo las fotos nunca
   * viajan en base64: el `src` se queda fuera del texto — o se recupera de
   * IndexedDB al cargar, o (si IndexedDB no pudo guardarla) la foto sigue
   * viva solo en memoria durante la sesión.
   */
  function textOnly() {
    return {
      ...state.value,
      posts: state.value.posts.map((post) => ({
        ...post,
        photos: post.photos.map((photo) =>
          photosInIdb ? { ...photo, src: undefined } : photo,
        ),
      })),
      users: state.value.users.map((user) =>
        user.avatarSrc && photosInIdb ? { ...user, avatarSrc: undefined } : user,
      ),
    }
  }

  function writeText() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(textOnly()))
      storageFull.value = false
    } catch {
      // Si ni el texto cabe, la sesión sigue funcionando en memoria.
      storageFull.value = true
    }
  }

  async function persistNow() {
    if (typeof window === 'undefined') return

    if (photosInIdb) {
      /* Orden de guardado: PRIMERO IndexedDB, DESPUÉS el texto. Antes era
         al revés y el JSON salía con el base64 de las fotos pendientes;
         si putPhotos no confirmaba, ese base64 se quedaba en localStorage
         sin reescribirse. Ahora writeText() solo corre con las fotos ya
         resueltas, y si IndexedDB falla no se rellena el JSON: la foto se
         conserva en memoria y se marca storageFull. */
      const pending = photoEntries().filter((entry) => !persistedPhotos.has(entry.id))
      let idbOk = true
      if (pending.length) {
        try {
          const written = await putPhotos(pending)
          for (const id of written) persistedPhotos.add(id)
          if (written.length !== pending.length) idbOk = false
        } catch {
          idbOk = false
        }
      }
      writeText()
      if (!idbOk) storageFull.value = true
      return
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.value))
      storageFull.value = false
      return
    } catch {
      // La cuota se llena sobre todo con las fotos en base64. Se reintenta sin
      // ellas para no perder el texto ni las huellas.
    }

    try {
      const withoutPhotos = {
        ...state.value,
        posts: state.value.posts.map((post) => ({ ...post, photos: [] })),
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(withoutPhotos))
    } catch {
      // Si aun así no cabe, la sesión sigue funcionando en memoria.
    }
    storageFull.value = true
  }

  /** Cola de escrituras: un persist espera al anterior para no pisar el JSON. */
  let persistChain: Promise<void> = Promise.resolve()

  function persist() {
    if (typeof window === 'undefined') return
    persistChain = persistChain.catch(() => undefined).then(persistNow)
  }

  /** Devuelve a las fotos su `src` desde IndexedDB tras cargar el estado. */
  async function hydratePhotos() {
    if (!photosInIdb) return
    const stored = await getAllPhotos()
    for (const id of stored.keys()) persistedPhotos.add(id)
    if (!stored.size) return

    let changed = false
    for (const post of state.value.posts) {
      for (const photo of post.photos) {
        if (!photo.src && stored.has(photo.id)) {
          photo.src = stored.get(photo.id)
          changed = true
        }
      }
    }
    for (const user of state.value.users) {
      const key = `avatar:${user.id}`
      if (!user.avatarSrc && stored.has(key)) {
        user.avatarSrc = stored.get(key)
        changed = true
      }
    }
    /* Solo se repara lo que faltaba: si no cambió nada no se reescribe nada. */
    if (changed) void persist()
  }

  void hydratePhotos()

  watch(
    state,
    () => {
      if (typeof window === 'undefined') return
      window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(persist, SAVE_DELAY)
    },
    { deep: true },
  )

  function syncMonth() {
    if (state.value.leagueMonth !== monthKey()) ensureMonth(state.value)
  }

  const me = computed<SocialUser>(
    () =>
      state.value.users.find((user) => user.id === CURRENT_USER_ID) ?? state.value.users[0],
  )

  const myRank = computed<Rank>(() => rankFor(me.value.huellas))
  const myProgress = computed(() => rankProgress(me.value.huellas))
  const leagueLabel = computed(() => monthLabel(state.value.leagueMonth))

  const sortedByRecent = (posts: Post[]) =>
    [...posts].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))

  /* Visibilidad: una entrada "para seguidores" solo se muestra si es mía o
     de quien sigo. Sin este filtro, la opción del compositor promete una
     privacidad que no cumple. Las ocultadas por moderación no aparecen en
     ninguna lista pública: solo quedan su ficha y el aviso a quien la mira. */
  const isVisiblePost = (post: Post) =>
    !post.hidden &&
    (post.visibility !== 'seguidores' ||
      post.authorId === CURRENT_USER_ID ||
      state.value.following.includes(post.authorId))

  /** Entradas visibles de una ruta: alimenta la bitácora de la ficha. */
  function visiblePostsForRoute(routeId: string): Post[] {
    return sortedByRecent(
      state.value.posts.filter((post) => post.routeId === routeId && isVisiblePost(post)),
    )
  }

  /** Entradas visibles de un lugar: el contador de la ficha del lugar. */
  function visiblePostsForPlace(placeId: string): number {
    return state.value.posts.filter(
      (post) => post.placeId === placeId && isVisiblePost(post),
    ).length
  }

  function setFeedScope(kind: 'ruta' | 'lugar', id: string) {
    feedScope.value = { kind, id }
  }

  function clearFeedScope() {
    feedScope.value = null
  }

  const feedPosts = computed<Post[]>(() => {
    /* Visibilidad: una entrada "para seguidores" solo se muestra en el feed si
       es mía o de quien sigo. Sin este filtro, la opción del compositor
       promete una privacidad que no cumple. */
    let list = state.value.posts.filter(isVisiblePost)

    if (feedScope.value?.kind === 'ruta') {
      list = list.filter((post) => post.routeId === feedScope.value?.id)
    } else if (feedScope.value?.kind === 'lugar') {
      list = list.filter((post) => post.placeId === feedScope.value?.id)
    }

    if (feedFilter.value === 'siguiendo') {
      list = list.filter(
        (post) =>
          post.authorId === CURRENT_USER_ID || state.value.following.includes(post.authorId),
      )
    } else if (feedFilter.value === 'salidas') {
      list = list.filter((post) => post.type === 'salida')
    } else if (feedFilter.value === 'reportes') {
      list = list.filter((post) => post.type === 'reporte')
    } else if (feedFilter.value === 'parati') {
      /* "Para ti" con criterio mínimo y honesto: lo que más conversa (útiles +
         comentarios) y con preferencia por lo reciente. Es un ranking, no un
         orden cronológico con otro nombre — y es estable: seguir o dejar de
         seguir no reordena la lista bajo el cursor del lector. */
      const DAY = 86_400_000
      const now = Date.now()
      const score = (post: Post) => {
        const buzz = Math.min(post.useful.length, 20) + post.comments.length * 2
        const ageDays = (now - +new Date(post.createdAt)) / DAY
        const fresh = Math.max(0, 3 - ageDays)
        return buzz * 2 + fresh * 10
      }
      return [...list].sort((a, b) => score(b) - score(a))
    }
    return sortedByRecent(list)
  })

  const myPosts = computed<Post[]>(() =>
    sortedByRecent(
      state.value.posts.filter(
        (post) => post.authorId === CURRENT_USER_ID && !post.hidden,
      ),
    ),
  )

  const savedPosts = computed<Post[]>(() =>
    sortedByRecent(
      state.value.posts.filter(
        (post) => post.savedBy.includes(CURRENT_USER_ID) && !post.hidden,
      ),
    ),
  )

  const leaderboardMonthly = computed<SocialUser[]>(() =>
    [...state.value.users].sort((a, b) => b.monthlyHuellas - a.monthlyHuellas),
  )

  const leaderboardAll = computed<SocialUser[]>(() =>
    [...state.value.users].sort((a, b) => b.huellas - a.huellas),
  )

  const myMonthlyPosition = computed(
    () => leaderboardMonthly.value.findIndex((user) => user.id === CURRENT_USER_ID) + 1,
  )

  const followingUsers = computed<SocialUser[]>(() =>
    state.value.following
      .map((id) => state.value.users.find((user) => user.id === id))
      .filter((user): user is SocialUser => Boolean(user)),
  )

  const followersUsers = computed<SocialUser[]>(() =>
    state.value.followers
      .map((id) => state.value.users.find((user) => user.id === id))
      .filter((user): user is SocialUser => Boolean(user)),
  )

  /* El contador de mi perfil refleja la lista real de seguidores: si el
     número y la lista divergen, una de las dos miente en pantalla. */
  watch(
    () => state.value.followers,
    () => {
      me.value.followers = followersUsers.value.length
    },
    { immediate: true },
  )

  const commentsThisWeek = computed(() =>
    state.value.posts
      .flatMap((post) => post.comments)
      .filter(
        (comment) =>
          comment.authorId === CURRENT_USER_ID && isWithinDays(comment.createdAt, 7),
      ).length,
  )

  const dailyPosts = computed(() =>
    state.value.posts.filter(
      (post) => post.authorId === CURRENT_USER_ID && isToday(post.createdAt),
    ).length,
  )

  const unreadCount = computed(
    () => state.value.notifications.filter((notification) => !notification.read).length,
  )

  const globalStats = computed(() => {
    const outings = state.value.posts.filter(
      (post) =>
        post.type === 'salida' &&
        monthKey(post.createdAt) === state.value.leagueMonth,
    )
    const reports = state.value.posts.filter(
      (post) =>
        post.type === 'reporte' &&
        monthKey(post.createdAt) === state.value.leagueMonth,
    )
    return {
      members: state.value.users.length,
      outingsMonth: outings.length,
      kmMonth: Math.round(
        outings.reduce((sum, post) => sum + (post.stats?.distanceKm ?? 0), 0),
      ),
      reportsMonth: reports.length,
      verified: state.value.posts.filter((post) => post.verified).length,
    }
  })

  const nextReset = computed(() => nextMonthStart().toISOString())

  const myBadges = computed(() => {
    const posts = myPosts.value
    const badges = [
      { id: 'bienvenida', label: 'Bienvenido', detail: 'Perfil NATIVE creado', icon: 'sprout' },
    ]
    if (posts.length > 0) {
      badges.push({
        id: 'primera',
        label: 'Primera salida',
        detail: 'Registraste tu primera salida',
        icon: 'footprints',
      })
    }
    if (posts.length >= 3) {
      badges.push({
        id: 'tres',
        label: 'Tres veredas',
        detail: 'Tres salidas publicadas',
        icon: 'route',
      })
    }
    if (posts.some((post) => post.photos.length > 0)) {
      badges.push({
        id: 'foto',
        label: 'Fotógrafo de niebla',
        detail: 'Compartiste una foto de campo',
        icon: 'camera',
      })
    }
    if (posts.some((post) => post.body.trim().length >= 120)) {
      badges.push({
        id: 'relato',
        label: 'Narrador',
        detail: 'Escribiste un relato completo',
        icon: 'pen',
      })
    }
    if (posts.some((post) => post.type === 'reporte')) {
      badges.push({
        id: 'reporte',
        label: 'Ojo de baquiano',
        detail: 'Reportaste un cambio en el camino',
        icon: 'mountain',
      })
    }
    if (myRank.value.index >= 3) {
      badges.push({
        id: 'explorador',
        label: 'Explorador',
        detail: 'Alcanzaste el tercer rango',
        icon: 'compass',
      })
    }
    if (myRank.value.index >= 5) {
      badges.push({
        id: 'guia',
        label: 'Guía de Montaña',
        detail: 'Alcanzaste el quinto rango',
        icon: 'mountain',
      })
    }
    if (myRank.value.index >= 7) {
      badges.push({
        id: 'baquiano',
        label: 'Baquiano',
        detail: 'Alcanzaste el séptimo rango',
        icon: 'badge',
      })
    }
    if (myRank.value.index >= 8) {
      badges.push({
        id: 'leyenda',
        label: 'Leyenda de Santa Rosa',
        detail: 'Alcanzaste el rango más alto',
        icon: 'crown',
      })
    }
    return badges
  })

  function userById(id: string): SocialUser {
    return state.value.users.find((user) => user.id === id) ?? me.value
  }

  function postById(id: string): Post | undefined {
    return state.value.posts.find((post) => post.id === id)
  }

  function userByHandle(handle: string): SocialUser | undefined {
    return state.value.users.find((user) => user.handle === handle)
  }

  function isFollowing(id: string): boolean {
    return state.value.following.includes(id)
  }

  function toggleFollow(id: string) {
    if (id === CURRENT_USER_ID) return
    const target = state.value.users.find((user) => user.id === id)
    if (!target) return
    const index = state.value.following.indexOf(id)
    if (index >= 0) {
      state.value.following.splice(index, 1)
      target.followers = Math.max(0, target.followers - 1)
    } else {
      state.value.following.unshift(id)
      target.followers += 1
      /* Métrica de activación: al alcanzar 3 seguimientos. */
      if (state.value.following.length === 3) record('followed_3')
      /* Acuse honesto de la acción: confirma el seguimiento y deja un atajo
         a la bitácora de quien acabas de seguir. */
      pushNotification({
        kind: 'follow',
        text: `Ahora sigues a ${target.name}. Sus entradas aparecen en «Siguiendo».`,
        href: `/perfil/${target.handle}`,
      })
    }
  }

  function isUseful(post: Post): boolean {
    return post.useful.includes(CURRENT_USER_ID)
  }

  /**
   * Marca o desmarca una entrada como útil. El autor recibe 2 huellas por persona,
   * con un tope de 20 por entrada. Quitar el “Útil” no devuelve las huellas.
   */
  function toggleUseful(postId: string): UsefulResult {
    const post = postById(postId)
    if (!post || post.authorId === CURRENT_USER_ID) {
      return { active: false, awarded: 0, capped: false }
    }

    const index = post.useful.indexOf(CURRENT_USER_ID)
    if (index >= 0) {
      post.useful.splice(index, 1)
      return { active: false, awarded: 0, capped: post.usefulPoints >= USEFUL_PER_POST }
    }

    post.useful.unshift(CURRENT_USER_ID)
    let awarded = 0

    if (!post.usefulAwarded.includes(CURRENT_USER_ID)) {
      post.usefulAwarded.push(CURRENT_USER_ID)
      awarded = Math.min(2, Math.max(0, USEFUL_PER_POST - post.usefulPoints))
      if (awarded > 0) {
        post.usefulPoints += awarded
        const author = userById(post.authorId)
        author.huellas += awarded
        author.monthlyHuellas += awarded
      }
    }

    /* Aviso al autor: marcar «útil» llega a su campana con el mismo
       mecanismo que el resto de notificaciones del store. */
    const postAuthor = userById(post.authorId)
    pushNotification({
      kind: 'useful',
      text:
        awarded > 0
          ? `Marcaste como útil “${post.title}”. ${postAuthor.name} recibió ${awarded} huellas.`
          : `Marcaste como útil “${post.title}”. ${postAuthor.name} fue avisado.`,
      href: `/comunidad/${post.id}`,
    })

    return {
      active: true,
      awarded,
      capped: post.usefulPoints >= USEFUL_PER_POST,
    }
  }

  /** Confirma que un reporte sigue vigente, o retira la confirmación. */
  function toggleReportConfirmation(postId: string): { ok: boolean; active: boolean; count: number } {
    const post = postById(postId)
    if (!post?.report || post.authorId === CURRENT_USER_ID) {
      return { ok: false, active: false, count: post?.report?.confirmations.length ?? 0 }
    }

    const index = post.report.confirmations.indexOf(CURRENT_USER_ID)
    if (index >= 0) post.report.confirmations.splice(index, 1)
    else post.report.confirmations.unshift(CURRENT_USER_ID)
    post.report.updatedAt = new Date().toISOString()

    return {
      ok: true,
      active: index < 0,
      count: post.report.confirmations.length,
    }
  }

  function isSaved(post: Post): boolean {
    return post.savedBy.includes(CURRENT_USER_ID)
  }

  function toggleSave(postId: string) {
    const post = postById(postId)
    if (!post) return
    const index = post.savedBy.indexOf(CURRENT_USER_ID)
    if (index >= 0) post.savedBy.splice(index, 1)
    else post.savedBy.unshift(CURRENT_USER_ID)
  }

  function pushNotification(
    notification: Pick<SocialNotification, 'kind' | 'text' | 'href'>,
  ) {
    state.value.notifications.unshift({
      id: uid('n'),
      kind: notification.kind,
      text: notification.text,
      href: notification.href,
      createdAt: new Date().toISOString(),
      read: false,
    })
    state.value.notifications = state.value.notifications.slice(0, 40)
  }

  function addPoints(points: number): Rank | null {
    if (points <= 0) return null
    syncMonth()
    const before = rankFor(me.value.huellas)
    me.value.huellas += points
    me.value.monthlyHuellas += points
    const after = rankFor(me.value.huellas)
    if (after.id !== before.id) {
      rankUpNotice.value = after
      return after
    }
    return null
  }

  function dismissRankUp() {
    rankUpNotice.value = null
  }

  function addComment(postId: string, body: string, parentId?: string): number {
    const post = postById(postId)
    if (!post) return 0
    const text = body.trim().slice(0, 500)
    if (text.length < 2) return 0

    /* Respuestas de un nivel: si el padre ya es una respuesta, se cuelga
       del hilo principal para que la conversación no se anide sin fin. */
    let parent = parentId ? post.comments.find((item) => item.id === parentId) : undefined
    if (parent?.parentId) {
      parent = post.comments.find((item) => item.id === parent?.parentId)
    }

    const beforeCount = commentsThisWeek.value
    post.comments.push({
      id: uid('c'),
      authorId: CURRENT_USER_ID,
      body: text,
      createdAt: new Date().toISOString(),
      ...(parent ? { parentId: parent.id } : {}),
    })

    /* Aviso al autor de la entrada: es el mismo mecanismo (y el mismo tipo)
       que el resto del store. Si el autor soy yo, no me aviso a mí mismo. */
    if (post.authorId !== CURRENT_USER_ID) {
      const author = userById(post.authorId)
      pushNotification({
        kind: 'comment',
        text: `Comentaste “${post.title}”. ${author.name} fue avisado de tu mensaje.`,
        href: `/comunidad/${post.id}`,
      })
    }

    /* Métrica de activación: comentario raíz o respuesta. */
    record(parent ? 'replied' : 'commented', { postType: post.type })

    let gained = 0
    if (text.length >= 8 && beforeCount < 20) {
      gained = 5
      const rankUp = addPoints(gained)
      if (rankUp) {
        pushNotification({
          kind: 'rank',
          text: `Subiste a ${rankUp.name}. Revisa lo que desbloqueaste.`,
          href: '/rangos',
        })
      }
    }
    return gained
  }

  /** Edita un comentario propio sin alterar fecha, autor ni hilo. */
  function updateComment(postId: string, commentId: string, body: string): boolean {
    const post = postById(postId)
    if (!post) return false

    const comment = post.comments.find((item) => item.id === commentId)
    if (!comment) return false
    if (comment.authorId !== 'me') return false

    if (typeof body !== 'string') return false
    const text = body.trim()
    if (text.length < 2 || text.length > 500) return false

    comment.body = text
    return true
  }

  /**
   * Borra un comentario propio. Las respuestas ajenas que colgaban de él
   * no se pierden: suben al hilo principal en lugar de desaparecer.
   */
  function deleteComment(postId: string, commentId: string): boolean {
    const post = postById(postId)
    if (!post) return false
    const index = post.comments.findIndex((item) => item.id === commentId)
    if (index < 0) return false
    if (post.comments[index].authorId !== CURRENT_USER_ID) return false

    post.comments.splice(index, 1)
    for (const reply of post.comments) {
      if (reply.parentId === commentId) reply.parentId = undefined
    }
    return true
  }

  function addPost(input: NewPostInput): AddPostResult {
    syncMonth()
    const route = input.routeId ? ROUTES.find((item) => item.id === input.routeId) : undefined
    const place = input.placeId ? PLACES.find((item) => item.id === input.placeId) : undefined
    const category = route?.category ?? place?.category ?? 'sendero'
    const stats = route
      ? {
          distanceKm: route.distanceKm,
          elevationGainM: route.elevationGainM,
          durationMin: route.durationMin,
        }
      : place
        ? {
            distanceKm: place.distanceKm,
            elevationGainM: place.elevationGainM,
            durationMin: place.durationMin,
          }
        : undefined

    const isNewRoute = Boolean(
      route && !state.value.posts.some(
        (post) => post.authorId === CURRENT_USER_ID && post.routeId === route.id,
      ),
    )
    const dailyCount = dailyPosts.value
    const score = scorePost({
      type: input.type,
      distanceKm: stats?.distanceKm,
      elevationGainM: stats?.elevationGainM,
      body: input.body,
      photos: input.photos.length,
      isNewRoute,
      dailyCount,
    })

    const status = input.reportStatus ? REPORT_STATUS[input.reportStatus] : undefined
    const post: Post = {
      id: uid('p'),
      authorId: CURRENT_USER_ID,
      type: input.type,
      title: input.title.trim().slice(0, 120),
      body: input.body.trim().slice(0, 1200),
      category,
      routeId: route?.id,
      placeId: place?.id,
      location: route?.name ?? place?.name ?? 'Santa Rosa de Cabal',
      stats,
      photos: input.photos.slice(0, 6),
      createdAt: new Date().toISOString(),
      useful: [],
      usefulPoints: 0,
      usefulAwarded: [],
      comments: [],
      savedBy: [],
      tags: [],
      verified: false,
      visibility: input.visibility,
      protectedAreaId: input.protectedAreaId,
      guide: input.guide,
    }

    if (input.type === 'reporte' && status) {
      post.report = {
        status: status.id,
        severity: status.severity,
        confirmations: [],
        updatedAt: post.createdAt,
      }
    }

    state.value.posts.unshift(post)

    /* Métrica de activación: publicación, con su tipo. */
    record('published', { type: post.type })

    if (post.type === 'salida') {
      me.value.stats.outings += 1
      me.value.stats.distanceKm += stats?.distanceKm ?? 0
      me.value.stats.elevationGainM += stats?.elevationGainM ?? 0
    }

    for (const challenge of state.value.challenges) {
      if (challenge.claimed) continue
      if (challenge.unit === 'salidas' && post.type === 'salida') challenge.current += 1
      if (challenge.unit === 'km' && post.type === 'salida') {
        challenge.current += stats?.distanceKm ?? 0
      }
      if (challenge.unit === 'fotos' && post.photos.length > 0) challenge.current += 1
      if (challenge.unit === 'reportes' && post.type === 'reporte') challenge.current += 1
      challenge.current = Math.min(challenge.current, challenge.target)
    }

    const rankUp = addPoints(score.total)

    pushNotification({
      kind: 'post',
      text: score.capped
        ? 'Tu publicación quedó registrada, pero no sumó huellas: ya llevas dos hoy.'
        : `“${post.title}” sumó ${score.total} huellas.`,
      href: `/comunidad/${post.id}`,
    })

    if (rankUp) {
      pushNotification({
        kind: 'rank',
        text: `Subiste a ${rankUp.name}. Se desbloquearon nuevas capacidades.`,
        href: '/rangos',
      })
    }

    return {
      post,
      gained: score.total,
      potential: score.potential,
      capped: score.capped,
      rankUp: rankUp?.name ?? null,
    }
  }

  function updateProfile(patch: ProfilePatch): { ok: boolean; error?: string } {
    const name = patch.name.trim().slice(0, 40)
    const handle = sanitizeHandle(patch.handle)
    const bio = patch.bio.trim().slice(0, 160)

    if (name.length < 2) return { ok: false, error: 'Escribe un nombre de al menos 2 letras.' }
    if (handle.length < 3) return { ok: false, error: 'El usuario necesita 3 caracteres.' }

    const taken = state.value.users.some(
      (user) => user.id !== CURRENT_USER_ID && user.handle === handle,
    )
    if (taken) return { ok: false, error: 'Ese usuario ya está ocupado.' }

    me.value.name = name
    me.value.handle = handle
    me.value.bio = bio
    /* Métrica de activación: guardar perfil por primera vez (dedup interno). */
    record('profile_registered', { handle })
    return { ok: true }
  }

  /**
   * Foto de perfil: ya viene comprimida (320 px). Se guarda también en
   * IndexedDB vía persist, así que sobrevive a recargar la página.
   */
  function setAvatar(dataUrl: string): { ok: boolean; error?: string } {
    if (!dataUrl.startsWith('data:image/')) {
      return { ok: false, error: 'Ese archivo no es una imagen.' }
    }
    /* 400 KB es un techo generoso para 320 px en JPEG: si pasa, algo salió
       mal en la compresión y no tiene sentido guardarlo. */
    if (dataUrl.length > 400_000) {
      return { ok: false, error: 'La imagen pesa demasiado. Prueba con otra.' }
    }
    me.value.avatarSrc = dataUrl
    /* La clave de IndexedDB es la misma: hay que reescribirla con la foto
       nueva (si no, seguiría llegando la anterior al recargar). */
    persistedPhotos.delete(`avatar:${CURRENT_USER_ID}`)
    return { ok: true }
  }

  function removeAvatar() {
    delete me.value.avatarSrc
    if (photosInIdb) void deletePhoto(`avatar:${CURRENT_USER_ID}`)
    persistedPhotos.delete(`avatar:${CURRENT_USER_ID}`)
  }

  function updatePost(
    id: string,
    patch: { title: string; body: string; tags: string; visibility: 'publico' | 'seguidores' },
  ): { ok: boolean; error?: string } {
    const post = postById(id)
    if (!post || post.authorId !== CURRENT_USER_ID) {
      return { ok: false, error: 'Solo puedes editar tus propias entradas.' }
    }

    const title = patch.title.trim()
    const body = patch.body.trim()
    if (title.length < 4) return { ok: false, error: 'El titular necesita al menos 4 caracteres.' }
    if (body.length < 10) return { ok: false, error: 'El relato necesita al menos 10 caracteres.' }

    post.title = title
    post.body = body
    post.tags = patch.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 6)
    post.visibility = patch.visibility
    return { ok: true }
  }

  /**
   * Borra una entrada propia. Las huellas que otros entregaron se retiran
   * para no dejar puntos huérfanos en la liga.
   */
  function deletePost(id: string): boolean {
    const index = state.value.posts.findIndex((post) => post.id === id)
    if (index < 0) return false
    const post = state.value.posts[index]
    if (post.authorId !== CURRENT_USER_ID) return false

    if (post.usefulPoints > 0) {
      me.value.huellas = Math.max(0, me.value.huellas - post.usefulPoints)
      me.value.monthlyHuellas = Math.max(0, me.value.monthlyHuellas - post.usefulPoints)
    }

    /* Las fotos de la entrada ya no tienen dueño: si ninguna otra entrada
       comparte su id, se borran también de IndexedDB para no dejar
       huérfanos ocupando cuota. */
    if (photosInIdb && post.photos.length) {
      const stillUsed = new Set(
        state.value.posts
          .filter((other) => other.id !== id)
          .flatMap((other) => other.photos.map((photo) => photo.id)),
      )
      const orphans = post.photos
        .map((photo) => photo.id)
        .filter((photoId) => !stillUsed.has(photoId))
      if (orphans.length) {
        void deletePhotos(orphans)
        for (const photoId of orphans) persistedPhotos.delete(photoId)
      }
    }

    state.value.posts.splice(index, 1)
    pushNotification({
      kind: 'post',
      text: `Tu entrada “${post.title}” se borró del cuaderno.`,
      href: '/comunidad',
    })
    return true
  }

  /* ---------------- Moderación ----------------
     Cola cooperativa: cualquiera puede denunciar, solo revisan los rangos
     altos (índice ≥ 2, la misma barrera que desbloquea más fotos). Todo
     queda registrado con estado, sin borrados silenciosos. */

  const canModerate = computed(() => myRank.value.index >= 2)

  const moderationQueue = computed<ModerationReport[]>(() =>
    [...state.value.moderation].sort(
      (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt),
    ),
  )

  /** Registro inmutable: solo se añaden entradas; nunca se editan ni se borran. */
  function appendModerationLog(
    action: ModerationLogAction,
    targetLabel: string,
    reason?: string,
    at: string = new Date().toISOString(),
  ) {
    const entry: ModerationLogEntry = {
      at,
      actorId: CURRENT_USER_ID,
      action,
      targetLabel,
      ...(reason ? { reason } : {}),
    }
    state.value.moderationLog.push(entry)
  }

  function reportContent(
    kind: ModerationKind,
    targetId: string,
    reason: string,
  ): { ok: boolean; already?: boolean; error?: string } {
    const text = reason.trim().slice(0, 120)
    if (text.length < 3) return { ok: false, error: 'Escribe un motivo.' }

    let targetLabel = targetId
    if (kind === 'post') {
      const post = postById(targetId)
      if (!post) return { ok: false, error: 'La entrada ya no existe.' }
      if (post.authorId === CURRENT_USER_ID) {
        return { ok: false, error: 'No puedes denunciar tu propia entrada.' }
      }
      targetLabel = post.title
    } else {
      const user = state.value.users.find((item) => item.id === targetId)
      if (!user) return { ok: false, error: 'Ese usuario no existe.' }
      if (user.id === CURRENT_USER_ID) {
        return { ok: false, error: 'No puedes denunciar tu propio perfil.' }
      }
      targetLabel = `@${user.handle}`
    }

    const already = state.value.moderation.find(
      (report) =>
        report.targetId === targetId &&
        report.reporterId === CURRENT_USER_ID &&
        report.status !== 'descartado',
    )
    if (already) return { ok: true, already: true }

    const createdAt = new Date().toISOString()
    state.value.moderation.unshift({
      id: uid('m'),
      kind,
      targetId,
      targetLabel,
      reason: text,
      reporterId: CURRENT_USER_ID,
      createdAt,
      status: 'pendiente',
    })

    /* Registro inmutable + métrica: la denuncia queda con su motivo y quién la hizo. */
    appendModerationLog('reportar', targetLabel, text, createdAt)
    record('report_sent', { kind })

    pushNotification({
      kind: 'post',
      text: canModerate.value
        ? `Reporte enviado sobre “${targetLabel}”. Puedes revisar la cola.`
        : `Reporte enviado sobre “${targetLabel}”. Los rangos altos lo revisarán.`,
      href: canModerate.value ? '/moderacion' : '/rangos',
    })
    return { ok: true }
  }

  function moderateReport(
    reportId: string,
    action: 'ocultar' | 'descartar' | 'restaurar',
  ): boolean {
    if (!canModerate.value) return false
    const report = state.value.moderation.find((item) => item.id === reportId)
    if (!report) return false
    /* Una entrada oculta solo vuelve con «Restaurar»: «Descartar» no puede
       dejar el post sin aclarar. */
    if (action === 'descartar' && report.status === 'oculto') return false

    if (report.kind !== 'post') {
      if (action !== 'descartar') return false
      report.status = 'descartado'
      appendModerationLog(action, report.targetLabel, report.reason)
      record('moderation_action', { action, kind: report.kind })
      return true
    }

    const post = postById(report.targetId)
    if (action === 'ocultar') {
      if (post && !post.hidden) {
        post.hidden = true
        pushNotification({
          kind: 'post',
          text: `Tu entrada “${post.title}” fue oculta por moderación. Los rangos altos la revisaron.`,
          href: post ? `/comunidad/${post.id}` : '/comunidad',
        })
      }
      report.status = 'oculto'
      appendModerationLog(action, report.targetLabel, report.reason)
      record('moderation_action', { action, kind: report.kind })
      return true
    }

    if (action === 'restaurar') {
      if (post) post.hidden = false
      report.status = 'descartado'
      appendModerationLog(action, report.targetLabel, report.reason)
      record('moderation_action', { action, kind: report.kind })
      return true
    }

    report.status = 'descartado'
    appendModerationLog(action, report.targetLabel, report.reason)
    record('moderation_action', { action, kind: report.kind })
    return true
  }

  /**
   * Cierra la bienvenida una sola vez (al completar o saltar) y acredita
   * sus 15 huellas. El guard evita repetir la recompensa.
   */
  function completeOnboarding(): boolean {
    if (state.value.onboarded) return false
    state.value.onboarded = true
    const rankUp = addPoints(15)
    pushNotification({
      kind: 'challenge',
      text: 'Bienvenida completada. +15 huellas: tus 3 misiones quedaron activas.',
      href: '/comunidad',
    })
    if (rankUp) {
      pushNotification({
        kind: 'rank',
        text: `Subiste a ${rankUp.name} nada más llegar.`,
        href: '/rangos',
      })
    }
    return true
  }

  /** Paso 2 de la bienvenida: la ruta elegida queda en el perfil. */
  function chooseFavoriteRoute(routeId: string): boolean {
    const route = ROUTES.find((item) => item.id === routeId)
    if (!route) return false
    me.value.favoriteRouteId = route.id
    return true
  }

  function claimChallenge(
    id: string,
  ): { ok: boolean; points: number; rankUp: string | null } {
    const challenge = state.value.challenges.find((item) => item.id === id)
    if (!challenge || challenge.claimed || challenge.current < challenge.target) {
      return { ok: false, points: 0, rankUp: null }
    }

    challenge.claimed = true
    const rankUp = addPoints(challenge.rewardPoints)
    pushNotification({
      kind: 'challenge',
      text: `Reclamaste “${challenge.title}”. +${challenge.rewardPoints} huellas.`,
      href: '/liga',
    })
    if (rankUp) {
      pushNotification({
        kind: 'rank',
        text: `Subiste a ${rankUp.name}. Revisa tus nuevas recompensas.`,
        href: '/rangos',
      })
    }

    return { ok: true, points: challenge.rewardPoints, rankUp: rankUp?.name ?? null }
  }

  function claimReward(rankId: string): boolean {
    const rank = rankById(rankId)
    if (me.value.huellas < rank.min) return false
    if (!state.value.claimedRewards.includes(rankId)) {
      state.value.claimedRewards.push(rankId)
    }
    return true
  }

  function markNotificationRead(id: string) {
    const notification = state.value.notifications.find((item) => item.id === id)
    if (notification) notification.read = true
  }

  function markAllNotificationsRead() {
    for (const notification of state.value.notifications) notification.read = true
  }

  function resetDemo() {
    state.value = emptyState()
    feedFilter.value = 'parati'
    feedScope.value = null
    persistedPhotos.clear()
    /* Las fotos del demo anterior no sirven para nada: liberar el almacén. */
    if (photosInIdb) void clearPhotos()
    persist()
  }

  /* Ayuda de QA en desarrollo: expone el estado social en la consola del
     navegador (mismo patrón que `window.__nativeMap` en MapCanvas). */
  if (import.meta.env.DEV) {
    ;(window as unknown as {
      __nativeSocial?: {
        state: SocialState
        feedPosts: Post[]
        deletePost: (id: string) => boolean
        storageFull: boolean
      }
    }).__nativeSocial = {
      get state() {
        return state.value
      },
      get feedPosts() {
        return feedPosts.value
      },
      get storageFull() {
        return storageFull.value
      },
      deletePost,
    }
  }

  /** true tras completar (o saltar) la bienvenida: alimenta el banner. */
  const onboarded = computed(() => state.value.onboarded)

  return {
    state,
    feedFilter,
    feedScope,
    setFeedScope,
    clearFeedScope,
    visiblePostsForRoute,
    visiblePostsForPlace,
    onboarded,
    rankUpNotice,
    storageFull,
    leagueLabel,
    me,
    myRank,
    myProgress,
    feedPosts,
    myPosts,
    savedPosts,
    leaderboardMonthly,
    leaderboardAll,
    myMonthlyPosition,
    followingUsers,
    followersUsers,
    commentsThisWeek,
    dailyPosts,
    unreadCount,
    globalStats,
    nextReset,
    myBadges,
    userById,
    postById,
    userByHandle,
    isFollowing,
    toggleFollow,
    isUseful,
    toggleUseful,
    toggleReportConfirmation,
    isSaved,
    toggleSave,
    addComment,
    updateComment,
    deleteComment,
    addPost,
    updatePost,
    deletePost,
    completeOnboarding,
    chooseFavoriteRoute,
    canModerate,
    moderationQueue,
    reportContent,
    moderateReport,
    updateProfile,
    setAvatar,
    removeAvatar,
    claimChallenge,
    claimReward,
    markNotificationRead,
    markAllNotificationsRead,
    dismissRankUp,
    syncMonth,
    resetDemo,
  }
})
