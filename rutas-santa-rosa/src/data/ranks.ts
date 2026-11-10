export type RankId =
  | 'semilla'
  | 'caminante'
  | 'explorador'
  | 'rastreador'
  | 'guia'
  | 'guardian'
  | 'baquiano'
  | 'leyenda'

export type RankIcon =
  | 'sprout'
  | 'footprints'
  | 'compass'
  | 'paw'
  | 'mountain'
  | 'trees'
  | 'badge'
  | 'crown'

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
 * Ocho niveles de camino: de la semilla que empieza bajo la hojarasca a la
 * leyenda que ya hace parte del territorio. Los umbrales son acumulados y no
 * se pierden por inactividad.
 */
export const RANKS: Rank[] = [
  {
    id: 'semilla',
    index: 1,
    name: 'Semilla',
    min: 0,
    tagline: 'Todo empieza bajo la hojarasca.',
    icon: 'sprout',
    color: '#8a7a68',
    ink: '#5f5648',
    soft: '#efe9e2',
    light: '#cbbfae',
    perks: ['Perfil público y bitácora', 'Marco de avatar básico', 'Una foto por entrada'],
    reward: {
      title: 'Marco de avatar básico',
      detail: 'Tu perfil y tu bitácora desde el primer paso.',
      kind: 'digital',
      status: 'activa',
    },
  },
  {
    id: 'caminante',
    index: 2,
    name: 'Caminante',
    min: 100,
    tagline: 'Ya reconoces el ritmo del sendero.',
    icon: 'footprints',
    color: '#6d7171',
    ink: '#4c5151',
    soft: '#e6e9e9',
    light: '#b8c2c2',
    perks: ['Insignia de Caminante', 'Hasta 5 fotos por reseña', 'Comentar y guardar'],
    reward: {
      title: 'Insignia Caminante',
      detail: 'Insignia digital y hasta 5 fotos por reseña.',
      kind: 'digital',
      status: 'activa',
    },
  },
  {
    id: 'explorador',
    index: 3,
    name: 'Explorador',
    min: 500,
    tagline: 'Sales a buscar lo que el mapa no dice.',
    icon: 'compass',
    color: '#078080',
    ink: '#056464',
    soft: '#d8eeee',
    light: '#7cc4c2',
    perks: ['Color de nombre verde', 'Puedes crear quedadas', 'Insignia de Explorador'],
    reward: {
      title: 'Nombre en verde',
      detail: 'Tu nombre se distingue en la comunidad y puedes crear quedadas.',
      kind: 'digital',
      status: 'activa',
    },
  },
  {
    id: 'rastreador',
    index: 4,
    name: 'Rastreador',
    min: 1500,
    tagline: 'Lees el terreno antes de pisarlo.',
    icon: 'paw',
    color: '#2f6f7f',
    ink: '#24596a',
    soft: '#dcebee',
    light: '#8ecdd8',
    perks: [
      'Marco de avatar plateado',
      'Puedes crear grupos',
      'Acceso anticipado a nuevas funciones',
    ],
    reward: {
      title: 'Marco de avatar plateado',
      detail: 'Marco plateado, grupos y acceso anticipado a nuevas funciones.',
      kind: 'digital',
      status: 'activa',
    },
  },
  {
    id: 'guia',
    index: 5,
    name: 'Guía de Montaña',
    min: 4000,
    tagline: 'Otros caminan con tu experiencia.',
    icon: 'mountain',
    color: '#f45d48',
    ink: '#b93b2c',
    soft: '#fde3df',
    light: '#f7a89b',
    perks: [
      'Tus rutas se aprueban más rápido',
      'Voto en correcciones de la comunidad',
    ],
    reward: {
      title: 'Sello Guía de Montaña',
      detail: 'Tus rutas se aprueban más rápido y votas en correcciones de la comunidad.',
      kind: 'digital',
      status: 'activa',
    },
  },
  {
    id: 'guardian',
    index: 6,
    name: 'Guardián del Bosque',
    min: 8000,
    tagline: 'Cuidas el camino y a quienes lo recorren.',
    icon: 'trees',
    color: '#14514f',
    ink: '#0f3d3b',
    soft: '#d6e9e7',
    light: '#85bdb8',
    perks: ['Puedes ayudar a moderar', 'Camiseta o recuerdo físico del proyecto'],
    reward: {
      title: 'Camiseta o recuerdo físico',
      detail: 'Puedes ayudar a moderar y recibes una camiseta o recuerdo del proyecto.',
      kind: 'fisica',
      status: 'proximamente',
    },
  },
  {
    id: 'baquiano',
    index: 7,
    name: 'Baquiano',
    min: 15000,
    tagline: 'Tu palabra orienta a la comunidad.',
    icon: 'badge',
    color: '#b8462f',
    ink: '#8f2f1e',
    soft: '#f7ddd6',
    light: '#e2a090',
    perks: ['Sello de guía local verificado', 'Descuentos con aliados'],
    reward: {
      title: 'Sello de guía local',
      detail: 'Verificación con revisión y descuentos con aliados.',
      kind: 'local',
      status: 'convenio',
    },
  },
  {
    id: 'leyenda',
    index: 8,
    name: 'Leyenda de Santa Rosa',
    min: 30000,
    tagline: 'Tu nombre ya hace parte del territorio.',
    icon: 'crown',
    color: '#232323',
    ink: '#141414',
    soft: '#e8e6e4',
    light: '#cfcbc7',
    perks: [
      'Muro de honor',
      'Nombre en un sitio de la ruta o en la portada',
      'Experiencia gratis con aliados',
    ],
    reward: {
      title: 'Muro de honor',
      detail:
        'Tu nombre en un sitio de la ruta o en la portada, y una experiencia gratis con aliados.',
      kind: 'local',
      status: 'convenio',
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
