export type CategoryId = 'sendero' | 'rio' | 'ciclismo' | 'acampada'

export interface CategoryMeta {
  id: CategoryId
  label: string
  short: string
  color: string
  /** Variante accesible para texto pequeño sobre papel. */
  ink: string
  /** Variante accesible para texto sobre fondo noche. */
  light: string
  soft: string
  scene: string
  iconSvg: string
}

export const CATEGORY_META: Record<CategoryId, CategoryMeta> = {
  sendero: {
    id: 'sendero',
    label: 'Senderos',
    short: 'Sendero',
    color: '#1f6f43',
    ink: '#1f6f43',
    light: '#9fc7ac',
    soft: '#dcecdd',
    scene: 'radial-gradient(120% 120% at 15% 0%, #4f9d6b 0%, #1f6f43 48%, #124a2b 100%)',
    iconSvg: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  },
  rio: {
    id: 'rio',
    label: 'Ríos',
    short: 'Río',
    color: '#0e7490',
    ink: '#0b6478',
    light: '#7fd0e6',
    soft: '#d5ecf1',
    scene: 'radial-gradient(120% 120% at 15% 0%, #4fb6cd 0%, #0e7490 50%, #084a60 100%)',
    iconSvg:
      '<path d="M2 8c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 14c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>',
  },
  ciclismo: {
    id: 'ciclismo',
    label: 'Ciclismo',
    short: 'Ciclorruta',
    color: '#c97b2e',
    ink: '#8a4b12',
    light: '#e8b877',
    soft: '#f6e6cf',
    scene: 'radial-gradient(120% 120% at 15% 0%, #f0b45e 0%, #c97b2e 52%, #7f4713 100%)',
    iconSvg:
      '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
  },
  acampada: {
    id: 'acampada',
    label: 'Acampada',
    short: 'Acampada',
    color: '#b4553a',
    ink: '#9e4630',
    light: '#e2a38c',
    soft: '#f3ddd5',
    scene: 'radial-gradient(120% 120% at 15% 0%, #dd8b6c 0%, #b4553a 52%, #733322 100%)',
    iconSvg: '<path d="M3.5 21 14 3"/><path d="M20.5 21 10 3"/><path d="M15.5 21 12 15l-3.5 6"/><path d="M2 21h20"/>',
  },
}

export const CATEGORY_ORDER: CategoryId[] = ['sendero', 'rio', 'ciclismo', 'acampada']
