import { createClient } from '@supabase/supabase-js'

// Only the public anon/publishable key belongs in the browser.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

// Placeholder values keep the app from crashing when env vars are missing;
// the UI shows a "not configured" message instead (see ConnectionStatus).
export const supabase = createClient(
  supabaseUrl ?? 'http://localhost:54321',
  supabaseAnonKey ?? 'missing-anon-key',
)

// Returns true if the Supabase Auth server answers. Used to detect a paused project.
export async function checkSupabaseHealth(): Promise<boolean> {
  if (!isSupabaseConfigured) return false
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: supabaseAnonKey as string },
    })
    return res.ok
  } catch {
    return false
  }
}
