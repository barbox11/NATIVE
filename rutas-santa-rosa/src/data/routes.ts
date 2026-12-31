import type { CategoryId } from '@/data/categories'
import type { Difficulty } from '@/types'
import { FOTOS_REALES, type FotoReal } from '@/data/fotos-reales'

export interface RouteStop {
  /** Lugar del mapa general al que pertenece la parada. */
  placeId: string
  /** Kilómetro de la ruta en el que se llega. */
  km: number
  /** Papel de la parada dentro del recorrido. */
  kind: 'inicio' | 'parada' | 'mirador' | 'agua' | 'acampada' | 'fin'
  note: string
}

export interface TrailRoute {
  id: string
  slug: string
  name: string
  kicker: string
  category: CategoryId
  summary: string
  intro: string[]
  distanceKm: number
  elevationGainM: number
  elevationLossM: number
  durationMin: number
  /** Se usa cuando la duración se cuenta en días. */
  durationLabel?: string
  difficulty: Difficulty
  rating: number
  reviews: number
  season: string
  access: string
  water: string
  signal: string
  bestTime: string
  terrain: string
  /** Área protegida a la que pertenece la ruta, si aplica. */
  protectedAreaId?: string
  /** El ingreso exige guía u operador con aval vigente del parque. */
  requiresAuthorizedGuide?: boolean
  /** Se necesita permiso o registro previo con la autoridad del área. */
  permitRequired?: boolean
  bookingLeadDays?: number
  maxGroupSize?: number
  /** Coordenadas `[lng, lat]` de la traza, ya suavizada. */
  path: [number, number][]
  /** Muestras de altitud para el perfil, de inicio a fin. */
  profile: number[]
  stops: RouteStop[]
  tips: string[]
  seed: number
  /** Fotos reales con licencia libre del lugar (una o dos por ruta, opcional). */
  fotos?: FotoReal[]
}

/* ------------------------------------------------------------------
   Utilidades de trazado
------------------------------------------------------------------ */

/** PRNG determinista: la misma ruta dibuja siempre la misma silueta. */
export function seeded(seed: number) {
  let value = seed
  return () => {
    value |= 0
    value = (value + 0x6d2b79f5) | 0
    let t = Math.imul(value ^ (value >>> 15), 1 | value)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Convierte una lista de vértices en una traza orgánica: subdivide cada tramo
 * y lo curva ligeramente, como un sendero que sigue la ladera y no una regla.
 */
function trace(points: [number, number][], seed: number): [number, number][] {
  const random = seeded(seed)
  const out: [number, number][] = []

  for (let i = 0; i < points.length - 1; i++) {
    const [lng1, lat1] = points[i]
    const [lng2, lat2] = points[i + 1]
    const steps = 7
    const normalLng = -(lat2 - lat1)
    const normalLat = lng2 - lng1
    const bend = 0.16 + random() * 0.5
    const flip = random() > 0.5 ? 1 : -1

    for (let step = 0; step < steps; step++) {
      const t = step / steps
      const arch = Math.sin(t * Math.PI) * bend * flip
      out.push([lng1 + (lng2 - lng1) * t + normalLng * arch, lat1 + (lat2 - lat1) * t + normalLat * arch])
    }
  }

  out.push(points[points.length - 1])
  return out
}

/* ------------------------------------------------------------------
   Rutas de muestra
------------------------------------------------------------------ */

export const ROUTES: TrailRoute[] = [
  {
    id: 'r01',
    slug: 'aguas-termales-y-cascadas',
    name: 'Aguas termales y cascadas',
    kicker: 'Río y sendero · Media montaña',
    category: 'rio',
    summary:
      'Un descenso tibio entre piscinas naturales, pasarelas de madera y el rugido de La Chorrera.',
    intro: [
      'La ruta arranca donde termina el asfalto, en el cañón que baja de la vereda Termales. Durante los primeros kilómetros el sendero sube entre guaduales y el ruido del agua aparece antes que la vista: primero una quebrada, luego dos, después el vapor.',
      'La segunda mitad cambia de carácter. Se cruza el puente colgante, el bosque se cierra y la traza se vuelve húmeda y resbaladiza hasta desembocar en La Chorrera. Conviene calcular la hora de regreso antes de las lluvias de la tarde: el cañón se llena rápido.',
    ],
    distanceKm: 12.8,
    elevationGainM: 620,
    elevationLossM: 620,
    durationMin: 270,
    difficulty: 'moderada',
    rating: 4.8,
    reviews: 214,
    season: 'Todo el año',
    access: 'Bus urbano hasta Termales o 20 min en carro desde el parque principal. Parqueadero en la entrada del sendero.',
    water: 'Tres tomas: Termales, puente La Chorrera y finca El Refugio.',
    signal: 'Intermitente; nula dentro del cañón.',
    bestTime: 'Entre semana, antes de las 9:00.',
    terrain: 'Sendero de tierra, pasarelas y dos cruces de quebrada',
    path: trace(
      [
        [-75.585, 4.8675],
        [-75.582, 4.8725],
        [-75.578, 4.876],
        [-75.5745, 4.8785],
        [-75.5708, 4.8795],
        [-75.5685, 4.8825],
        [-75.565, 4.889],
        [-75.5625, 4.896],
        [-75.5602, 4.9021],
      ],
      11,
    ),
    profile: [
      1748, 1782, 1830, 1902, 1978, 2056, 2128, 2190, 2242, 2286, 2318, 2342, 2360, 2352, 2320, 2268,
      2204, 2150, 2106, 2068, 2024, 1976, 1922, 1870,
    ],
    stops: [
      {
        placeId: 'sendero-termales',
        km: 0.8,
        kind: 'inicio',
        note: 'Portón de madera y primer tramo de sombra. Deja el carro en la curva.',
      },
      {
        placeId: 'termales-santa-rosa',
        km: 3.6,
        kind: 'agua',
        note: 'Piscinas naturales y pasarelas. Buen punto para almorzar antes de seguir.',
      },
      {
        placeId: 'ciclorruta-termales',
        km: 7.2,
        kind: 'parada',
        note: 'Cruce con la ciclorruta; el sendero se estrecha y gana pendiente.',
      },
      {
        placeId: 'cascada-la-chorrera',
        km: 12.8,
        kind: 'fin',
        note: 'Caída de agua y poza. Regreso por el mismo camino antes de las 15:00.',
      },
    ],
    tips: [
      'Calzado con agarre: el segundo tramo permanece húmedo todo el año.',
      'Lleva impermeable ligero; el cañón tiene su propio clima.',
      'No hay señal en los últimos 4 km: avisa tu hora de regreso.',
    ],
    seed: 11,
    fotos: FOTOS_REALES.filter((f) => f.ruta === 'r01'),
  },
  {
    id: 'r02',
    slug: 'filo-de-la-cruz',
    name: 'Filo de la Cruz',
    kicker: 'Sendero · Bosque de niebla',
    category: 'sendero',
    summary:
      'La subida clásica de Santa Rosa: miradores sobre el valle, niebla baja y un descenso largo hasta el río.',
    intro: [
      'Se sale del parque principal con la luz todavía raspando los tejados. La ruta asciende por la cresta que separa el casco urbano del valle del Otún: primero entre cafetales, después entre helechos arborescentes y musgo.',
      'El Alto de la Cruz es el punto más alto y también el más expuesto. Si la niebla está cerrada, la recompensa llega igual: el bosque de niebla del descenso es una de las mejores partes del recorrido. El final en el río permite estirar las piernas antes del transporte de regreso.',
    ],
    distanceKm: 15.4,
    elevationGainM: 880,
    elevationLossM: 880,
    durationMin: 360,
    difficulty: 'dificil',
    rating: 4.9,
    reviews: 187,
    season: 'Diciembre a marzo',
    access: 'Salida a pie desde el parque principal. Regreso en bus desde el balneario del Otún.',
    water: 'Toma en el Alto de la Cruz y en el balneario del Otún.',
    signal: 'Buena en la cresta; se pierde en el bosque.',
    bestTime: 'Amanecer, para llegar a la cresta antes de la niebla.',
    terrain: 'Camino de herradura, escalones de tierra y cresta descubierta',
    path: trace(
      [
        [-75.621, 4.868],
        [-75.6237, 4.8691],
        [-75.618, 4.876],
        [-75.612, 4.884],
        [-75.6105, 4.891],
        [-75.604, 4.874],
        [-75.599, 4.861],
        [-75.595, 4.848],
        [-75.598, 4.858],
        [-75.602, 4.8705],
      ],
      23,
    ),
    profile: [
      1904, 1952, 2028, 2110, 2196, 2284, 2372, 2458, 2536, 2608, 2672, 2724, 2758, 2778, 2748, 2684,
      2602, 2524, 2448, 2372, 2296, 2218, 2136, 2048,
    ],
    stops: [
      {
        placeId: 'mirador-alto-cruz',
        km: 1.6,
        kind: 'mirador',
        note: 'Primer mirador sobre el casco urbano. Última sombra antes de la cresta.',
      },
      {
        placeId: 'bosque-de-niebla',
        km: 6.4,
        kind: 'parada',
        note: 'Helechos arborescentes y musgo. El descenso más bonito de la ruta.',
      },
      {
        placeId: 'mirador-valle-verde',
        km: 11.8,
        kind: 'mirador',
        note: 'Vista abierta al valle del Otún. Buen punto para la última foto.',
      },
      {
        placeId: 'balneario-rio-otun',
        km: 15.4,
        kind: 'fin',
        note: 'Pozo de agua fría y paradero de bus. Cierra los pies antes de volver.',
      },
    ],
    tips: [
      'La cresta es descubierta: gorra, protector solar y cortavientos.',
      'Hay tramos de barro profundo después de llover; bastones ayudan.',
      'El último bus desde el balneario sale hacia las 18:00.',
    ],
    seed: 23,
  },
  {
    id: 'r03',
    slug: 'ciclorruta-del-cafe',
    name: 'Ciclorruta del Café',
    kicker: 'Ciclismo · Valles cafeteros',
    category: 'ciclismo',
    summary:
      'Una tarde de pedaleo entre beneficio, sombríos y carreteras de tercer orden hasta el río Barbo.',
    intro: [
      'La ruta sale del borde urbano por la vía vieja al sur. El primer tramo es de calentamiento: carretera angosta entre muros de café y casas de bahareque. A partir del kilómetro seis el perfil se rompe en tres lomas cortas que se sienten más de lo que dicen los números.',
      'La recompensa está en Finca La Ramada, con sombra y agua, y en el descenso final al río Barbo. Es una ruta de tarde: se puede hacer con luz de sobra y volver antes de que oscurezca.',
    ],
    distanceKm: 30.8,
    elevationGainM: 640,
    elevationLossM: 640,
    durationMin: 200,
    difficulty: 'moderada',
    rating: 4.7,
    reviews: 96,
    season: 'Todo el año',
    access: 'Salida desde el parque principal por la calle 12 hacia el sur. Regreso por la misma vía.',
    water: 'Finca La Ramada y tienda del cruce del Barbo.',
    signal: 'Cobertura estable en casi todo el recorrido.',
    bestTime: 'De 15:00 a 18:00, con luz de tarde.',
    terrain: 'Asfalto de tercer orden y 4 km de destapado',
    path: trace(
      [
        [-75.62, 4.86],
        [-75.635, 4.858],
        [-75.651, 4.8602],
        [-75.643, 4.85],
        [-75.63, 4.842],
        [-75.615, 4.842],
        [-75.622, 4.834],
        [-75.63, 4.828],
      ],
      37,
    ),
    profile: [
      1452, 1486, 1532, 1588, 1624, 1602, 1568, 1540, 1586, 1642, 1698, 1742, 1728, 1684, 1632, 1588,
      1546, 1512, 1484, 1462, 1448, 1456, 1472, 1488,
    ],
    stops: [
      {
        placeId: 'ciclorruta-cafe',
        km: 6.2,
        kind: 'inicio',
        note: 'Inicio del tramo señalizado entre cafetales. Primeras tres lomas.',
      },
      {
        placeId: 'finca-la-ramada',
        km: 15.8,
        kind: 'agua',
        note: 'Sombra, agua y baño. El punto más alto de la ruta.',
      },
      {
        placeId: 'rio-barbo',
        km: 30.8,
        kind: 'fin',
        note: 'Descenso final al río. Tienda y paradero informal de regreso.',
      },
    ],
    tips: [
      'Los 4 km de destapado tienen arena suelta en las curvas.',
      'Lleva dos caramañolas: entre el km 8 y el 16 no hay tiendas.',
      'Casco y luces: el regreso coincide con el tráfico de la tarde.',
    ],
    seed: 37,
  },
  {
    id: 'r04',
    slug: 'noche-en-el-bosque',
    name: 'Noche en el bosque',
    kicker: 'Acampada · Alta montaña',
    category: 'acampada',
    summary:
      'Dos días entre cedros centenarios, una cascada escondida y el silencio de la reserva La Florida.',
    intro: [
      'La ruta está pensada para dormir arriba. Se sube con calma desde la vereda, se monta el campamento en La Florida y se camina sin peso hasta El Jordán, una cascada que casi nadie visita entre semana.',
      'La noche en la reserva es el centro de la experiencia: temperatura de 8 °C, cielo despejado y ningún ruido urbano. Al día siguiente se baja por el filo hasta La Chorrera y se cierra el circuito en el cañón.',
    ],
    distanceKm: 18.6,
    elevationGainM: 940,
    elevationLossM: 940,
    durationMin: 1560,
    durationLabel: '2 días · 1 noche',
    difficulty: 'dificil',
    rating: 4.8,
    reviews: 73,
    season: 'Junio a septiembre',
    access: 'Transporte 4x4 hasta la vereda La Florida; 1 h desde el casco urbano.',
    water: 'Nacimiento en el campamento y quebrada El Jordán.',
    signal: 'Nula desde el campamento.',
    bestTime: 'Fin de semana con luna nueva.',
    terrain: 'Sendero de montaña, raíces y tramos de escalera natural',
    path: trace(
      [
        [-75.589, 4.9055],
        [-75.594, 4.909],
        [-75.601, 4.912],
        [-75.605, 4.906],
        [-75.598, 4.897],
        [-75.585, 4.895],
        [-75.573, 4.897],
        [-75.566, 4.9],
        [-75.5602, 4.9021],
      ],
      41,
    ),
    profile: [
      2012, 2088, 2164, 2242, 2320, 2402, 2486, 2568, 2640, 2704, 2758, 2796, 2818, 2806, 2768, 2712,
      2648, 2582, 2516, 2452, 2392, 2338, 2288, 2244,
    ],
    stops: [
      {
        placeId: 'acampada-la-florida',
        km: 0.6,
        kind: 'acampada',
        note: 'Zona de acampada con agua y fogón. Base para la noche.',
      },
      {
        placeId: 'cascada-el-jordan',
        km: 7.4,
        kind: 'agua',
        note: 'Cascada escondida entre cedros. Ida y vuelta ligera desde el campamento.',
      },
      {
        placeId: 'cascada-la-chorrera',
        km: 18.6,
        kind: 'fin',
        note: 'Descenso final por el filo. Salida en transporte desde el cañón.',
      },
    ],
    tips: [
      'Temperatura nocturna de 6 a 9 °C: bolsa de dormir de 0 °C.',
      'No hay señal ni energía: lleva batería externa y linterna frontal.',
      'Registra la entrada en la caseta de la reserva antes de subir.',
    ],
    seed: 41,
  },
  {
    id: 'r05',
    slug: 'rio-otun-y-valle-verde',
    name: 'Río Otún y Valle Verde',
    kicker: 'Río · Bosque andino',
    category: 'rio',
    summary:
      'Una caminata corta y fresca para nadar, leer el bosque y volver antes del almuerzo.',
    intro: [
      'Es la ruta más amable del índice y también la más subestimada. Se camina por la orilla del Otún, se cruza dos veces el río y se sube suave hasta el mirador de Valle Verde, donde el valle se abre por completo.',
      'Ideal para familias y para días de calor: hay pozos en casi todo el recorrido y el bosque mantiene la temperatura baja. El regreso es por el mismo camino, así que se puede recortar en cualquier punto.',
    ],
    distanceKm: 9.2,
    elevationGainM: 380,
    elevationLossM: 380,
    durationMin: 180,
    difficulty: 'facil',
    rating: 4.6,
    reviews: 132,
    season: 'Todo el año',
    access: 'Bus al balneario del Otún cada 30 min desde el centro.',
    water: 'Río Otún y toma del mirador.',
    signal: 'Buena en todo el recorrido.',
    bestTime: 'Mañana temprano o después de las 16:00.',
    terrain: 'Camino de río, piedra suelta y escalones de tierra',
    path: trace(
      [
        [-75.602, 4.8705],
        [-75.6, 4.862],
        [-75.598, 4.855],
        [-75.595, 4.848],
        [-75.599, 4.853],
        [-75.602, 4.862],
        [-75.602, 4.8705],
      ],
      53,
    ),
    profile: [
      1704, 1728, 1756, 1792, 1834, 1876, 1918, 1958, 1996, 2032, 2064, 2088, 2104, 2092, 2068, 2036,
      1998, 1958, 1916, 1872, 1828, 1784, 1744, 1712,
    ],
    stops: [
      {
        placeId: 'balneario-rio-otun',
        km: 0,
        kind: 'inicio',
        note: 'Pozos y playa de piedra. Entrada señalizada junto al parqueadero.',
      },
      {
        placeId: 'mirador-valle-verde',
        km: 4.6,
        kind: 'mirador',
        note: 'Vista abierta al valle. Último punto antes del regreso.',
      },
      {
        placeId: 'balneario-rio-otun',
        km: 9.2,
        kind: 'fin',
        note: 'Vuelta al punto de partida. Ducha y tienda en el balneario.',
      },
    ],
    tips: [
      'El río sube de nivel después de llover: revisa el caudal antes de cruzar.',
      'Apta para niños con supervisión en los dos cruces.',
      'Lleva bolsa para residuos: no hay canecas en el sendero.',
    ],
    seed: 53,
  },
  {
    id: 'r06',
    slug: 'la-gran-vuelta',
    name: 'La gran vuelta',
    kicker: 'Ciclismo · Ruta reina',
    category: 'ciclismo',
    summary:
      'Un circuito largo que enlaza el café, el río Barbo, el Otún y los termales en una sola jornada.',
    intro: [
      'La ruta reina del índice. Se pedalea hacia el sur por los valles cafeteros, se cruza el Barbo y se sube al filo del Otún antes de bajar a los termales. Son casi 47 km con más de mil metros de desnivel acumulado: no es una salida improvisada.',
      'El recorrido está pensado para hacerse con luz completa y con dos paradas de avituallamiento. El tramo entre el río San Juan y el Otún es el más exigente y también el más solitario; conviene no hacerlo solo.',
    ],
    distanceKm: 46.8,
    elevationGainM: 1120,
    elevationLossM: 1120,
    durationMin: 300,
    difficulty: 'extrema',
    rating: 4.9,
    reviews: 64,
    season: 'Diciembre a marzo',
    access: 'Salida y llegada en el parque principal. Estación de servicio a 400 m.',
    water: 'Finca La Ramada, río Barbo, balneario del Otún y termales.',
    signal: 'Intermitente entre el Barbo y San Juan.',
    bestTime: 'Salida a las 6:30, regreso antes de las 15:00.',
    terrain: 'Asfalto, 12 km de destapado y dos puertos cortos',
    path: trace(
      [
        [-75.621, 4.868],
        [-75.635, 4.858],
        [-75.651, 4.8602],
        [-75.643, 4.85],
        [-75.63, 4.842],
        [-75.615, 4.842],
        [-75.63, 4.828],
        [-75.638, 4.8512],
        [-75.62, 4.862],
        [-75.602, 4.8705],
        [-75.595, 4.848],
        [-75.585, 4.862],
        [-75.5708, 4.8795],
        [-75.5785, 4.874],
        [-75.595, 4.869],
        [-75.621, 4.868],
      ],
      67,
    ),
    profile: [
      1412, 1458, 1518, 1586, 1652, 1712, 1768, 1812, 1798, 1762, 1724, 1688, 1662, 1648, 1692, 1758,
      1832, 1908, 1978, 2042, 2104, 2168, 2218, 2246,
    ],
    stops: [
      {
        placeId: 'ciclorruta-cafe',
        km: 8.4,
        kind: 'inicio',
        note: 'Primer sector: muros de café y carretera angosta.',
      },
      {
        placeId: 'rio-barbo',
        km: 22.1,
        kind: 'agua',
        note: 'Cruce del río y primer avituallamiento. Empieza el destapado.',
      },
      {
        placeId: 'rio-san-juan',
        km: 27.8,
        kind: 'parada',
        note: 'Tramo solitario y exigente. Sin tiendas en 8 km.',
      },
      {
        placeId: 'balneario-rio-otun',
        km: 34.5,
        kind: 'agua',
        note: 'Segundo avituallamiento y sombra junto al río.',
      },
      {
        placeId: 'termales-santa-rosa',
        km: 42,
        kind: 'parada',
        note: 'Último puerto y descenso técnico hacia el cañón.',
      },
      {
        placeId: 'sendero-termales',
        km: 46.8,
        kind: 'fin',
        note: 'Regreso al casco urbano por la vía de Termales.',
      },
    ],
    tips: [
      'Sal con luces y dos caramañolas: hay 12 km sin puntos de agua.',
      'El destapado entre Barbo y San Juan castiga las llantas de ruta.',
      'No es una ruta para hacer solo: avisa tu trazado y hora estimada.',
    ],
    seed: 67,
  },
  {
    id: 'r07',
    slug: 'laguna-del-otun',
    name: 'Laguna del Otún',
    kicker: 'Área protegida · PNN Los Nevados',
    category: 'sendero',
    summary:
      'Dos días de páramo hasta la laguna glacial del Otún, dentro del PNN Los Nevados y solo con guía u operador avalado.',
    intro: [
      'La ruta entra al Parque Nacional Natural Los Nevados por el borde occidental. El paisaje cambia rápido: del bosque altoandino al pajonal, de la piedra suelta al silencio blanco del páramo. La laguna aparece al final de una ladera larga, con el nevado de fondo cuando el cielo está limpio.',
      'No es una salida libre. El parque exige registro previo, cupo y acompañamiento de un guía o de un operador con aval vigente para los senderos autorizados. NATIVE muestra el perímetro y los puntos de entrada, pero la autorización real se tramita con Parques Nacionales Naturales.',
    ],
    distanceKm: 24.8,
    elevationGainM: 1250,
    elevationLossM: 1250,
    durationMin: 1320,
    durationLabel: '2 días · 1 noche',
    difficulty: 'extrema',
    rating: 4.9,
    reviews: 58,
    season: 'Diciembre a marzo',
    access:
      'Solo por el borde occidental, con guía u operador avalado. Registro con al menos 15 días de anticipación.',
    water: 'Laguna del Otún y quebradas del páramo. Trata el agua antes de consumirla.',
    signal: 'Nula desde el borde del parque.',
    bestTime: 'Temporada seca, con salida antes de las 6:00.',
    terrain: 'Páramo, piedra suelta y tramos sin sendero definido',
    protectedAreaId: 'pnn-los-nevados',
    requiresAuthorizedGuide: true,
    permitRequired: true,
    bookingLeadDays: 15,
    maxGroupSize: 12,
    path: trace(
      [
        [-75.552, 4.9],
        [-75.535, 4.888],
        [-75.515, 4.872],
        [-75.498, 4.852],
        [-75.478, 4.838],
        [-75.458, 4.822],
        [-75.44, 4.806],
        [-75.428, 4.796],
        [-75.42, 4.789],
      ],
      79,
    ),
    profile: [
      2920, 3018, 3124, 3240, 3362, 3480, 3596, 3708, 3796, 3862, 3904, 3928, 3936, 3922, 3888,
      3840, 3782, 3718, 3650, 3586, 3524, 3468, 3420, 3384,
    ],
    stops: [
      {
        placeId: 'borde-occidental-nevados',
        km: 0,
        kind: 'inicio',
        note: 'Control de registro y verificación del aval. Sin guía autorizado no se sigue.',
      },
      {
        placeId: 'mirador-laguna-otun',
        km: 11.2,
        kind: 'mirador',
        note: 'Primera vista de la laguna y del glaciar. Zona de viento fuerte.',
      },
      {
        placeId: 'laguna-del-otun',
        km: 24.8,
        kind: 'fin',
        note: 'Ribera de la laguna. Regreso por el mismo sendero con hora de corte.',
      },
    ],
    tips: [
      'Lleva tarjeta profesional y RNT del guía, además del aval del parque.',
      'El registro y el cupo se tramitan con Parques Nacionales, no en la app.',
      'Sobre 3.800 m el clima cambia en minutos: capa seca y cortavientos siempre.',
      'No publiques ubicaciones exactas de fauna o de sitios frágiles.',
    ],
    seed: 79,
    fotos: FOTOS_REALES.filter((f) => f.ruta === 'r07'),
  },
]

export function getRoute(slug: string): TrailRoute | undefined {
  return ROUTES.find((route) => route.slug === slug)
}

export function routeIndex(route: TrailRoute): number {
  return ROUTES.indexOf(route) + 1
}

export function routeElevation(route: TrailRoute) {
  return {
    min: Math.min(...route.profile),
    max: Math.max(...route.profile),
  }
}

/** Niveles de dificultad resumidos para mostrar en las tarjetas. */
export const DIFFICULTY_TONE: Record<Difficulty, string> = {
  facil: 'verde',
  moderada: 'ámbar',
  dificil: 'arcilla',
  extrema: 'tinta',
}
