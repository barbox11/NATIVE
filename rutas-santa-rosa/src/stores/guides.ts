import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import {
  LOS_NEVADOS,
  guideDocumentsFor,
  type GuideDocumentDefinition,
} from '@/data/protected-areas'
import type { GuideApplication, GuideStatus } from '@/types/guides'

const STORAGE_KEY = 'native.guides.v1'
const SAVE_DELAY = 200

function addYears(date: Date, years: number): string {
  const next = new Date(date)
  next.setFullYear(next.getFullYear() + years)
  return next.toISOString().slice(0, 10)
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function emptyApplication(): GuideApplication {
  return {
    id: 'NAT-2026-0001',
    kind: 'persona_natural',
    legalName: '',
    documentId: '',
    email: '',
    phone: '',
    rntNumber: '',
    rntExpiresAt: '',
    professionalCardNumber: '',
    professionalCardExpiresAt: '',
    firstAidExpiresAt: '',
    repseCompletedAt: '',
    ruiaClear: false,
    insuranceExpiresAt: '',
    specialties: '',
    areaId: LOS_NEVADOS.id,
    documents: {},
    status: 'sin_solicitud',
    submittedAt: undefined,
    reviewedAt: undefined,
    reviewNote: '',
    validUntil: undefined,
  }
}

function normalize(raw: unknown): GuideApplication {
  const base = emptyApplication()
  if (!raw || typeof raw !== 'object') return base
  const value = raw as Partial<GuideApplication>
  return {
    ...base,
    ...value,
    kind: value.kind === 'persona_juridica' ? 'persona_juridica' : 'persona_natural',
    areaId: value.areaId === LOS_NEVADOS.id ? value.areaId : LOS_NEVADOS.id,
    documents:
      value.documents && typeof value.documents === 'object' ? { ...value.documents } : {},
    status: value.status ?? 'sin_solicitud',
  }
}

function readStorage(): GuideApplication {
  if (typeof window === 'undefined') return emptyApplication()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? normalize(JSON.parse(raw)) : emptyApplication()
  } catch {
    return emptyApplication()
  }
}

export const GUIDE_STATUS_LABEL: Record<GuideStatus, string> = {
  sin_solicitud: 'Sin solicitud',
  borrador: 'Borrador',
  en_revision: 'En revisión',
  avalado: 'Avalado',
  rechazado: 'Rechazado',
  vencido: 'Vencido',
}

export const useGuidesStore = defineStore('guides', () => {
  const application = ref<GuideApplication>(readStorage())
  let saveTimer = 0

  watch(
    application,
    () => {
      if (typeof window === 'undefined') return
      window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(() => {
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(application.value))
        } catch {
          // La solicitud sigue en memoria si el navegador no deja guardar.
        }
      }, SAVE_DELAY)
    },
    { deep: true },
  )

  const isLegalEntity = computed(() => application.value.kind === 'persona_juridica')

  const documentsForKind = computed<GuideDocumentDefinition[]>(() =>
    guideDocumentsFor(application.value.kind),
  )

  const requiredDocuments = computed(() =>
    documentsForKind.value.filter((doc) => doc.required),
  )

  const missingDocuments = computed(() =>
    requiredDocuments.value.filter((doc) => !application.value.documents[doc.id]),
  )

  const missingFields = computed(() => {
    const value = application.value
    const missing: string[] = []
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.email.trim())
    if (value.legalName.trim().length < 3) missing.push('Nombre completo o razón social')
    if (value.documentId.trim().length < 5) missing.push('Documento de identidad o NIT')
    if (!emailOk) missing.push('Correo electrónico válido')
    if (value.phone.trim().length < 7) missing.push('Teléfono de contacto')
    if (value.rntNumber.trim().length < 4) missing.push('Número de RNT')
    if (!value.rntExpiresAt) missing.push('Vencimiento del RNT')
    if (!value.firstAidExpiresAt) missing.push('Vencimiento de primeros auxilios')
    if (!value.repseCompletedAt) missing.push('Fecha de capacitación REPSE')
    if (!value.ruiaClear) missing.push('Certificado RUIA sin reportes')
    if (value.kind === 'persona_natural' && value.professionalCardNumber.trim().length < 4) {
      missing.push('Número de tarjeta profesional')
    }
    if (value.kind === 'persona_natural' && !value.professionalCardExpiresAt) {
      missing.push('Vencimiento de la tarjeta profesional')
    }
    if (value.kind === 'persona_juridica' && !value.insuranceExpiresAt) {
      missing.push('Vencimiento de la póliza')
    }
    return missing
  })

  const readyToSubmit = computed(
    () => missingFields.value.length === 0 && missingDocuments.value.length === 0,
  )

  const effectiveStatus = computed<GuideStatus>(() => {
    const value = application.value
    if (value.status !== 'avalado') return value.status
    if (value.validUntil && value.validUntil < todayISO()) return 'vencido'
    return 'avalado'
  })

  const statusLabel = computed(() => GUIDE_STATUS_LABEL[effectiveStatus.value])

  const isApproved = computed(() => effectiveStatus.value === 'avalado')

  const isEditable = computed(
    () => effectiveStatus.value !== 'en_revision' && effectiveStatus.value !== 'avalado',
  )

  const daysToExpiry = computed(() => {
    if (!application.value.validUntil) return null
    const target = new Date(`${application.value.validUntil}T23:59:59`)
    const diff = target.getTime() - Date.now()
    return Math.ceil(diff / (24 * 60 * 60 * 1000))
  })

  function updateDraft(patch: Partial<GuideApplication>) {
    if (!isEditable.value) return
    Object.assign(application.value, patch)
    if (application.value.status === 'sin_solicitud') application.value.status = 'borrador'
  }

  function toggleDocument(id: string, loaded?: boolean) {
    if (!isEditable.value) return
    const next = loaded ?? !application.value.documents[id]
    application.value.documents = { ...application.value.documents, [id]: next }
    if (application.value.status === 'sin_solicitud') application.value.status = 'borrador'
  }

  function submit(): { ok: boolean; missing: string[] } {
    const missing = [...missingFields.value, ...missingDocuments.value.map((doc) => doc.label)]
    if (missing.length > 0) return { ok: false, missing }
    application.value.status = 'en_revision'
    application.value.submittedAt = new Date().toISOString()
    application.value.reviewedAt = undefined
    application.value.reviewNote = ''
    application.value.validUntil = undefined
    return { ok: true, missing: [] }
  }

  /**
   * Revisión manual de demostración. No simula una integración oficial con el
   * parque: deja claro en la interfaz que es una decisión local del prototipo.
   */
  function review(decision: 'avalado' | 'rechazado', note = '') {
    if (application.value.status !== 'en_revision') return
    application.value.status = decision
    application.value.reviewedAt = new Date().toISOString()
    application.value.reviewNote = note.trim()
    application.value.validUntil =
      decision === 'avalado' ? addYears(new Date(), 1) : undefined
  }

  function requestRenewal() {
    application.value.status = 'en_revision'
    application.value.submittedAt = new Date().toISOString()
    application.value.reviewNote = 'Renovación solicitada desde el prototipo.'
  }

  function resetApplication() {
    application.value = emptyApplication()
  }

  function canPublishFor(areaId: string | undefined): boolean {
    return Boolean(areaId) && isApproved.value && application.value.areaId === areaId
  }

  return {
    application,
    isLegalEntity,
    documentsForKind,
    requiredDocuments,
    missingDocuments,
    missingFields,
    readyToSubmit,
    effectiveStatus,
    statusLabel,
    isApproved,
    isEditable,
    daysToExpiry,
    updateDraft,
    toggleDocument,
    submit,
    review,
    requestRenewal,
    resetApplication,
    canPublishFor,
  }
})
