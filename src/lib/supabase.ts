import { createClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || import.meta.env.SUPABASE_URL) as string | undefined
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.SUPABASE_ANON_KEY) as string | undefined

export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

if (!supabaseConfigured) {
  // eslint-disable-next-line no-console
  console.warn('[AutoCare] Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env')
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      // Persiste la sesión en localStorage y la renueva automáticamente.
      persistSession: true,
      autoRefreshToken: true,
      // Necesario para completar el callback de Google OAuth (?code=...).
      detectSessionInUrl: true,
      // PKCE: el intercambio de código usa un verificador local; los tokens
      // nunca viajan en la URL.
      flowType: 'pkce',
    },
  },
)
