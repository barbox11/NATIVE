import { ref } from 'vue'
import type { LatLng } from '@/utils/geo'

export type GeoStatus = 'idle' | 'loading' | 'granted' | 'denied' | 'unsupported'

export interface GeoWatchError {
  message: string
  denied: boolean
  code: number
}

export interface GeoWatchHandlers {
  onPosition: (coords: LatLng) => void
  onError?: (error: GeoWatchError) => void
}

const POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10000,
  maximumAge: 60000,
}

/* En vivo se piden posiciones frescas (maximumAge corto) para que el punto
   no retroceda a un fix cacheado de hace un minuto. */
const WATCH_POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10000,
  maximumAge: 5000,
}

/**
 * Solicita la ubicación del usuario solo cuando hace falta (al tocar "Cerca de mí"),
 * tal como pide el flujo 2 y el flujo 10 de la app.
 */
export function useGeolocation() {
  const coords = ref<LatLng | null>(null)
  const status = ref<GeoStatus>('idle')
  const error = ref<string | null>(null)
  const watching = ref(false)

  let watchId: number | null = null

  function reportUnsupported(): string {
    status.value = 'unsupported'
    error.value = 'Tu navegador no permite usar la ubicación.'
    return error.value
  }

  function hasGeolocation(): boolean {
    return typeof navigator !== 'undefined' && Boolean(navigator.geolocation)
  }

  function toLatLng(position: GeolocationPosition): LatLng {
    return {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
    }
  }

  /* Manejo de errores común a getCurrentPosition y watchPosition.
     Devuelve true si el fallo es permiso denegado (código 1). */
  function applyGeoError(geoError: GeolocationPositionError): boolean {
    const denied = geoError.code === 1
    status.value = denied ? 'denied' : 'idle'
    error.value = denied
      ? 'Ubicación denegada. Actívala en los ajustes del navegador o del sitio (el candado de la barra de direcciones) y vuelve a tocar «Cerca de mí».'
      : geoError.code === 2
        ? 'Sin señal de ubicación. Sal a un espacio abierto e inténtalo de nuevo.'
        : geoError.code === 3
          ? 'La ubicación tardó demasiado. Inténtalo de nuevo en un espacio abierto.'
          : 'No pudimos obtener tu ubicación. Intenta de nuevo.'
    return denied
  }

  function request(): Promise<LatLng | null> {
    if (!hasGeolocation()) {
      reportUnsupported()
      return Promise.resolve(null)
    }

    status.value = 'loading'
    error.value = null

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const next = toLatLng(position)
          coords.value = next
          status.value = 'granted'
          resolve(next)
        },
        (geoError) => {
          applyGeoError(geoError)
          resolve(null)
        },
        POSITION_OPTIONS,
      )
    })
  }

  function stopWatch() {
    if (watchId !== null && hasGeolocation()) {
      navigator.geolocation.clearWatch(watchId)
    }
    watchId = null
    watching.value = false
  }

  /**
   * Arranca el seguimiento en vivo con watchPosition y devuelve un stop()
   * idempotente para esa sesión. El llamador debe llamar el stop en
   * onBeforeUnmount para no dejar fugas al navegar en la SPA.
   * Si ya había un seguimiento, se detiene antes de arrancar el nuevo.
   */
  function startWatch(handlers: GeoWatchHandlers): () => void {
    stopWatch()

    if (!hasGeolocation()) {
      const message = reportUnsupported()
      handlers.onError?.({ message, denied: false, code: 0 })
      return () => {}
    }

    status.value = 'loading'
    error.value = null
    watching.value = true

    let stoppedEarly = false
    const id = navigator.geolocation.watchPosition(
      (position) => {
        const next = toLatLng(position)
        coords.value = next
        status.value = 'granted'
        error.value = null
        watching.value = true
        handlers.onPosition(next)
      },
      (geoError) => {
        const denied = applyGeoError(geoError)
        const message = error.value ?? 'No pudimos obtener tu ubicación.'
        if (denied) {
          /* Permiso revocado: no tiene sentido seguir vigilando. */
          stoppedEarly = true
          stopWatch()
        }
        handlers.onError?.({ message, denied, code: geoError.code })
      },
      WATCH_POSITION_OPTIONS,
    )

    watchId = id
    if (stoppedEarly) {
      /* El error de permiso llegó durante watchPosition (antes de guardar
         el id): limpia el vigilante recién creado. */
      navigator.geolocation.clearWatch(id)
      if (watchId === id) watchId = null
      watching.value = false
      return () => {}
    }

    return () => {
      if (watchId === id) stopWatch()
    }
  }

  return { coords, status, error, request, watching, startWatch, stopWatch }
}
