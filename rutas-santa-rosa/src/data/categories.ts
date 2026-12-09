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
    color: '#078080',
    ink: '#056464',
    light: '#7cc4c2',
    soft: '#d8eeee',
    pattern: 'solid',
    scene: 'radial-gradient(120% 120% at 15% 0%, #2fb3ae 0%, #078080 48%, #045a5a 100%)',
    iconSvg: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  },
  rio: {
    id: 'rio',
    label: 'Ríos',
    short: 'Río',
    color: '#2f6f7f',
    ink: '#24596a',
    light: '#8ecdd8',
    soft: '#dcebee',
    pattern: 'wave',
    scene: 'radial-gradient(120% 120% at 15% 0%, #6fb0bf 0%, #2f6f7f 50%, #1d4a57 100%)',
    iconSvg:
      '<path d="M2 8c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 14c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>',
  },
  ciclismo: {
    id: 'ciclismo',
    label: 'Ciclismo',
    short: 'Ciclorruta',
    color: '#f45d48',
    ink: '#b8462f',
    light: '#f7a89b',
    soft: '#fde3df',
    pattern: 'dash',
    scene: 'radial-gradient(120% 120% at 15% 0%, #f79a8c 0%, #f45d48 52%, #a32d1c 100%)',
    iconSvg:
      '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
  },
  acampada: {
    id: 'acampada',
    label: 'Acampada',
    short: 'Acampada',
    color: '#6b5547',
    ink: '#4c3c30',
    light: '#b9a595',
    soft: '#ece4de',
    pattern: 'dot',
    scene: 'radial-gradient(120% 120% at 15% 0%, #a08a78 0%, #6b5547 52%, #3f3228 100%)',
    iconSvg: '<path d="M3.5 21 14 3"/><path d="M20.5 21 10 3"/><path d="M15.5 21 12 15l-3.5 6"/><path d="M2 21h20"/>',
  },
}

export const CATEGORY_ORDER: CategoryId[] = ['sendero', 'rio', 'ciclismo', 'acampada']
