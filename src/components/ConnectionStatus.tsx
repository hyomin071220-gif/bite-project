import { useEffect, useState } from 'react'
import { strings } from '../constants/strings'
import { checkSupabaseHealth, isSupabaseConfigured } from '../lib/supabaseClient'

type Status = 'checking' | 'ok' | 'notConfigured' | 'unreachable'

// Shows whether the app can reach Supabase (also catches a paused free project).
export default function ConnectionStatus() {
  const [status, setStatus] = useState<Status>(
    isSupabaseConfigured ? 'checking' : 'notConfigured',
  )

  // Initial check on mount (status already starts as 'checking').
  useEffect(() => {
    if (!isSupabaseConfigured) return
    let active = true
    void checkSupabaseHealth().then((ok) => {
      if (active) setStatus(ok ? 'ok' : 'unreachable')
    })
    return () => {
      active = false
    }
  }, [])

  async function retry() {
    setStatus('checking')
    setStatus((await checkSupabaseHealth()) ? 'ok' : 'unreachable')
  }

  return (
    <div className="rounded-lg border border-line p-3 text-sm">
      <p className={status === 'ok' ? 'text-fg' : 'text-muted'}>
        {strings.connection[status]}
      </p>
      {status === 'unreachable' && (
        <button
          type="button"
          onClick={() => void retry()}
          className="mt-2 rounded-md border border-line px-3 py-1"
        >
          {strings.connection.retry}
        </button>
      )}
    </div>
  )
}
