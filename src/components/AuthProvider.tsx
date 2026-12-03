import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { AuthContext } from '../hooks/useAuth'
import { toAuthMessage } from '../lib/authErrors'
import { supabase } from '../lib/supabaseClient'
import type { Profile } from '../lib/types'

// Keeps the Supabase session and the signed-in user's profile row.
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [sessionLoading, setSessionLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  const userId = session?.user.id ?? null

  const loadProfile = useCallback(async (id: string) => {
    setProfileLoading(true)
    setProfileError(null)
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, bio, avatar_path, created_at')
      .eq('id', id)
      .single()
    if (error || !data) {
      setProfile(null)
      setProfileError(toAuthMessage(error))
    } else {
      setProfile(data)
    }
    setProfileLoading(false)
  }, [])

  // Session: read once, then follow sign-in / sign-out events.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setSessionLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  // Profile: load whenever the signed-in user changes.
  useEffect(() => {
    if (!userId) return
    let active = true
    // Deferred one tick so state is not set synchronously inside the effect.
    void Promise.resolve().then(() => {
      if (active) void loadProfile(userId)
    })
    return () => {
      active = false
    }
  }, [userId, loadProfile])

  const reloadProfile = useCallback(async () => {
    if (userId) await loadProfile(userId)
  }, [userId, loadProfile])

  return (
    <AuthContext.Provider
      value={{
        session,
        profile: userId ? profile : null,
        loading: sessionLoading || (Boolean(userId) && !profile && !profileError) || profileLoading,
        profileError: userId ? profileError : null,
        reloadProfile,
        setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
