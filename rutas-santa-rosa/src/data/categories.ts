export type CategoryId = 'sendero' | 'rio' | 'ciclismo' | 'acampada'

/**
 * Patrón de línea de cada categoría. Sirve para distinguir el mapa sin depender
 * del color: continuo, ondulado, discontinuo y punteado.
 */
export type CategoryPattern = 'solid' | 'wave' | 'dash' | 'dot'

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
  pattern: CategoryPattern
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
    pattern: 'solid',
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
    pattern: 'wave',
    scene: 'radial-gradient(120% 120% at 15% 0%, #4fb6cd 0%, #0e7490 50%, #084a60 100%)',
    iconSvg:
      '<path d="M2 8c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 14c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>',
  },
  ciclismo: {
    id: 'ciclismo',
    label: 'Ciclismo',
    short: 'Ciclorruta',
    color: '#d96a1f',
    ink: '#a04a12',
    light: '#f0b27a',
    soft: '#fbe6d2',
    pattern: 'dash',
    scene: 'radial-gradient(120% 120% at 15% 0%, #f2954c 0%, #d96a1f 52%, #8a3d0e 100%)',
    iconSvg:
      '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
  },
  acampada: {
    id: 'acampada',
    label: 'Acampada',
    short: 'Acampada',
    color: '#7a4b2a',
    ink: '#5f381d',
    light: '#cba884',
    soft: '#eadccd',
    pattern: 'dot',
    scene: 'radial-gradient(120% 120% at 15% 0%, #a97448 0%, #7a4b2a 52%, #4b2c17 100%)',
    iconSvg: '<path d="M3.5 21 14 3"/><path d="M20.5 21 10 3"/><path d="M15.5 21 12 15l-3.5 6"/><path d="M2 21h20"/>',
  },
}

export const CATEGORY_ORDER: CategoryId[] = ['sendero', 'rio', 'ciclismo', 'acampada']
