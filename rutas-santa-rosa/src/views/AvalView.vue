<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  BadgeCheck,
  CalendarClock,
  Check,
  CircleAlert,
  FileCheck2,
  FileText,
  ShieldCheck,
  ShieldX,
  Timer,
  TriangleAlert,
  UserRound,
  Building2,
} from '@lucide/vue'
import ProtectedAreaBadge from '@/components/parks/ProtectedAreaBadge.vue'
import SocialShell from '@/components/social/SocialShell.vue'
import { usePageMeta } from '@/composables/usePageMeta'
import { GUIDE_REQUIREMENTS, LOS_NEVADOS } from '@/data/protected-areas'
import { GUIDE_STATUS_LABEL, useGuidesStore } from '@/stores/guides'
import type { GuideKind } from '@/types/guides'

const guides = useGuidesStore()

usePageMeta(() => ({
  title: 'Aval de guía · PNN Los Nevados',
  description:
    'Solicitud demostrativa de aval para guías y operadores que llevan visitantes al PNN Los Nevados. Revisa requisitos, documentos y estado.',
}))

const submissionResult = ref<{ ok: boolean; missing: string[] } | null>(null)
const reviewNote = ref('')

const area = LOS_NEVADOS
const app = computed(() => guides.application)
const status = computed(() => guides.effectiveStatus)

const statusCopy = computed(() => {
  switch (status.value) {
    case 'avalado':
      return 'Tu aval está vigente en este dispositivo. Puedes publicar salidas guiadas dentro del parque y la entrada mostrará tu nombre y el número de radicado.'
    case 'en_revision':
      return 'La solicitud está en revisión. Mientras tanto no puedes editar los datos ni publicar salidas en el parque. La revisión de esta demostración es manual y local.'
    case 'rechazado':
      return app.value.reviewNote || 'La solicitud fue rechazada. Corrige lo señalado y vuelve a enviarla.'
    case 'vencido':
      return 'El aval venció. Renueva la solicitud y actualiza los documentos antes de volver a publicar salidas en el parque.'
    case 'borrador':
      return 'Tienes un borrador guardado. Completa los campos y los documentos obligatorios para enviarlo a revisión.'
    default:
      return 'Todavía no hay solicitud. Reúne los documentos y envía el aval antes de publicar una salida dentro del PNN Los Nevados.'
  }
})

const statusTone = computed(() => {
  if (status.value === 'avalado') return 'ok'
  if (status.value === 'rechazado' || status.value === 'vencido') return 'bad'
  if (status.value === 'en_revision') return 'wait'
  return 'idle'
})

const missingCount = computed(
  () => guides.missingFields.length + guides.missingDocuments.length,
)

const canReview = computed(() => status.value === 'en_revision')

function touch() {
  guides.updateDraft({})
}

function setKind(kind: GuideKind) {
  if (kind === app.value.kind) return
  guides.updateDraft({ kind })
}

function toggleDoc(id: string, event: Event) {
  const target = event.target as HTMLInputElement
  guides.toggleDocument(id, target.checked)
}

function submit() {
  submissionResult.value = guides.submit()
  if (submissionResult.value.ok) reviewNote.value = ''
}

function decide(decision: 'avalado' | 'rechazado') {
  guides.review(decision, reviewNote.value)
}
</script>

<template>
  <SocialShell>
    <header class="s-page-head">
      <div class="s-page-head__row">
        <h1>Guiar aquí se autoriza.</h1>
        <span class="s-stamp">Solicitud<br />de aval<br />NATIVE</span>
      </div>
      <p class="s-page-head__lede">
        Para llevar visitantes al PNN Los Nevados la empresa o la persona natural necesita los
        documentos en regla y el aval del parque. NATIVE te ayuda a ordenar el expediente y
        bloquea la publicación de salidas hasta que el aval esté vigente.
      </p>
    </header>

    <section class="gate" :class="`gate--${statusTone}`" aria-labelledby="gate-title">
      <span class="gate__icon" aria-hidden="true">
        <ShieldCheck v-if="status === 'avalado'" />
        <ShieldX v-else-if="status === 'rechazado' || status === 'vencido'" />
        <Timer v-else />
      </span>
      <div class="gate__body">
        <p class="gate__kicker">Estado de la solicitud</p>
        <h2 id="gate-title">{{ GUIDE_STATUS_LABEL[status] }}</h2>
        <p>{{ statusCopy }}</p>
        <dl v-if="status === 'avalado'" class="gate__facts">
          <div>
            <dt>Radicado</dt>
            <dd>{{ app.id }}</dd>
          </div>
          <div>
            <dt>Vigente hasta</dt>
            <dd>{{ app.validUntil ?? 'Sin fecha' }}</dd>
          </div>
          <div v-if="guides.daysToExpiry !== null">
            <dt>Días restantes</dt>
            <dd>{{ guides.daysToExpiry }}</dd>
          </div>
        </dl>
      </div>
      <div class="gate__side">
        <ProtectedAreaBadge :area-id="area.id" />
        <span v-if="missingCount > 0 && guides.isEditable" class="gate__pending">
          {{ missingCount }} {{ missingCount === 1 ? 'pendiente' : 'pendientes' }}
        </span>
        <button
          v-if="status === 'vencido' || status === 'rechazado'"
          type="button"
          class="btn btn--primary btn--sm"
          @click="guides.requestRenewal()"
        >
          <Timer aria-hidden="true" />
          Solicitar renovación
        </button>
      </div>
    </section>

    <div class="aval-grid">
      <form class="aval-form" @submit.prevent="submit">
        <fieldset class="aval-form__block">
          <legend class="aval-form__title">1 · Quién solicita</legend>
          <div class="kind" role="group" aria-label="Tipo de solicitante">
            <button
              type="button"
              class="kind__option"
              :class="{ 'is-active': app.kind === 'persona_natural' }"
              :aria-pressed="app.kind === 'persona_natural'"
              :disabled="!guides.isEditable"
              @click="setKind('persona_natural')"
            >
              <UserRound aria-hidden="true" />
              <span>
                <strong>Persona natural</strong>
                <small>Guía independiente con tarjeta profesional.</small>
              </span>
            </button>
            <button
              type="button"
              class="kind__option"
              :class="{ 'is-active': app.kind === 'persona_juridica' }"
              :aria-pressed="app.kind === 'persona_juridica'"
              :disabled="!guides.isEditable"
              @click="setKind('persona_juridica')"
            >
              <Building2 aria-hidden="true" />
              <span>
                <strong>Empresa u operador</strong>
                <small>Agencia con RNT, póliza y guías vinculados.</small>
              </span>
            </button>
          </div>

          <div class="aval-form__grid">
            <div class="s-field">
              <label for="legal-name">
                {{ guides.isLegalEntity ? 'Razón social' : 'Nombre completo' }}
              </label>
              <input
                id="legal-name"
                v-model="app.legalName"
                class="s-input"
                type="text"
                autocomplete="name"
                :disabled="!guides.isEditable"
                @input="touch"
              />
            </div>
            <div class="s-field">
              <label for="document-id">{{ guides.isLegalEntity ? 'NIT' : 'Documento de identidad' }}</label>
              <input
                id="document-id"
                v-model="app.documentId"
                class="s-input"
                type="text"
                :disabled="!guides.isEditable"
                @input="touch"
              />
            </div>
            <div class="s-field">
              <label for="email">Correo electrónico</label>
              <input
                id="email"
                v-model="app.email"
                class="s-input"
                type="email"
                autocomplete="email"
                :disabled="!guides.isEditable"
                @input="touch"
              />
            </div>
            <div class="s-field">
              <label for="phone">Teléfono de contacto</label>
              <input
                id="phone"
                v-model="app.phone"
                class="s-input"
                type="tel"
                autocomplete="tel"
                :disabled="!guides.isEditable"
                @input="touch"
              />
            </div>
          </div>
        </fieldset>

        <fieldset class="aval-form__block">
          <legend class="aval-form__title">2 · Registro y vigencia</legend>
          <div class="aval-form__grid">
            <div class="s-field">
              <label for="rnt">Número de RNT</label>
              <input
                id="rnt"
                v-model="app.rntNumber"
                class="s-input"
                type="text"
                inputmode="numeric"
                :disabled="!guides.isEditable"
                @input="touch"
              />
            </div>
            <div class="s-field">
              <label for="rnt-exp">Vencimiento del RNT</label>
              <input
                id="rnt-exp"
                v-model="app.rntExpiresAt"
                class="s-input"
                type="date"
                :disabled="!guides.isEditable"
                @change="touch"
              />
            </div>
            <div class="s-field">
              <label for="first-aid">Vencimiento de primeros auxilios</label>
              <input
                id="first-aid"
                v-model="app.firstAidExpiresAt"
                class="s-input"
                type="date"
                :disabled="!guides.isEditable"
                @change="touch"
              />
            </div>
            <div class="s-field">
              <label for="repse">Fecha de capacitación REPSE</label>
              <input
                id="repse"
                v-model="app.repseCompletedAt"
                class="s-input"
                type="date"
                :disabled="!guides.isEditable"
                @change="touch"
              />
            </div>
            <template v-if="!guides.isLegalEntity">
              <div class="s-field">
                <label for="card">Tarjeta Profesional de Guía</label>
                <input
                  id="card"
                  v-model="app.professionalCardNumber"
                  class="s-input"
                  type="text"
                  :disabled="!guides.isEditable"
                  @input="touch"
                />
              </div>
              <div class="s-field">
                <label for="card-exp">Vencimiento de la tarjeta</label>
                <input
                  id="card-exp"
                  v-model="app.professionalCardExpiresAt"
                  class="s-input"
                  type="date"
                  :disabled="!guides.isEditable"
                  @change="touch"
                />
              </div>
            </template>
            <div v-else class="s-field">
              <label for="insurance-exp">Vencimiento de la póliza</label>
              <input
                id="insurance-exp"
                v-model="app.insuranceExpiresAt"
                class="s-input"
                type="date"
                :disabled="!guides.isEditable"
                @change="touch"
              />
            </div>
            <div class="s-field aval-form__wide">
              <label for="specialties">Especialidad y senderos que opera</label>
              <input
                id="specialties"
                v-model="app.specialties"
                class="s-input"
                type="text"
                placeholder="Alta montaña, páramo, interpretación del paisaje…"
                :disabled="!guides.isEditable"
                @input="touch"
              />
            </div>
          </div>

          <label class="ruia">
            <input
              type="checkbox"
              :checked="app.ruiaClear"
              :disabled="!guides.isEditable"
              @change="guides.updateDraft({ ruiaClear: ($event.target as HTMLInputElement).checked })"
            />
            <span>
              <strong>Certificado RUIA sin reportes</strong>
              <small>Declaro que no tengo reportes vigentes de maltrato animal.</small>
            </span>
          </label>
        </fieldset>

        <fieldset class="aval-form__block">
          <legend class="aval-form__title">3 · Documentos del expediente</legend>
          <p class="aval-form__lede">
            Marca cada documento que tengas listo. En producción cada casilla pedirá el archivo,
            la fecha de vencimiento y la verificación de una persona del equipo.
          </p>

          <ul class="docs">
            <li v-for="doc in guides.documentsForKind" :key="doc.id" class="doc">
              <label>
                <input
                  type="checkbox"
                  :checked="Boolean(app.documents[doc.id])"
                  :disabled="!guides.isEditable"
                  @change="toggleDoc(doc.id, $event)"
                />
                <span class="doc__box" aria-hidden="true"><Check /></span>
                <span class="doc__body">
                  <strong>
                    {{ doc.label }}
                    <em v-if="doc.required">Obligatorio</em>
                  </strong>
                  <small>{{ doc.detail }}</small>
                </span>
                <FileCheck2 class="doc__icon" aria-hidden="true" />
              </label>
            </li>
          </ul>
        </fieldset>

        <div v-if="submissionResult && !submissionResult.ok" class="s-error" role="alert">
          <p>Faltan {{ submissionResult.missing.length }} requisitos antes de enviar:</p>
          <ul>
            <li v-for="item in submissionResult.missing" :key="item">{{ item }}</li>
          </ul>
        </div>

        <p v-if="!guides.isEditable" class="aval-form__locked">
          <CircleAlert aria-hidden="true" />
          {{
            status === 'en_revision'
              ? 'La solicitud está en revisión: los datos quedan bloqueados.'
              : 'El aval está aprobado: para cambiar datos hay que solicitar una renovación.'
          }}
        </p>

        <footer class="aval-form__foot">
          <div class="aval-form__count">
            <strong>{{ guides.requiredDocuments.length - guides.missingDocuments.length }}</strong>
            <span>de {{ guides.requiredDocuments.length }} documentos obligatorios</span>
          </div>
          <button
            type="submit"
            class="btn btn--primary"
            :disabled="!guides.isEditable || !guides.readyToSubmit"
          >
            <FileText aria-hidden="true" />
            Enviar a revisión
          </button>
        </footer>
      </form>

      <aside class="aval-aside" aria-label="Requisitos y revisión">
        <section v-if="canReview" class="s-panel review" aria-labelledby="review-title">
          <div class="s-panel__head">
            <h2 id="review-title" class="s-panel__title">
              <Timer aria-hidden="true" />
              Revisión de demostración
            </h2>
          </div>
          <p class="review__text">
            En este prototipo no hay integración con Parques Nacionales. La revisión ocurre en
            este dispositivo y sirve para probar el flujo; no acredita a nadie como guía.
          </p>
          <label class="s-field">
            <span class="s-label">Nota de la revisión</span>
            <textarea
              v-model="reviewNote"
              class="s-textarea"
              rows="3"
              placeholder="Documentos verificados, observaciones…"
            />
          </label>
          <div class="review__actions">
            <button type="button" class="btn btn--primary btn--sm" @click="decide('avalado')">
              <BadgeCheck aria-hidden="true" />
              Aprobar aval
            </button>
            <button type="button" class="btn btn--ghost btn--sm" @click="decide('rechazado')">
              <ShieldX aria-hidden="true" />
              Rechazar
            </button>
          </div>
          <p class="review__note">
            <TriangleAlert aria-hidden="true" />
            Esto es una simulación local. El aval real lo expide la autoridad del parque.
          </p>
        </section>

        <section v-if="app.reviewNote && status !== 'en_revision'" class="s-panel" aria-labelledby="note-title">
          <div class="s-panel__head">
            <h2 id="note-title" class="s-panel__title">Nota de revisión</h2>
          </div>
          <p class="review__text">{{ app.reviewNote }}</p>
        </section>

        <section class="s-panel" aria-labelledby="req-title">
          <div class="s-panel__head">
            <h2 id="req-title" class="s-panel__title">
              <FileCheck2 aria-hidden="true" />
              Lo que pide el parque
            </h2>
          </div>
          <div v-for="group in GUIDE_REQUIREMENTS" :key="group.title" class="req">
            <h3>{{ group.title }}</h3>
            <p>{{ group.lead }}</p>
            <ul>
              <li v-for="item in group.items" :key="item">{{ item }}</li>
            </ul>
          </div>
          <p class="req__source">
            Lista de referencia. Cada convocatoria puede cambiar requisitos y fechas.
            <a :href="area.officialUrl" target="_blank" rel="noopener">Fuente oficial</a>.
          </p>
        </section>

        <section class="s-panel" aria-labelledby="dates-title">
          <div class="s-panel__head">
            <h2 id="dates-title" class="s-panel__title">
              <CalendarClock aria-hidden="true" />
              Fechas clave
            </h2>
          </div>
          <ul class="dates">
            <li>
              <span>Registro previo</span>
              <strong>{{ area.bookingLeadDays }} días</strong>
            </li>
            <li>
              <span>Cupo máximo</span>
              <strong>{{ area.maxGroupSize }} personas</strong>
            </li>
            <li>
              <span>Autoridad</span>
              <strong>{{ area.authority }}</strong>
            </li>
            <li>
              <span>Perímetro del mapa</span>
              <strong>Demostrativo</strong>
            </li>
          </ul>
          <p class="req__source">{{ area.boundaryNote }}</p>
        </section>
      </aside>
    </div>
  </SocialShell>
</template>

<style scoped>
.gate {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  margin-top: 20px;
  padding: clamp(14px, 2.4vw, 20px);
  border: 1px solid var(--color-line);
  border-radius: 16px;
  background: var(--color-card);
}

.gate--ok {
  border-color: color-mix(in srgb, var(--color-moss) 38%, var(--color-line));
  background: color-mix(in srgb, var(--color-moss-soft) 28%, var(--color-card));
}

.gate--bad {
  border-color: color-mix(in srgb, var(--color-clay) 34%, var(--color-line));
  background: color-mix(in srgb, var(--color-clay-soft) 22%, var(--color-card));
}

.gate--wait {
  border-color: color-mix(in srgb, var(--color-amber) 30%, var(--color-line));
  background: color-mix(in srgb, var(--color-amber-soft) 24%, var(--color-card));
}

.gate__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-card) 72%, transparent);
  color: var(--color-moss-dark);
}

.gate--bad .gate__icon {
  color: var(--color-clay-ink);
}

.gate--idle .gate__icon,
.gate--wait .gate__icon {
  color: var(--color-amber-ink);
}

.gate__icon svg {
  width: 19px;
  height: 19px;
}

.gate__body {
  flex: 1;
  min-width: 0;
}

.gate__kicker {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.gate__body h2 {
  margin-top: 1px;
  font-size: clamp(var(--fs-22), 2.4vw, var(--fs-28));
  line-height: 1.1;
  letter-spacing: -0.01em;
}

.gate__body > p {
  max-width: 74ch;
  margin-top: 5px;
  font-size: var(--fs-11);
  line-height: 1.6;
  color: var(--color-ink-soft);
}

.gate__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin: 10px 0 0;
  padding-top: 9px;
  border-top: 1px dashed color-mix(in srgb, var(--color-line) 78%, transparent);
}

.gate__facts dt {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.gate__facts dd {
  margin: 1px 0 0;
  font-size: var(--fs-11);
  font-weight: 600;
  color: var(--color-ink);
}

.gate__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 7px;
  flex: none;
}

.gate__pending {
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--color-card);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-amber-ink);
}

.aval-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  align-items: start;
  gap: clamp(18px, 2.6vw, 30px);
  margin-top: 18px;
}

.aval-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.aval-form__block {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: clamp(14px, 2.4vw, 20px);
  border: 1px solid var(--color-line);
  border-radius: 16px;
  background: var(--color-card);
}

.aval-form__title {
  padding: 0;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.aval-form__lede {
  margin-top: -4px;
  font-size: var(--fs-11);
  line-height: 1.55;
  color: var(--color-ink-mute);
}

.aval-form__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 12px;
}

.aval-form__wide {
  grid-column: 1 / -1;
}

.kind {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
}

.kind__option {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 11px;
  border: 1px solid var(--color-line);
  border-radius: 11px;
  background: var(--color-card);
  text-align: left;
}

.kind__option:hover:not(:disabled) {
  border-color: var(--color-line-strong);
}

.kind__option.is-active {
  border-color: var(--color-moss);
  background: color-mix(in srgb, var(--color-moss-soft) 40%, var(--color-card));
  box-shadow: 0 0 0 1px var(--color-moss) inset;
}

.kind__option:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.kind__option svg {
  width: 17px;
  height: 17px;
  flex: none;
  margin-top: 1px;
  color: var(--color-ink-mute);
}

.kind__option.is-active svg {
  color: var(--color-moss-dark);
}

.kind__option span {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.kind__option strong {
  font-size: var(--fs-11);
  color: var(--color-ink);
}

.kind__option small {
  font-size: var(--fs-11);
  line-height: 1.4;
  color: var(--color-ink-mute);
}

.ruia {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 11px;
  border: 1px dashed var(--color-line-strong);
  border-radius: 10px;
  cursor: pointer;
}

.ruia input {
  width: 15px;
  height: 15px;
  flex: none;
  margin-top: 1px;
  accent-color: var(--color-moss);
}

.ruia span {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.ruia strong {
  font-size: var(--fs-11);
  color: var(--color-ink);
}

.ruia small {
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.docs {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.doc label {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 9px 10px;
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--color-paper);
  cursor: pointer;
}

.doc label:hover {
  border-color: var(--color-line-strong);
}

.doc input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.doc__box {
  display: grid;
  place-items: center;
  width: 17px;
  height: 17px;
  flex: none;
  margin-top: 1px;
  border: 1px solid var(--color-line-strong);
  border-radius: 5px;
  background: var(--color-card);
  color: transparent;
}

.doc__box svg {
  width: 12px;
  height: 12px;
}

.doc input:checked + .doc__box {
  border-color: var(--color-moss);
  background: var(--color-moss);
  color: #fffffe;
}

.doc input:focus-visible + .doc__box {
  outline: 2px solid var(--color-moss);
  outline-offset: 2px;
}

.doc__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.doc__body strong {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  font-size: var(--fs-11);
  color: var(--color-ink);
}

.doc__body em {
  padding: 0 5px;
  border-radius: 999px;
  background: var(--color-moss-soft);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-style: normal;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.doc__body small {
  font-size: var(--fs-11);
  line-height: 1.4;
  color: var(--color-ink-mute);
}

.doc__icon {
  width: 14px;
  height: 14px;
  flex: none;
  margin-top: 2px;
  color: var(--color-line-strong);
}

.aval-form__count {
  display: flex;
  align-items: baseline;
  gap: 5px;
}

.aval-form__count strong {
  font-family: var(--font-display);
  font-size: var(--fs-22);
  font-weight: 600;
  line-height: 1;
  color: var(--color-moss-dark);
  font-variant-numeric: tabular-nums;
}

.aval-form__count span {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.aval-form__locked {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 9px 11px;
  border-radius: 9px;
  background: var(--color-amber-soft);
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-amber-ink);
}

.aval-form__locked svg {
  width: 13px;
  height: 13px;
  flex: none;
  margin-top: 1px;
}

.aval-form__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 2px 0;
  border-top: 1px solid var(--color-line);
}

.aval-form__foot .btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  transform: none;
}

.s-error ul {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 4px 0 0;
  padding-left: 16px;
}

.aval-aside {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.review {
  border-color: color-mix(in srgb, var(--color-amber) 32%, var(--color-line));
}

.review__text {
  font-size: var(--fs-11);
  line-height: 1.55;
  color: var(--color-ink-soft);
}

.review .s-field {
  margin-top: 10px;
}

.review__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 9px;
}

.review__note {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin-top: 9px;
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.review__note svg {
  width: 12px;
  height: 12px;
  flex: none;
  margin-top: 1px;
}

.req + .req {
  margin-top: 12px;
  padding-top: 11px;
  border-top: 1px dashed var(--color-line);
}

.req h3 {
  font-size: var(--fs-11);
  font-weight: 700;
  color: var(--color-ink);
}

.req p {
  margin-top: 2px;
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.req ul {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 6px 0 0;
  padding-left: 15px;
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-ink-soft);
}

.req__source {
  margin-top: 11px;
  padding-top: 9px;
  border-top: 1px dashed var(--color-line);
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--color-ink-mute);
}

.req__source a {
  color: var(--color-moss-ink);
  text-underline-offset: 3px;
}

.dates {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dates li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.dates strong {
  max-width: 62%;
  font-size: var(--fs-11);
  font-weight: 600;
  text-align: right;
  color: var(--color-ink);
}

@media (max-width: 1023px) {
  .aval-grid {
    grid-template-columns: minmax(0, 1fr) 280px;
  }
}

@media (max-width: 899px) {
  .aval-grid {
    display: flex;
    flex-direction: column;
  }

  .aval-aside {
    width: 100%;
  }
}

@media (max-width: 640px) {
  .aval-form__grid,
  .kind {
    grid-template-columns: 1fr;
  }

  .gate {
    flex-wrap: wrap;
  }

  .gate__side {
    width: 100%;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding-top: 9px;
    border-top: 1px dashed var(--color-line);
  }

  .aval-form__foot {
    align-items: stretch;
    flex-direction: column;
  }

  .aval-form__foot .btn {
    justify-content: center;
  }
}
</style>
