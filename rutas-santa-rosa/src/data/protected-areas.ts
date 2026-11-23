/**
 * Áreas protegidas y requisitos de guianza.
 *
 * IMPORTANTE: el perímetro de Los Nevados que vive aquí es una **aproximación
 * demostrativa** para el prototipo. No es un polígono oficial y no debe usarse
 * para navegación ni para decidir un ingreso real. Antes de producción hay que
 * reemplazarlo por la geometría publicada por Parques Nacionales Naturales
 * (o por la autoridad que corresponda) con su licencia y fecha.
 */

export type ProtectedAreaKind = 'pnn' | 'sff' | 'rn' | 'distrito'

export type BoundaryQuality = 'official' | 'simplified'

export interface ProtectedAreaEntry {
  id: string
  name: string
  /** Coordenadas `[lng, lat]` para MapLibre. */
  coordinates: [number, number]
  authorized: boolean
  note: string
}

export interface ProtectedArea {
  id: string
  name: string
  kind: ProtectedAreaKind
  authority: string
  /** Polígono simplificado `[lng, lat]`. */
  boundary: [number, number][]
  boundaryQuality: BoundaryQuality
  boundaryNote: string
  dataSource: string
  updatedAt: string
  entryPoints: ProtectedAreaEntry[]
  requiresAuthorizedGuide: boolean
  bookingLeadDays: number
  maxGroupSize: number
  officialUrl: string
  contact: string
}

export interface GuideRequirementGroup {
  title: string
  lead: string
  items: string[]
}

/**
 * Perímetro demostrativo del PNN Los Nevados. Cubre el macizo entre el sur de
 * Caldas, el oriente de Risaralda y el norte del Quindío. Repetimos: es una
 * silueta de trabajo, no la delimitación oficial.
 */
export const LOS_NEVADOS_BOUNDARY: [number, number][] = [
  [-75.556, 5.004],
  [-75.505, 5.026],
  [-75.442, 5.029],
  [-75.384, 5.008],
  [-75.332, 4.972],
  [-75.3, 4.926],
  [-75.284, 4.872],
  [-75.292, 4.818],
  [-75.322, 4.762],
  [-75.37, 4.718],
  [-75.43, 4.694],
  [-75.49, 4.706],
  [-75.536, 4.742],
  [-75.562, 4.792],
  [-75.568, 4.85],
  [-75.562, 4.914],
  [-75.556, 5.004],
]

export const LOS_NEVADOS: ProtectedArea = {
  id: 'pnn-los-nevados',
  name: 'Parque Nacional Natural Los Nevados',
  kind: 'pnn',
  authority: 'Parques Nacionales Naturales de Colombia',
  boundary: LOS_NEVADOS_BOUNDARY,
  boundaryQuality: 'simplified',
  boundaryNote:
    'Perímetro demostrativo para el prototipo. Falta cargar el polígono oficial del PNN antes de producción.',
  dataSource: 'Elaboración propia a partir de la descripción pública del macizo. Pendiente: PNN / IGAC.',
  updatedAt: '2026-11-20',
  entryPoints: [
    {
      id: 'termales-del-ruiz',
      name: 'Sector Termales del Ruiz',
      coordinates: [-75.3747, 4.9727],
      authorized: true,
      note: 'Acceso por Villamaría (Caldas). Sujeto a cupo y horario del parque.',
    },
    {
      id: 'laguna-del-otun',
      name: 'Sector Laguna del Otún',
      coordinates: [-75.42, 4.789],
      authorized: true,
      note: 'Ingreso acompañado y con registro previo. No hay entrada libre.',
    },
    {
      id: 'la-florida',
      name: 'Borde occidental · La Florida',
      coordinates: [-75.552, 4.9],
      authorized: false,
      note: 'No es un punto de entrada autorizado al PNN. Se usa solo como referencia de aproximación.',
    },
  ],
  requiresAuthorizedGuide: true,
  bookingLeadDays: 15,
  maxGroupSize: 12,
  officialUrl: 'https://www.parquesnacionales.gov.co/',
  contact: 'Parques Nacionales Naturales · Dirección Territorial Andes Occidentales',
}

export const PROTECTED_AREAS: ProtectedArea[] = [LOS_NEVADOS]

export function protectedAreaById(id: string | undefined | null): ProtectedArea | undefined {
  if (!id) return undefined
  return PROTECTED_AREAS.find((area) => area.id === id)
}

export const GUIDE_REQUIREMENTS: GuideRequirementGroup[] = [
  {
    title: 'Persona natural que guía',
    lead: 'Para operar senderos del PNN Los Nevados con visitantes.',
    items: [
      'Tarjeta Profesional de Guía de Turismo vigente, expedida por el MinCIT.',
      'Registro Nacional de Turismo (RNT) vigente.',
      'Certificado de formación en guianza (SENA o institución habilitada).',
      'Soporte vital básico, primeros auxilios y RCP vigentes (no mayor a 2 años).',
      'Capacitación REPSE del área protegida.',
      'Certificado de no estar reportado en el RUIA.',
      'Bitácora de experiencia y recorridos realizados.',
      'Aval o autorización del parque para los senderos que opera.',
    ],
  },
  {
    title: 'Persona jurídica u operador',
    lead: 'Para agencias, operadores y empresas de turismo.',
    items: [
      'Certificado de existencia y representación legal.',
      'RNT vigente y RUT.',
      'Cámara de comercio y póliza de responsabilidad civil.',
      'Formato de solicitud y compromiso ambiental y de calidad.',
      'REPSE y capacitación del personal que ingresa al área.',
      'Certificado de no estar reportado en el RUIA.',
      'Bitácora de recorridos y de personas atendidas.',
      'Guías vinculados con sus credenciales vigentes.',
      'Aval del parque y relación de senderos autorizados.',
    ],
  },
]

/**
 * Documentos que la solicitud de demostración pide marcar. En producción cada
 * uno tendrá archivo, fecha de vencimiento y revisión humana.
 */
export interface GuideDocumentDefinition {
  id: string
  label: string
  detail: string
  appliesTo: 'natural' | 'juridica' | 'ambas'
  required: boolean
}

export const GUIDE_DOCUMENTS: GuideDocumentDefinition[] = [
  {
    id: 'identidad',
    label: 'Documento de identidad',
    detail: 'Cédula de ciudadanía o residencia de la persona solicitante.',
    appliesTo: 'ambas',
    required: true,
  },
  {
    id: 'tarjeta',
    label: 'Tarjeta Profesional de Guía',
    detail: 'Vigente y expedida por el Ministerio de Comercio, Industria y Turismo.',
    appliesTo: 'natural',
    required: true,
  },
  {
    id: 'rnt',
    label: 'Registro Nacional de Turismo',
    detail: 'RNT vigente con número verificable.',
    appliesTo: 'ambas',
    required: true,
  },
  {
    id: 'formacion',
    label: 'Formación en guianza',
    detail: 'Certificado del SENA o de una institución habilitada.',
    appliesTo: 'natural',
    required: true,
  },
  {
    id: 'primeros-auxilios',
    label: 'Primeros auxilios y RCP',
    detail: 'Certificado vigente, no mayor a dos años.',
    appliesTo: 'ambas',
    required: true,
  },
  {
    id: 'repse',
    label: 'Capacitación REPSE',
    detail: 'Registro de Prestadores de Servicios Turísticos del área protegida.',
    appliesTo: 'ambas',
    required: true,
  },
  {
    id: 'ruia',
    label: 'Certificado RUIA',
    detail: 'Sin reportes de maltrato animal vigentes.',
    appliesTo: 'ambas',
    required: true,
  },
  {
    id: 'bitacora',
    label: 'Bitácora de recorridos',
    detail: 'Experiencia comprobable en el área o en alta montaña.',
    appliesTo: 'ambas',
    required: true,
  },
  {
    id: 'aval-parque',
    label: 'Aval del parque',
    detail: 'Autorización del PNN para los senderos que se van a operar.',
    appliesTo: 'ambas',
    required: true,
  },
  {
    id: 'camara',
    label: 'Cámara de comercio',
    detail: 'Certificado de existencia y representación legal.',
    appliesTo: 'juridica',
    required: true,
  },
  {
    id: 'rut',
    label: 'RUT',
    detail: 'Registro Único Tributario de la empresa.',
    appliesTo: 'juridica',
    required: true,
  },
  {
    id: 'poliza',
    label: 'Póliza de responsabilidad civil',
    detail: 'Cobertura vigente para actividades en alta montaña.',
    appliesTo: 'juridica',
    required: true,
  },
  {
    id: 'guias',
    label: 'Guías vinculados',
    detail: 'Lista de guías con tarjeta profesional y RNT vigentes.',
    appliesTo: 'juridica',
    required: true,
  },
]

export function guideDocumentsFor(kind: 'persona_natural' | 'persona_juridica') {
  const target = kind === 'persona_natural' ? 'natural' : 'juridica'
  return GUIDE_DOCUMENTS.filter((doc) => doc.appliesTo === 'ambas' || doc.appliesTo === target)
}
