import type { ReportSeverity, ReportStatusId } from '@/types/social'

export interface ReportStatusMeta {
  id: ReportStatusId
  label: string
  short: string
  severity: ReportSeverity
  /** Qué debería hacer la próxima persona que pase por allí. */
  advice: string
  color: string
  ink: string
  soft: string
}

export const REPORT_STATUSES: ReportStatusMeta[] = [
  {
    id: 'crecido',
    label: 'Río crecido',
    short: 'Creciente',
    severity: 'peligro',
    advice: 'No cruces el paso de piedras. Espera a que baje el caudal o busca la orilla alta.',
    color: '#d13a2c',
    ink: '#a02216',
    soft: '#fbe1dd',
  },
  {
    id: 'arbol',
    label: 'Árbol caído',
    short: 'Árbol',
    severity: 'precaucion',
    advice: 'Hay un tronco sobre la trocha. Se puede pasar por arriba, pero no corras.',
    color: '#b8462f',
    ink: '#8f2f1e',
    soft: '#fde3df',
  },
  {
    id: 'derrumbe',
    label: 'Derrumbe en el sendero',
    short: 'Derrumbe',
    severity: 'peligro',
    advice: 'La ladera sigue moviéndose. No te detengas bajo el talud y avisa al volver.',
    color: '#d13a2c',
    ink: '#a02216',
    soft: '#fbe1dd',
  },
  {
    id: 'cerrado',
    label: 'Paso cerrado',
    short: 'Cerrado',
    severity: 'peligro',
    advice: 'El paso está cerrado por gestión del predio o por seguridad. Busca la ruta alterna.',
    color: '#d13a2c',
    ink: '#a02216',
    soft: '#fbe1dd',
  },
  {
    id: 'resbaloso',
    label: 'Sendero resbaloso',
    short: 'Resbaloso',
    severity: 'precaucion',
    advice: 'Barro y arcilla en los tramos húmedos. Baja el centro de gravedad y usa bastones.',
    color: '#b8462f',
    ink: '#8f2f1e',
    soft: '#fde3df',
  },
  {
    id: 'despejado',
    label: 'Sendero despejado',
    short: 'Despejado',
    severity: 'info',
    advice: 'El paso está limpio y señalizado. Aun así, revisa el clima antes de subir.',
    color: '#078080',
    ink: '#056464',
    soft: '#d8eeee',
  },
]

export const REPORT_STATUS: Record<ReportStatusId, ReportStatusMeta> = Object.fromEntries(
  REPORT_STATUSES.map((status) => [status.id, status]),
) as Record<ReportStatusId, ReportStatusMeta>

export const REPORT_SEVERITY_LABEL: Record<ReportSeverity, string> = {
  info: 'Información',
  precaucion: 'Precaución',
  peligro: 'Peligro',
}

export function reportStatusById(id: ReportStatusId): ReportStatusMeta {
  return REPORT_STATUS[id] ?? REPORT_STATUS.despejado
}
