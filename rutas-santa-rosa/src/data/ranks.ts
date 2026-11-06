export type RankId = 'musgo' | 'helecho' | 'guadual' | 'roble' | 'condor' | 'paramo' | 'cumbre'

export type RankIcon = 'sprout' | 'leaf' | 'trees' | 'roble' | 'bird' | 'paramo' | 'crown'

export type RewardKind = 'digital' | 'local' | 'fisica'

export interface RankReward {
  title: string
  detail: string
  kind: RewardKind
  status: 'activa' | 'convenio' | 'proximamente'
}

export interface Rank {
  id: RankId
  index: number
  name: string
  min: number
  tagline: string
  icon: RankIcon
  color: string
  /** Variante accesible para texto sobre papel. */
  ink: string
  soft: string
  /** Variante accesible sobre fondo noche. */
  light: string
  perks: string[]
  reward: RankReward
}

/**
 * Siete ecosistemas ordenados por altitud: del musgo que cubre la piedra a la
 * cumbre. Los umbrales son acumulados y no se pierden por inactividad.
 */
export const RANKS: Rank[] = [
  {
    id: 'musgo',
    index: 1,
    name: 'Musgo',
    min: 0,
    tagline: 'Empezar a cubrir la piedra.',
    icon: 'sprout',
    color: '#6b7a6d',
    ink: '#4c5b4e',
    soft: '#e4e8e0',
    light: '#b9c9b6',
    perks: ['Perfil público y bitácora', 'Guardar rutas y lugares', 'Una foto por salida'],
    reward: {
      title: 'Sello de bienvenida',
      detail: 'El primer sello de tu pasaporte NATIVE.',
      kind: 'digital',
      status: 'activa',
    },
  },
  {
    id: 'helecho',
    index: 2,
    name: 'Helecho',
    min: 150,
    tagline: 'Ya sabes leer la humedad del sendero.',
    icon: 'leaf',
    color: '#1f6f43',
    ink: '#145230',
    soft: '#dcecdd',
    light: '#9fc7ac',
    perks: ['Publicar salidas y hallazgos', 'Comentar y reaccionar', 'Tres fotos por salida'],
    reward: {
      title: 'Plantilla de bitácora',
      detail: 'PDF imprimible para llevar tus salidas al papel.',
      kind: 'digital',
      status: 'activa',
    },
  },
  {
    id: 'guadual',
    index: 3,
    name: 'Guadual',
    min: 400,
    tagline: 'Tu recorrido ya tiene memoria.',
    icon: 'trees',
    color: '#0e7490',
    ink: '#0b6478',
    soft: '#d5ecf1',
    light: '#7fd0e6',
    perks: ['Colecciones de rutas', 'Historias de 24 horas', 'Mapa personal de huellas'],
    reward: {
      title: 'Insignia Guadual',
      detail: 'Sello digital y tema “musgo” para tu perfil.',
      kind: 'digital',
      status: 'activa',
    },
  },
  {
    id: 'roble',
    index: 4,
    name: 'Roble',
    min: 900,
    tagline: 'Sostienes el bosque con tu experiencia.',
    icon: 'roble',
    color: '#c97b2e',
    ink: '#8a4b12',
    soft: '#f6e6cf',
    light: '#e8b877',
    perks: ['Proponer rutas nuevas', 'Seis fotos por salida', 'Editar durante 24 horas'],
    reward: {
      title: '10 % en café aliado',
      detail: 'Descuento en cafés de especialidad del municipio.',
      kind: 'local',
      status: 'convenio',
    },
  },
  {
    id: 'condor',
    index: 5,
    name: 'Cóndor',
    min: 1800,
    tagline: 'Ves el territorio desde arriba.',
    icon: 'bird',
    color: '#b4553a',
    ink: '#9e4630',
    soft: '#f3ddd5',
    light: '#e2a38c',
    perks: ['Verificar salidas', 'Destacar una publicación al mes', 'Crear quedadas'],
    reward: {
      title: 'Parche bordado',
      detail: 'Parche de tela y prioridad en quedadas NATIVE.',
      kind: 'fisica',
      status: 'convenio',
    },
  },
  {
    id: 'paramo',
    index: 6,
    name: 'Páramo',
    min: 3200,
    tagline: 'Cuidas el agua que baja.',
    icon: 'paramo',
    color: '#3f5a6b',
    ink: '#2f4654',
    soft: '#dde7ec',
    light: '#a9c4d1',
    perks: ['Moderar reportes', 'Rutas privadas', 'Ser embajador local'],
    reward: {
      title: 'Salida guiada anual',
      detail: 'Una caminata guiada y 20 % en campings aliados.',
      kind: 'local',
      status: 'convenio',
    },
  },
  {
    id: 'cumbre',
    index: 7,
    name: 'Cumbre',
    min: 6000,
    tagline: 'Representas a NATIVE.',
    icon: 'crown',
    color: '#b8871f',
    ink: '#7a5a10',
    soft: '#f4e8c8',
    light: '#e8c887',
    perks: ['Consejo NATIVE', 'Acceso beta', 'Mención en portada'],
    reward: {
      title: 'Kit de campo',
      detail: 'Parche de cumbre, libreta y kit de campo NATIVE.',
      kind: 'fisica',
      status: 'proximamente',
    },
  },
]

export function rankFor(huellas: number): Rank {
  let current = RANKS[0]
  for (const rank of RANKS) {
    if (huellas >= rank.min) current = rank
    else break
  }
  return current
}

export function nextRankFor(huellas: number): Rank | null {
  return RANKS.find((rank) => rank.min > huellas) ?? null
}

export interface RankProgress {
  rank: Rank
  next: Rank | null
  floor: number
  ceiling: number
  percent: number
  remaining: number
}

export function rankProgress(huellas: number): RankProgress {
  const rank = rankFor(huellas)
  const next = nextRankFor(huellas)
  const floor = rank.min
  const ceiling = next?.min ?? rank.min
  const percent = next ? Math.min(100, ((huellas - floor) / (ceiling - floor)) * 100) : 100
  return {
    rank,
    next,
    floor,
    ceiling,
    percent,
    remaining: next ? Math.max(0, next.min - huellas) : 0,
  }
}

export function rankById(id: string): Rank {
  return RANKS.find((rank) => rank.id === id) ?? RANKS[0]
}
