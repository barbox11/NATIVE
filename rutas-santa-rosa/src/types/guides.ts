export type GuideKind = 'persona_natural' | 'persona_juridica'

export type GuideStatus =
  | 'sin_solicitud'
  | 'borrador'
  | 'en_revision'
  | 'avalado'
  | 'rechazado'
  | 'vencido'

export interface GuideApplication {
  id: string
  kind: GuideKind
  legalName: string
  documentId: string
  email: string
  phone: string
  rntNumber: string
  rntExpiresAt: string
  professionalCardNumber: string
  professionalCardExpiresAt: string
  firstAidExpiresAt: string
  repseCompletedAt: string
  ruiaClear: boolean
  insuranceExpiresAt: string
  specialties: string
  areaId: string
  documents: Record<string, boolean>
  status: GuideStatus
  submittedAt?: string
  reviewedAt?: string
  reviewNote?: string
  validUntil?: string
}
