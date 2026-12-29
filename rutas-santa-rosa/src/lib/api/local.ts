import type {
  CargadorEntradasLocal,
  FuenteEntradas,
  FuenteEscrituras,
  ResultadoEscritura,
} from './types'

/**
 * Fuente local: envuelve el cargador que presta el store.
 *
 * El store importa `@/lib/api`, así que aquí NO se puede importar el store
 * (sería un ciclo). En su lugar, `social.ts` pasa `() => state.value.posts`:
 * esta fuente devuelve exactamente el feed que hoy pinta la app
 * (localStorage hidratado + semillas), sin tocar nada.
 */
export function crearFuenteEntradasLocal(leer: CargadorEntradasLocal): FuenteEntradas {
  return {
    async listar() {
      try {
        return { entradas: leer(), autores: [], origen: 'local' }
      } catch {
        /* Si el propio estado no se puede leer, el feed queda vacío:
           nunca se lanza desde la fuente local. */
        return { entradas: [], autores: [], origen: 'local' }
      }
    },
  }
}

/**
 * Escrituras locales (paso 3c): no hay nada que hacer.
 *
 * El store ya aplicó el cambio a su estado (localStorage + persist) antes
 * de llamar aquí; sin backend no existe una segunda copia que escribir.
 * Se devuelve siempre `{ ok: false }` para que nadie reconcilie ids contra
 * un backend que no respondió.
 */
export function crearFuenteEscriturasLocal(): FuenteEscrituras {
  const sinRemoto = async (): Promise<ResultadoEscritura> => ({ ok: false })
  return {
    entradas: { crear: sinRemoto, marcarUtil: sinRemoto },
    comentarios: { crear: sinRemoto },
    seguimientos: { seguir: sinRemoto },
  }
}
