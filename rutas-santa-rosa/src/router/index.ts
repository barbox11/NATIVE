import { nextTick } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import RoutesView from '@/views/RoutesView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'rutas',
      component: RoutesView,
      meta: { scrollPage: true },
    },
    {
      path: '/rutas/:slug',
      name: 'ruta',
      component: () => import('@/views/RouteView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/mapa',
      name: 'mapa',
      component: () => import('@/views/ExploreView.vue'),
    },
    {
      path: '/cuaderno',
      name: 'cuaderno',
      component: () => import('@/views/CuadernoView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/comunidad',
      name: 'comunidad',
      component: () => import('@/views/CommunityView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/explorar',
      name: 'explorar',
      component: () => import('@/views/SocialExploreView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/notificaciones',
      name: 'notificaciones',
      component: () => import('@/views/NotificationsView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/bienvenida',
      name: 'bienvenida',
      component: () => import('@/views/WelcomeView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/moderacion',
      name: 'moderacion',
      component: () => import('@/views/ModerationView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/aval',
      name: 'aval',
      component: () => import('@/views/AvalView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/comunidad/:id',
      name: 'publicacion',
      component: () => import('@/views/PostView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/publicar',
      name: 'publicar',
      component: () => import('@/views/ComposeView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/liga',
      name: 'liga',
      component: () => import('@/views/LeagueView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/rangos',
      name: 'rangos',
      component: () => import('@/views/RanksView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/perfil/:handle?',
      name: 'perfil',
      component: () => import('@/views/ProfileView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/acceso',
      name: 'acceso',
      component: () => import('@/views/AccesoView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/privacidad',
      name: 'privacidad',
      component: () => import('@/views/PrivacidadView.vue'),
      meta: { scrollPage: true },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'no-encontrada',
      component: () => import('@/views/NotFoundView.vue'),
      meta: { scrollPage: true },
    },
  ],
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash, top: 84, behavior: 'smooth' }
    return { top: 0 }
  },
})

/**
 * Tras cada navegación, el foco pasa al contenido principal para que los
 * lectores de pantalla anuncien la nueva vista sin volver a leer el menú.
 * En la carga inicial no se mueve el foco: el navegador conserva su sitio.
 */
router.afterEach(async (_to, from) => {
  if (!from.name) return
  await nextTick()
  document.getElementById('contenido')?.focus({ preventScroll: true })
})

export default router
