import { ref } from 'vue'
import type { LatLng } from '@/utils/geo'

export type GeoStatus = 'idle' | 'loading' | 'granted' | 'denied' | 'unsupported'

/**
 * Solicita la ubicación del usuario solo cuando hace falta (al tocar "Cerca de mí"),
 * tal como pide el flujo 2 y el flujo 10 de la app.
 */
export function useGeolocation() {
  const coords = ref<LatLng | null>(null)
  const status = ref<GeoStatus>('idle')
  const error = ref<string | null>(null)

  function request(): Promise<LatLng | null> {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      status.value = 'unsupported'
      error.value = 'Tu navegador no permite usar la ubicación.'
      return Promise.resolve(null)
    }

    status.value = 'loading'
    error.value = null

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const next: LatLng = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          }
          coords.value = next
          status.value = 'granted'
          resolve(next)
        },
        (geoError) => {
          const denied = geoError.code === 1
          status.value = denied ? 'denied' : 'idle'
          error.value = denied
            ? 'Sin permiso de ubicación. Mostrando todo el municipio.'
            : 'No pudimos obtener tu ubicación. Intenta de nuevo.'
          resolve(null)
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
      )
    })
  }

  return { coords, status, error, request }
}
