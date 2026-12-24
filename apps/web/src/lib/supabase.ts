import { createClient } from '@supabase/supabase-js'

/** Supabase se usa solo para autenticación. Los datos pasan por la API (ver docs/PLAN_IMPLEMENTACION.md). */
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  },
)
