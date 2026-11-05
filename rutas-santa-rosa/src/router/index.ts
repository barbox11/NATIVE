import { createRouter, createWebHistory } from 'vue-router'
import ExploreView from '@/views/ExploreView.vue'
import RouteView from '@/views/RouteView.vue'
import RoutesView from '@/views/RoutesView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'rutas',
      component: RoutesView,
    },
    {
      path: '/rutas/:slug',
      name: 'ruta',
      component: RouteView,
    },
    {
      path: '/mapa',
      name: 'mapa',
      component: ExploreView,
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash, top: 84, behavior: 'smooth' }
    return { top: 0 }
  },
})

export default router
