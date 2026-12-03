import { MapPin, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { strings } from '../constants/strings'
import { useRestaurants } from '../hooks/useRestaurants'
import { searchRestaurants } from '../lib/searchRestaurants'
import type { Restaurant } from '../lib/types'

type Props = {
  // Called when a result is tapped. Without it, results are not clickable.
  onSelect?: (restaurant: Restaurant) => void
  autoFocus?: boolean
  compact?: boolean // no hint text, short scrollable result list (Post page)
}

// Search box + live results. Reused by the Search page and the Post page.
export default function RestaurantSearch({ onSelect, autoFocus, compact = false }: Props) {
  const { restaurants, loading, error, retry } = useRestaurants()
  const [query, setQuery] = useState('')
  const t = strings.search

  const results = useMemo(() => searchRestaurants(restaurants, query), [restaurants, query])
  const hasQuery = query.trim() !== ''

  return (
    <div>
      <label
        className={`flex items-center gap-2 border border-line px-3 py-2 focus-within:border-fg ${
          compact ? 'rounded-full px-4' : 'rounded-md'
        }`}
      >
        <Search size={18} className="text-muted" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.placeholder}
          aria-label={t.placeholder}
          autoFocus={autoFocus}
          className="w-full bg-transparent outline-none"
        />
      </label>

      <div className={compact ? 'max-h-60 overflow-y-auto' : 'mt-3'}>
        {loading && <p className="py-4 text-sm text-muted">{strings.common.loading}</p>}

        {!loading && error && (
          <div className="py-4 text-sm">
            <p className="text-muted">{t.loadError}</p>
            <button
              type="button"
              onClick={retry}
              className="mt-2 rounded-md border border-line px-3 py-1"
            >
              {strings.common.retry}
            </button>
          </div>
        )}

        {!loading && !error && !hasQuery && !compact && (
          <p className="py-4 text-sm text-muted">{t.hint}</p>
        )}

        {!loading && !error && hasQuery && results.length === 0 && (
          <p className="py-4 text-sm text-muted">{t.noResults}</p>
        )}

        {!loading && !error && results.length > 0 && (
          <ul className="divide-y divide-line">
            {results.map((r) => (
              <li key={r.id}>
                <ResultRow restaurant={r} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export function ResultRow({
  restaurant: r,
  onSelect,
}: {
  restaurant: Restaurant
  onSelect?: (restaurant: Restaurant) => void
}) {
  const details = [r.name_local, r.neighborhood, r.cuisine].filter(Boolean).join(' · ')
  const content = (
    <div className="flex items-start gap-3 py-3 text-left">
      <MapPin size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0">
        <p className="truncate font-medium">
          {r.name}
          {r.branch_name && <span className="font-normal text-muted"> · {r.branch_name}</span>}
        </p>
        {details && <p className="truncate text-sm text-muted">{details}</p>}
      </div>
    </div>
  )
  if (!onSelect) return content
  return (
    <button type="button" onClick={() => onSelect(r)} className="w-full">
      {content}
    </button>
  )
}
