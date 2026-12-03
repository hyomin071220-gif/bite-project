import { ChevronRight, Folder, Inbox, MapPin } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { strings } from '../constants/strings'
import { useRestaurants } from '../hooks/useRestaurants'
import { fetchMyCollections, type Collection } from '../lib/collections'
import { fetchMyPlaces } from '../lib/myPlaces'

// Places tab on my own profile: my collections, then the places I visited with counts.
export default function MyPlacesTab({ userId }: { userId: string }) {
  const t = strings.profile
  const { restaurants } = useRestaurants()
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [collections, setCollections] = useState<Collection[]>([])
  const [visits, setVisits] = useState<Map<string, number>>(new Map())

  const load = useCallback(async () => {
    setStatus('loading')
    try {
      const [list, places] = await Promise.all([fetchMyCollections(userId), fetchMyPlaces(userId)])
      setCollections(list)
      setVisits(places.visits)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  // Visited places, most visits first.
  const visited = useMemo(() => {
    const byId = new Map(restaurants.map((r) => [r.id, r]))
    return [...visits.entries()]
      .map(([id, count]) => ({ restaurant: byId.get(id), count }))
      .filter((v) => v.restaurant !== undefined)
      .sort((a, b) => b.count - a.count || a.restaurant!.name.localeCompare(b.restaurant!.name))
  }, [visits, restaurants])

  if (status === 'loading') return <p className="py-10 text-center text-muted">{strings.common.loading}</p>

  if (status === 'error') {
    return (
      <div className="py-10 text-center">
        <p className="text-muted">{t.placesLoadError}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 rounded-md border border-line px-4 py-2"
        >
          {strings.common.retry}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between py-2">
          <h2 className="text-sm font-semibold">{strings.collections.title}</h2>
          <Link to="/collections" className="text-sm text-muted">
            {t.manageCollections}
          </Link>
        </div>
        <ul className="divide-y divide-line">
          {collections.map((c) => {
            const Icon = c.is_system ? Inbox : Folder
            return (
              <li key={c.id}>
                <Link to={`/collections/${c.id}`} className="flex items-center gap-3 py-3">
                  <Icon size={22} className="shrink-0 text-muted" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{c.name}</p>
                    <p className="text-sm text-muted">{strings.collections.placeCount(c.placeCount)}</p>
                  </div>
                  <ChevronRight size={18} className="text-muted" aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      </div>

      <div>
        <h2 className="py-2 text-sm font-semibold">{t.visitedTitle(visited.length)}</h2>
        {visited.length === 0 ? (
          <p className="py-3 text-sm text-muted">{t.visitedEmpty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {visited.map(({ restaurant: r, count }) => (
              <li key={r!.id} className="flex items-center gap-3 py-3">
                <MapPin size={18} className="shrink-0 text-muted" aria-hidden />
                <p className="min-w-0 flex-1 truncate font-medium">
                  {r!.name}
                  {r!.branch_name && <span className="font-normal text-muted"> · {r!.branch_name}</span>}
                </p>
                <span className="shrink-0 text-sm text-muted">{strings.map.visitCount(count)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
