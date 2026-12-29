<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowRight,
  Bell,
  Bookmark,
  Check,
  Footprints,
  MessageCircle,
  Route as RouteIcon,
} from '@lucide/vue'
import SocialShell from '@/components/social/SocialShell.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { CATEGORY_META } from '@/data/categories'
import { ROUTES } from '@/data/routes'
import { useCuadernoStore } from '@/stores/cuaderno'
import { useSocialStore } from '@/stores/social'

const router = useRouter()
const social = useSocialStore()
const cuaderno = useCuadernoStore()

usePageMeta(() => ({
  title: 'Bienvenida',
  description:
    'Crea tu perfil local, elige tu primera ruta y activa las tres misiones de bienvenida de la comunidad NATIVE.',
  noindex: true,
}))

const step = ref(1)
const error = ref('')
const selectedRoute = ref('')
const form = reactive({ name: social.me.name, handle: social.me.handle, bio: social.me.bio })

const STEP_LABELS = ['Tu perfil', 'Tu ruta', 'Tus misiones']
const routes = ROUTES.slice(0, 6)

const missions = computed(() => [
  {
    id: 'ruta',
    label: 'Guarda una ruta en tu cuaderno',
    hint:
      cuaderno.savedRouteIds.length > 0
        ? 'Ya tienes una ruta guardada.'
        : 'Elige una y vuelve a ella cuando quieras.',
    href: '/',
    done: cuaderno.savedRouteIds.length > 0,
  },
  {
    id: 'salida',
    label: 'Registra tu primera salida',
    hint: 'Los datos de la ruta y tu relato suman huellas.',
    href: '/publicar',
    done: social.myPosts.some((post) => post.type === 'salida'),
  },
  {
    id: 'comentario',
    label: 'Comenta una entrada',
    hint: 'Responder también suma comunidad.',
    href: '/comunidad',
    done: social.state.posts.some((post) =>
      post.comments.some((comment) => comment.authorId === social.me.id),
    ),
  },
])

function submitProfile() {
  const result = social.updateProfile({ ...form })
  if (!result.ok) {
    error.value = result.error ?? 'No pudimos guardar el perfil.'
    return
  }
  error.value = ''
  step.value = 2
}

function confirmRoute() {
  if (!selectedRoute.value) return
  social.chooseFavoriteRoute(selectedRoute.value)
  if (!cuaderno.isRouteSaved(selectedRoute.value)) {
    cuaderno.toggleRoute(selectedRoute.value)
  }
  step.value = 3
}

/* Saltar es una decisión válida: se cierra la bienvenida sin preguntar más. */
function skip() {
  social.completeOnboarding()
  void router.push('/comunidad')
}

function finish() {
  social.completeOnboarding()
}
</script>

<template>
  <SocialShell>
    <header class="s-page-head">
      <div class="s-page-head__row">
        <h1>Hazte de la casa.</h1>
        <span class="s-stamp">3 pasos<br />1 minuto<br />sin señal</span>
      </div>
      <p class="s-page-head__lede wz-editorial">
        Tu nombre en cada salida, tu primera ruta guardada y tres misiones para arrancar.
        Todo se guarda en este dispositivo y puedes saltártelo cuando quieras.
      </p>
    </header>

    <ol class="wz-steps" aria-label="Pasos de la bienvenida">
      <li
        v-for="(label, index) in STEP_LABELS"
        :key="label"
        :class="{ 'is-active': step === index + 1, 'is-done': step > index + 1 }"
        :aria-current="step === index + 1 ? 'step' : undefined"
      >
        <span>{{ String(index + 1).padStart(2, '0') }}</span>
        {{ label }}
        <Check v-if="step > index + 1" aria-hidden="true" />
      </li>
    </ol>

    <p class="sr-only" role="status" aria-live="polite">Paso {{ step }} de 3</p>

    <!-- Paso 1 · perfil -->
    <section v-if="step === 1" class="wz-panel" aria-labelledby="wz-t1">
      <h2 id="wz-t1">¿Cómo te llamamos en el monte?</h2>
      <p class="wz-lede">
        Tu nombre y usuario quedan en cada entrada que publiques. Se guardan en este
        dispositivo: no hay cuenta ni contraseña.
      </p>

      <form class="wz-form" @submit.prevent="submitProfile">
        <div class="s-field">
          <label for="wz-name">Nombre</label>
          <input id="wz-name" v-model="form.name" class="s-input" maxlength="40" autocomplete="name" />
        </div>
        <div class="s-field">
          <label for="wz-handle">Usuario</label>
          <div class="wz-handle">
            <span aria-hidden="true">@</span>
            <input id="wz-handle" v-model="form.handle" class="s-input" maxlength="24" autocomplete="username" />
          </div>
        </div>
        <div class="s-field">
          <label for="wz-bio">Bio</label>
          <textarea id="wz-bio" v-model="form.bio" class="s-textarea" maxlength="160" rows="3" />
          <p class="s-hint">{{ form.bio.length }}/160 · cómo lees el territorio</p>
        </div>

        <p v-if="error" class="s-error" role="alert">{{ error }}</p>

        <div class="wz-actions">
          <button type="submit" class="btn btn--primary">
            Continuar
            <ArrowRight aria-hidden="true" />
          </button>
          <button type="button" class="btn btn--ghost" @click="skip">Ver rutas primero</button>
        </div>
      </form>
    </section>

    <!-- Paso 2 · ruta -->
    <section v-else-if="step === 2" class="wz-panel" aria-labelledby="wz-t2">
      <h2 id="wz-t2">Elige tu primera ruta</h2>
      <p class="wz-lede">
        Se guarda en tu cuaderno y queda en tu perfil como tu ruta de cabecera. Después
        puedes añadir las demás.
      </p>

      <div class="wz-routes" role="radiogroup" aria-label="Rutas disponibles">
        <button
          v-for="route in routes"
          :key="route.id"
          type="button"
          role="radio"
          :aria-checked="selectedRoute === route.id"
          :class="{ 'is-active': selectedRoute === route.id }"
          @click="selectedRoute = route.id"
        >
          <span class="wz-routes__cat">
            {{ CATEGORY_META[route.category].short }}
          </span>
          <strong>{{ route.name }}</strong>
          <small>{{ route.distanceKm }} km · +{{ route.elevationGainM }} m</small>
          <Check v-if="selectedRoute === route.id" class="wz-routes__check" aria-hidden="true" />
        </button>
      </div>

      <div class="wz-actions">
        <button type="button" class="btn btn--primary" :disabled="!selectedRoute" @click="confirmRoute">
          Continuar
          <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" class="btn btn--ghost" @click="step = 3">Elegir ruta después</button>
      </div>
    </section>

    <!-- Paso 3 · misiones -->
    <section v-else class="wz-panel" aria-labelledby="wz-t3">
      <h2 id="wz-t3">Listo, {{ social.me.name }}.</h2>
      <p class="wz-lede">
        Rango <strong>{{ social.myRank.name }}</strong> activo y +15 huellas de bienvenida.
        Estas son tus tres misiones para arrancar:
      </p>

      <ul class="wz-missions">
        <li v-for="(mission, index) in missions" :key="mission.id" :class="{ 'is-done': mission.done }">
          <span class="wz-missions__mark" aria-hidden="true">
            <Check v-if="mission.done" />
            <template v-else>{{ String(index + 1).padStart(2, '0') }}</template>
          </span>
          <span class="wz-missions__text">
            <strong>{{ mission.label }}</strong>
            <small>{{ mission.hint }}</small>
          </span>
          <RouterLink
            v-if="!mission.done"
            :to="mission.href"
            class="btn btn--ghost btn--sm wz-missions__go"
          >
            Ir
          </RouterLink>
          <span v-else class="wz-missions__done">Hecho</span>
        </li>
      </ul>

      <div class="wz-notice">
        <p class="wz-notice__title"><Bell aria-hidden="true" /> Tu campana de avisos</p>
        <p>
          Al terminar verás avisos dentro de la app —en la campana— cuando publiques una
          entrada, subas de rango, reclames un reto o confirmes acciones como comentar,
          marcar «me sirvió» o seguir a alguien. No pedimos permiso de notificaciones del
          navegador ni enviamos correos: todo queda guardado en este dispositivo y puedes
          marcar los avisos como leídos cuando quieras.
        </p>
      </div>

      <div class="wz-actions">
        <RouterLink to="/comunidad" class="btn btn--primary" @click="finish">
          Ir a la comunidad
          <ArrowRight aria-hidden="true" />
        </RouterLink>
      </div>
    </section>

    <p class="wz-foot">
      <span><Footprints aria-hidden="true" /> +15 huellas al terminar</span>
      <span><Bookmark aria-hidden="true" /> Tu ruta queda en el cuaderno</span>
      <span><MessageCircle aria-hidden="true" /> Las misiones viven en este paso</span>
      <span><RouteIcon aria-hidden="true" /> Rutas solo en PNN Los Nevados</span>
    </p>
  </SocialShell>
</template>

<style scoped>
/* Línea editorial de bienvenida: frase completa en Instrument Serif. */
.wz-editorial {
  font-family: var(--font-accent);
  font-style: italic;
}

.wz-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 0 22px;
  padding: 0;
  list-style: none;
}

.wz-steps li {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 13px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-moss-soft) 30%, transparent);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.wz-steps li span {
  color: var(--color-ink-mute);
  font-weight: 700;
}

.wz-steps li.is-active {
  border-color: var(--color-ink);
  background: var(--color-ink);
  color: var(--color-paper);
}

.wz-steps li.is-active span {
  color: var(--color-paper);
}

.wz-steps li.is-done {
  border-color: color-mix(in srgb, var(--color-river) 45%, transparent);
  color: var(--color-river);
}

.wz-steps li svg {
  width: 13px;
  height: 13px;
}

.wz-panel {
  padding: clamp(20px, 3vw, 30px);
  border: 1px solid var(--color-line);
  border-radius: 20px;
  background: var(--color-card);
  box-shadow: 0 14px 40px -30px rgb(0 0 0 / 0.35);
}

.wz-panel h2 {
  margin: 0 0 8px;
  font-size: clamp(var(--fs-22), 3vw, var(--fs-28));
  line-height: 1.15;
  letter-spacing: -0.01em;
}

.wz-lede {
  margin: 0 0 20px;
  max-width: 62ch;
  font-size: var(--fs-16);
  line-height: 1.6;
  color: var(--color-ink-mute);
}

.wz-form {
  display: flex;
  flex-direction: column;
  gap: 15px;
  max-width: 520px;
}

.wz-handle {
  display: flex;
  align-items: center;
  gap: 6px;
}

.wz-handle span {
  font-family: var(--font-mono);
  font-size: var(--fs-13);
  color: var(--color-ink-mute);
}

.wz-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 6px;
}

.wz-actions .btn svg {
  width: 15px;
  height: 15px;
}

.wz-routes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 10px;
  margin-bottom: 20px;
}

.wz-routes button {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 14px 15px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.14s ease,
    background 0.14s ease;
}

.wz-routes button:hover {
  border-color: var(--color-line-strong);
}

.wz-routes button.is-active {
  border-color: var(--color-river);
  background: color-mix(in srgb, var(--color-river) 8%, var(--color-card));
}

.wz-routes__cat {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-soft);
}

.wz-routes strong {
  font-size: var(--fs-16);
  font-weight: 600;
  color: var(--color-ink);
}

.wz-routes small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.wz-routes__check {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 16px;
  height: 16px;
  color: var(--color-river);
}

.wz-missions {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 0 0 20px;
  padding: 0;
  list-style: none;
}

.wz-missions li {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 13px 15px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: color-mix(in srgb, var(--color-moss-soft) 24%, var(--color-card));
}

.wz-missions li.is-done {
  border-color: color-mix(in srgb, var(--color-river) 35%, transparent);
}

.wz-missions__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: none;
  border: 1px solid var(--color-line-strong);
  border-radius: 999px;
  background: var(--color-card);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  color: var(--color-ink-mute);
}

.wz-missions li.is-done .wz-missions__mark {
  border-color: var(--color-river);
  background: var(--color-river);
  color: var(--color-on-dark);
}

.wz-missions__mark svg {
  width: 15px;
  height: 15px;
}

.wz-missions__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.wz-missions__text strong {
  font-size: var(--fs-16);
  font-weight: 600;
  color: var(--color-ink);
}

.wz-missions li.is-done .wz-missions__text strong {
  color: var(--color-ink-mute);
}

.wz-missions__text small {
  font-size: var(--fs-13);
  color: var(--color-ink-mute);
}

.wz-missions__go {
  flex: none;
}

.wz-notice {
  padding: 13px 15px;
  margin-bottom: 20px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: color-mix(in srgb, var(--color-moss-soft) 24%, var(--color-card));
}

.wz-notice__title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink);
}

.wz-notice__title svg {
  width: 14px;
  height: 14px;
  color: var(--color-river);
}

.wz-notice p:last-child {
  margin-top: 6px;
  font-size: var(--fs-13);
  line-height: 1.55;
  color: var(--color-ink-mute);
}

.wz-missions__done {
  flex: none;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-river);
}

.wz-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin: 18px 0 0;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.wz-foot span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.wz-foot svg {
  width: 13px;
  height: 13px;
  color: var(--color-river);
}

@media (max-width: 560px) {
  .wz-routes {
    grid-template-columns: 1fr;
  }

  .wz-actions .btn {
    width: 100%;
    justify-content: center;
  }
}
</style>
