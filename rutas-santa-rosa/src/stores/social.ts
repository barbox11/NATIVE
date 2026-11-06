import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { PLACES } from '@/data/places'
import { ROUTES } from '@/data/routes'
import { rankFor, rankProgress, rankById, type Rank } from '@/data/ranks'
import {
  CURRENT_USER_ID,
  SEED_CHALLENGES,
  SEED_NOTIFICATIONS,
  SEED_POSTS,
  SEED_USERS,
} from '@/data/social'
import { scorePost } from '@/lib/points'
import { isToday, isWithinDays, nextMonday } from '@/utils/time'
import type {
  AddPostResult,
  Challenge,
  FeedFilter,
  NewPostInput,
  Post,
  ProfilePatch,
  SocialNotification,
  SocialUser,
} from '@/types/social'

const STORAGE_KEY = 'native.social.v1'
const SAVE_DELAY = 240
const DEFAULT_FOLLOWING = ['u-valentina', 'u-mariana', 'u-lachagra']

interface SocialState {
  version: 1
  users: SocialUser[]
  posts: Post[]
  following: string[]
  challenges: Challenge[]
  notifications: SocialNotification[]
  claimedRewards: string[]
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function emptyState(): SocialState {
  return {
    version: 1,
    users: clone(SEED_USERS),
    posts: clone(SEED_POSTS),
    following: [...DEFAULT_FOLLOWING],
    challenges: clone(SEED_CHALLENGES),
    notifications: clone(SEED_NOTIFICATIONS),
    claimedRewards: [],
  }
}

function readStorage(): SocialState {
  if (typeof window === 'undefined') return emptyState()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyState()
    const parsed = JSON.parse(raw) as Partial<SocialState>
    if (parsed.version !== 1) return emptyState()

    const users =
      Array.isArray(parsed.users) && parsed.users.some((user) => user.id === CURRENT_USER_ID)
        ? parsed.users
        : clone(SEED_USERS)

    return {
      version: 1,
      users,
      posts: Array.isArray(parsed.posts) ? parsed.posts : clone(SEED_POSTS),
      following: Array.isArray(parsed.following) ? parsed.following : [...DEFAULT_FOLLOWING],
      challenges: Array.isArray(parsed.challenges) ? parsed.challenges : clone(SEED_CHALLENGES),
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : clone(SEED_NOTIFICATIONS),
      claimedRewards: Array.isArray(parsed.claimedRewards) ? parsed.claimedRewards : [],
    }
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
  /** Rango recién alcanzado: alimenta la tarjeta de ascenso. */
  const rankUpNotice = ref<Rank | null>(null)

  let saveTimer = 0

  function persist() {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.value))
    } catch {
      // El feed sigue funcionando en memoria si el navegador bloquea el almacenamiento.
    }
  }

  watch(
    state,
    () => {
      if (typeof window === 'undefined') return
      window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(persist, SAVE_DELAY)
    },
    { deep: true },
  )

  const me = computed<SocialUser>(
    () =>
      state.value.users.find((user) => user.id === CURRENT_USER_ID) ?? state.value.users[0],
  )

  const myRank = computed<Rank>(() => rankFor(me.value.huellas))
  const myProgress = computed(() => rankProgress(me.value.huellas))

  const sortedByRecent = (posts: Post[]) =>
    [...posts].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))

  const feedPosts = computed<Post[]>(() => {
    let list = state.value.posts
    if (feedFilter.value === 'siguiendo') {
      list = list.filter(
        (post) =>
          post.authorId === CURRENT_USER_ID || state.value.following.includes(post.authorId),
      )
    } else if (feedFilter.value === 'salidas') {
      list = list.filter((post) => post.type === 'salida')
    }
    return sortedByRecent(list)
  })

  const myPosts = computed<Post[]>(() =>
    sortedByRecent(state.value.posts.filter((post) => post.authorId === CURRENT_USER_ID)),
  )

  const savedPosts = computed<Post[]>(() =>
    sortedByRecent(
      state.value.posts.filter((post) => post.savedBy.includes(CURRENT_USER_ID)),
    ),
  )

  const leaderboardWeekly = computed<SocialUser[]>(() =>
    [...state.value.users].sort((a, b) => b.weeklyHuellas - a.weeklyHuellas),
  )

  const leaderboardAll = computed<SocialUser[]>(() =>
    [...state.value.users].sort((a, b) => b.huellas - a.huellas),
  )

  const myWeeklyPosition = computed(
    () => leaderboardWeekly.value.findIndex((user) => user.id === CURRENT_USER_ID) + 1,
  )

  const followingUsers = computed<SocialUser[]>(() =>
    state.value.following
      .map((id) => state.value.users.find((user) => user.id === id))
      .filter((user): user is SocialUser => Boolean(user)),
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
    const weekly = state.value.posts.filter(
      (post) => post.type === 'salida' && isWithinDays(post.createdAt, 7),
    )
    return {
      members: state.value.users.length,
      outingsWeek: weekly.length,
      kmWeek: Math.round(
        weekly.reduce((sum, post) => sum + (post.stats?.distanceKm ?? 0), 0),
      ),
      verified: state.value.posts.filter((post) => post.verified).length,
    }
  })

  const nextReset = computed(() => nextMonday().toISOString())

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
    if (myRank.value.index >= 4) {
      badges.push({
        id: 'roble',
        label: 'Roble',
        detail: 'Alcanzaste el cuarto rango',
        icon: 'mountain',
      })
    }
    if (myRank.value.index >= 5) {
      badges.push({
        id: 'condor',
        label: 'Cóndor',
        detail: 'Alcanzaste el quinto rango',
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
    const index = state.value.following.indexOf(id)
    if (index >= 0) state.value.following.splice(index, 1)
    else state.value.following.unshift(id)
  }

  function isBravo(post: Post): boolean {
    return post.bravo.includes(CURRENT_USER_ID)
  }

  function toggleBravo(postId: string) {
    const post = postById(postId)
    if (!post) return
    const index = post.bravo.indexOf(CURRENT_USER_ID)
    if (index >= 0) post.bravo.splice(index, 1)
    else post.bravo.unshift(CURRENT_USER_ID)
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
    const before = rankFor(me.value.huellas)
    me.value.huellas += points
    me.value.weeklyHuellas += points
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

  function addComment(postId: string, body: string): number {
    const post = postById(postId)
    if (!post) return 0
    const text = body.trim().slice(0, 500)
    if (text.length < 2) return 0

    const beforeCount = commentsThisWeek.value
    post.comments.push({
      id: uid('c'),
      authorId: CURRENT_USER_ID,
      body: text,
      createdAt: new Date().toISOString(),
    })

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

  function addPost(input: NewPostInput): AddPostResult {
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
      bravo: [],
      comments: [],
      savedBy: [],
      tags: [],
      verified: false,
      visibility: input.visibility,
    }

    state.value.posts.unshift(post)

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
      if (challenge.unit === 'reportes' && post.type === 'hallazgo') challenge.current += 1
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
    return { ok: true }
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
    persist()
  }

  return {
    state,
    feedFilter,
    rankUpNotice,
    me,
    myRank,
    myProgress,
    feedPosts,
    myPosts,
    savedPosts,
    leaderboardWeekly,
    leaderboardAll,
    myWeeklyPosition,
    followingUsers,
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
    isBravo,
    toggleBravo,
    isSaved,
    toggleSave,
    addComment,
    addPost,
    updateProfile,
    claimChallenge,
    claimReward,
    markNotificationRead,
    markAllNotificationsRead,
    dismissRankUp,
    resetDemo,
  }
})
