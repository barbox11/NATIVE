import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Cliente único de Supabase.
 *
 * La URL y la clave pública viajan en `VITE_*`: **no son secretos** (van en el
 * bundle para el navegador) y la seguridad real está en las políticas RLS de
 * la base de datos. La service role key nunca se pone aquí.
 *
 * Si las variables no existen (entorno sin configurar), la app sigue
 * funcionando 100 % en modo local como hasta ahora: `supabaseDisponible`
 * permite decidir fuente local o remota sin romper nada.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const clavePublica = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseDisponible = Boolean(url && clavePublica)

let cliente: SupabaseClient | null = null

export function obtenerCliente(): SupabaseClient | null {
  if (!supabaseDisponible || !url || !clavePublica) return null
  if (!cliente) {
    cliente = createClient(url, clavePublica, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'native.sesion',
      },
    })
  }
  return cliente
}
