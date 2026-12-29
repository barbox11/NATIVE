<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowUpRight, EyeOff, Flag, Lock, ShieldCheck, Undo2 } from '@lucide/vue'
import SocialShell from '@/components/social/SocialShell.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { useSocialStore } from '@/stores/social'
import { timeAgo } from '@/utils/time'
import type { ModerationLogAction, ModerationReport } from '@/types/social'

const social = useSocialStore()

/* Al abrir la vista se reintenta la lectura remota de la cola y el
   registro; sin sesión o sin permiso el selector cae a local sin romper. */
onMounted(() => {
  void social.cargarModeracionRemota()
})

usePageMeta(() => ({
  title: 'Moderación',
  description:
    'Cola cooperativa de denuncias de la comunidad NATIVE: qué se reportó, qué decidió el equipo de rangos altos y por qué.',
  noindex: true,
}))

type Tab = 'cola' | 'resueltas'
const tab = ref<Tab>('cola')

const reports = computed<ModerationReport[]>(() =>
  social.moderationQueue.filter((report) =>
    tab.value === 'cola' ? report.status !== 'descartado' : report.status === 'descartado',
  ),
)

const pendingCount = computed(
  () => social.moderationQueue.filter((report) => report.status === 'pendiente').length,
)

const STATUS_LABEL: Record<string, string> = {
  pendiente: 'En cola',
  oculto: 'Entrada oculta',
  descartado: 'Descartado',
}

/* Registro inmutable: el historial muestra lo más reciente primero. */
const ACTION_VERB: Record<ModerationLogAction, string> = {
  reportar: 'reportó',
  ocultar: 'ocultó',
  descartar: 'descartó',
  restaurar: 'restauró',
}

const LOG_PAGE = 20
const shownLogCount = ref(LOG_PAGE)

const logSorted = computed(() => [...social.state.moderationLog].reverse())
const visibleLog = computed(() => logSorted.value.slice(0, shownLogCount.value))
const hasMoreLog = computed(() => logSorted.value.length > visibleLog.value.length)

function actorName(actorId: string): string {
  return social.state.users.find((item) => item.id === actorId)?.name ?? actorId
}

function showMoreLog() {
  shownLogCount.value += LOG_PAGE
}

function targetHref(report: ModerationReport): string {
  if (report.kind === 'post') return `/comunidad/${report.targetId}`
  const user = social.state.users.find((item) => item.id === report.targetId)
  return user ? `/perfil/${user.handle}` : '/comunidad'
}

function reporterName(report: ModerationReport): string {
  return social.userById(report.reporterId).name
}

function act(report: ModerationReport, action: 'ocultar' | 'descartar' | 'restaurar') {
  if (social.moderateReport(report.id, action)) {
    notice.value =
      action === 'ocultar'
        ? `“${report.targetLabel}” oculta. El autor recibió el aviso.`
        : action === 'restaurar'
          ? `“${report.targetLabel}” restaurada en el feed.`
          : 'Denuncia descartada.'
    window.setTimeout(() => {
      notice.value = ''
    }, 3200)
  }
}

const notice = ref('')
</script>

<template>
  <SocialShell>
    <!-- Puerta: denunciar puede cualquiera, actuar solo quien ya suma. -->
    <div v-if="!social.canModerate" class="s-empty">
      <Lock aria-hidden="true" />
      <h1>La cola la mueven los rangos altos.</h1>
      <p>
        La moderación de NATIVE es cooperativa: cualquiera puede denunciar, pero ocultar o
        descartar lo hace quien ya acumuló experiencia en el territorio. Sigue sumando
        huellas para llegar.
      </p>
      <RouterLink to="/rangos" class="btn btn--primary btn--sm">
        Ver cómo suben los rangos
      </RouterLink>
    </div>

    <template v-else>
      <header class="s-page-head">
          <div class="s-page-head__row">
          <h1>Cuidar es también decir basta.</h1>
          <span class="s-stamp">Denuncias<br />decisiones<br />registro</span>
        </div>
        <p class="s-page-head__lede">
          Cada denuncia queda con su motivo y quien la hizo. Nada se borra sin dejar rastro:
          ocultar, restaurar y descartar se registran aquí.
        </p>
      </header>

      <div class="md-bar">
        <div class="md-tabs" role="tablist" aria-label="Filtrar denuncias">
          <button
            type="button"
            role="tab"
            :aria-selected="tab === 'cola'"
            :class="{ 'is-active': tab === 'cola' }"
            @click="tab = 'cola'"
          >
            En cola
            <span>{{ pendingCount }}</span>
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="tab === 'resueltas'"
            :class="{ 'is-active': tab === 'resueltas' }"
            @click="tab = 'resueltas'"
          >
            Resueltas
          </button>
        </div>
        <span class="md-role">
          <ShieldCheck aria-hidden="true" />
          Rango {{ social.myRank.name }} · acceso de moderación
        </span>
      </div>

      <p v-if="notice" class="md-notice" role="status">{{ notice }}</p>

      <ul v-if="reports.length" class="md-list">
        <li v-for="report in reports" :key="report.id" class="md-item">
          <span class="md-item__icon" aria-hidden="true">
            <EyeOff v-if="report.status === 'oculto'" />
            <Flag v-else />
          </span>

          <div class="md-item__body">
            <p class="md-item__top">
              <span class="md-item__kind">
                {{ report.kind === 'post' ? 'Entrada' : 'Usuario' }}
              </span>
              <span class="md-item__status" :class="`is-${report.status}`">
                {{ STATUS_LABEL[report.status] ?? report.status }}
              </span>
              <time :datetime="report.createdAt">{{ timeAgo(report.createdAt) }}</time>
            </p>

            <RouterLink :to="targetHref(report)" class="md-item__target">
              {{ report.targetLabel }}
              <ArrowUpRight aria-hidden="true" />
            </RouterLink>

            <p class="md-item__reason">«{{ report.reason }}»</p>
            <p class="md-item__meta">
              Reportado por <strong>{{ reporterName(report) }}</strong>
            </p>
          </div>

          <div v-if="report.status !== 'descartado'" class="md-item__actions">
            <template v-if="report.kind === 'post'">
              <button
                v-if="report.status === 'pendiente'"
                type="button"
                class="btn btn--sm md-item__hide"
                @click="act(report, 'ocultar')"
              >
                <EyeOff aria-hidden="true" />
                Ocultar entrada
              </button>
              <button
                v-if="report.status === 'oculto'"
                type="button"
                class="btn btn--ghost btn--sm"
                @click="act(report, 'restaurar')"
              >
                <Undo2 aria-hidden="true" />
                Restaurar
              </button>
            </template>
            <button
              v-if="report.status === 'pendiente'"
              type="button"
              class="btn btn--ghost btn--sm"
              @click="act(report, 'descartar')"
            >
              Descartar
            </button>
          </div>
        </li>
      </ul>

      <div v-else class="s-empty">
        <ShieldCheck aria-hidden="true" />
        <h2>{{ tab === 'cola' ? 'No hay nada en la cola.' : 'Todavía no se resolvió nada.' }}</h2>
        <p>
          {{
            tab === 'cola'
              ? 'La comunidad está al día. Cuando alguien reporte algo, aparecerá aquí con su motivo.'
              : 'Las denuncias descartadas quedarán listadas aquí, con fecha y decisión.'
          }}
        </p>
      </div>

      <!-- Registro inmutable de decisiones: al final de la página, lo más reciente primero. -->
      <section class="md-history" aria-labelledby="md-history-title">
        <header class="md-history__head">
          <h2 id="md-history-title">Registro de decisiones</h2>
          <span>{{ logSorted.length }} {{ logSorted.length === 1 ? 'entrada' : 'entradas' }}</span>
        </header>

        <p v-if="!logSorted.length" class="md-history__empty">
          Todavía no hay decisiones registradas. Cada denuncia, ocultamiento, restauración y
          descarte quedará aquí con fecha, quién y sobre qué.
        </p>

        <ol v-else class="md-history__list">
          <li
            v-for="(entry, index) in visibleLog"
            :key="`${entry.at}-${entry.action}-${index}`"
            class="md-history__item"
          >
            <time class="md-history__time" :datetime="entry.at">{{ timeAgo(entry.at) }}</time>
            <div class="md-history__body">
              <p class="md-history__event">
                <strong>{{ actorName(entry.actorId) }}</strong>
                {{ ACTION_VERB[entry.action] }}
                <span class="md-history__target">{{ entry.targetLabel }}</span>
              </p>
              <p v-if="entry.reason" class="md-history__reason">«{{ entry.reason }}»</p>
            </div>
          </li>
        </ol>

        <button
          v-if="hasMoreLog"
          type="button"
          class="btn btn--ghost btn--sm md-history__more"
          @click="showMoreLog"
        >
          Ver más
        </button>
      </section>
    </template>
  </SocialShell>
</template>

<style scoped>
.md-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.md-tabs {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-paper-2);
}

.md-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 29px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink-mute);
  cursor: pointer;
  transition:
    background 0.16s ease,
    color 0.16s ease;
}

.md-tabs button.is-active {
  background: var(--color-card);
  color: var(--color-ink);
  box-shadow: 0 2px 6px -2px rgba(35, 35, 35, 0.2);
}

.md-tabs button span {
  display: grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--color-paper-3);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-soft);
}

.md-role {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.md-role svg {
  width: 13px;
  height: 13px;
}

.md-notice {
  margin: 0 0 14px;
  padding: 10px 14px;
  border: 1px solid color-mix(in srgb, var(--color-river) 40%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, var(--color-river) 8%, var(--color-card));
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-soft);
}

.md-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.md-item {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  padding: 15px 16px;
  border: 1px solid var(--color-line);
  border-radius: 16px;
  background: var(--color-card);
  transition: border-color 0.14s ease;
}

.md-item:hover {
  border-color: var(--color-line-strong);
}

.md-item__icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-amber) 16%, transparent);
  color: var(--color-amber-ink);
}

.md-item__icon svg {
  width: 15px;
  height: 15px;
}

.md-item__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.md-item__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.md-item__kind {
  padding: 2px 7px;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  color: var(--color-ink-soft);
}

.md-item__status {
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--color-paper-2);
  color: var(--color-ink-soft);
}

.md-item__status.is-pendiente {
  background: color-mix(in srgb, var(--color-amber) 18%, transparent);
  color: var(--color-amber-ink);
}

.md-item__status.is-oculto {
  background: color-mix(in srgb, var(--color-clay) 16%, transparent);
  color: var(--color-clay-ink);
}

.md-item__target {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  max-width: 100%;
  font-size: var(--fs-16);
  font-weight: 600;
  color: var(--color-ink);
  text-decoration: none;
}

.md-item__target:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.md-item__target svg {
  width: 13px;
  height: 13px;
  color: var(--color-ink-mute);
}

.md-item__reason {
  margin: 0;
  font-size: var(--fs-13);
  line-height: 1.5;
  color: var(--color-ink-soft);
}

.md-item__meta {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.04em;
  color: var(--color-ink-mute);
}

.md-item__meta strong {
  color: var(--color-ink-soft);
}

.md-item__actions {
  display: flex;
  flex-direction: column;
  gap: 7px;
  flex: none;
}

.md-item__actions .btn svg {
  width: 14px;
  height: 14px;
}

.md-item__hide {
  border: 1px solid color-mix(in srgb, var(--color-amber) 45%, transparent);
  background: color-mix(in srgb, var(--color-amber) 14%, var(--color-card));
  color: var(--color-amber-ink);
}

/* Historial: lista simple al final, con «Ver más» a partir de 20. */
.md-history {
  margin-top: 28px;
  padding-top: 20px;
  border-top: 1px dashed var(--color-line);
}

.md-history__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 12px;
  margin-bottom: 12px;
}

.md-history__head h2 {
  font-size: var(--fs-22);
  letter-spacing: -0.02em;
  color: var(--color-ink);
}

.md-history__head span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.md-history__empty {
  margin: 0;
  padding: 14px 16px;
  border: 1px dashed var(--color-line-strong);
  border-radius: 14px;
  font-size: var(--fs-13);
  line-height: 1.55;
  color: var(--color-ink-mute);
}

.md-history__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.md-history__item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 11px 14px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-card);
  overflow-wrap: break-word;
}

.md-history__time {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.04em;
  color: var(--color-ink-mute);
}

.md-history__body {
  min-width: 0;
}

.md-history__event {
  margin: 0;
  font-size: var(--fs-13);
  line-height: 1.5;
  color: var(--color-ink-soft);
}

.md-history__event strong {
  color: var(--color-ink);
  font-weight: 600;
}

.md-history__target {
  color: var(--color-ink);
  font-weight: 600;
}

.md-history__reason {
  margin: 4px 0 0;
  font-size: var(--fs-13);
  line-height: 1.45;
  color: var(--color-ink-mute);
}

.md-history__more {
  display: flex;
  margin: 12px auto 0;
}

@media (max-width: 720px) {
  .md-item {
    flex-wrap: wrap;
  }

  .md-item__actions {
    flex-direction: row;
    width: 100%;
  }

  .md-item__actions .btn {
    flex: 1;
  }
}
</style>
