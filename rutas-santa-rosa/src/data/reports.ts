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
    color: '#c8432b',
    ink: '#9e2f1c',
    soft: '#f7ddd6',
  },
  {
    id: 'arbol',
    label: 'Árbol caído',
    short: 'Árbol',
    severity: 'precaucion',
    advice: 'Hay un tronco sobre la trocha. Se puede pasar por arriba, pero no corras.',
    color: '#a9601f',
    ink: '#7a4410',
    soft: '#f6e6cf',
  },
  {
    id: 'derrumbe',
    label: 'Derrumbe en el sendero',
    short: 'Derrumbe',
    severity: 'peligro',
    advice: 'La ladera sigue moviéndose. No te detengas bajo el talud y avisa al volver.',
    color: '#c8432b',
    ink: '#9e2f1c',
    soft: '#f7ddd6',
  },
  {
    id: 'cerrado',
    label: 'Paso cerrado',
    short: 'Cerrado',
    severity: 'peligro',
    advice: 'El paso está cerrado por gestión del predio o por seguridad. Busca la ruta alterna.',
    color: '#c8432b',
    ink: '#9e2f1c',
    soft: '#f7ddd6',
  },
  {
    id: 'resbaloso',
    label: 'Sendero resbaloso',
    short: 'Resbaloso',
    severity: 'precaucion',
    advice: 'Barro y arcilla en los tramos húmedos. Baja el centro de gravedad y usa bastones.',
    color: '#a9601f',
    ink: '#7a4410',
    soft: '#f6e6cf',
  },
  {
    id: 'despejado',
    label: 'Sendero despejado',
    short: 'Despejado',
    severity: 'info',
    advice: 'El paso está limpio y señalizado. Aun así, revisa el clima antes de subir.',
    color: '#1f6f43',
    ink: '#145230',
    soft: '#dcecdd',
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
