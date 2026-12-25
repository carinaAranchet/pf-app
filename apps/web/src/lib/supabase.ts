import { createClient, type Session } from '@supabase/supabase-js'

/** Supabase se usa solo para autenticación. Los datos pasan por la API (ver docs/PLAN_IMPLEMENTACION.md). */
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  },
)

/** Clave por defecto que usa supabase-js para guardar la sesión en localStorage. */
const STORAGE_KEY = `sb-${new URL(import.meta.env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`

/** Sesión guardada, aunque el token esté vencido. Supabase la borra al cerrar sesión. */
export function readStoredSession(): Session | null {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Session | null
    return stored?.user?.id ? stored : null
  } catch {
    return null
  }
}
