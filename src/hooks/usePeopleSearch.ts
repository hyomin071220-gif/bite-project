import { useCallback, useEffect, useRef, useState } from 'react'
import type { FollowUser } from '../lib/follows'
import { normalizeUsernameQuery, searchPeople } from '../lib/searchPeople'

const DEBOUNCE_MS = 300 // wait until the user stops typing

// Result of the last finished search, and which query it was for.
type Done = { q: string; people: FollowUser[]; error: boolean }

// Username search with debounce. Only the newest request's result is kept.
export function usePeopleSearch(query: string) {
  const [done, setDone] = useState<Done>({ q: '', people: [], error: false })
  const [attempt, setAttempt] = useState(0) // bump to retry
  const latest = useRef(0)

  const q = normalizeUsernameQuery(query)

  useEffect(() => {
    if (!q) return
    const id = ++latest.current
    const timer = setTimeout(() => {
      searchPeople(q)
        .then((people) => {
          if (id === latest.current) setDone({ q, people, error: false })
        })
        .catch(() => {
          if (id === latest.current) setDone({ q, people: [], error: true })
        })
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [q, attempt])

  const retry = useCallback(() => {
    setDone((d) => ({ ...d, q: '' })) // show loading again
    setAttempt((n) => n + 1)
  }, [])

  const current = q !== '' && done.q === q
  return {
    people: current ? done.people : [],
    loading: q !== '' && !current, // typing / waiting / request in flight
    error: current && done.error,
    hasQuery: q !== '',
    retry,
  }
}
