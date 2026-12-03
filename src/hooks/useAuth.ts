import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { Profile } from '../lib/types'

export type AuthState = {
  session: Session | null
  profile: Profile | null
  loading: boolean
  profileError: string | null // user-facing message, or null
  reloadProfile: () => Promise<void>
  setProfile: (profile: Profile) => void
}

export const AuthContext = createContext<AuthState | null>(null)

// Current session + profile. Must be used inside <AuthProvider>.
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
