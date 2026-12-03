import { ArrowLeft, Search } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ResultRow } from '../components/RestaurantSearch'
import UserRow from '../components/UserRow'
import { strings } from '../constants/strings'
import { usePeopleSearch } from '../hooks/usePeopleSearch'
import { useRestaurants } from '../hooks/useRestaurants'
import { searchRestaurants } from '../lib/searchRestaurants'

type Tab = 'all' | 'places' | 'people'
const TABS: Tab[] = ['all', 'places', 'people']
const ALL_TAB_LIMIT = { people: 3, places: 5 } // preview size on the All tab

// One search box, three tabs. Query and tab live in the URL (?q=...&tab=...)
// so going back from a profile keeps the search.
export default function SearchPage() {
  const navigate = useNavigate()
  const t = strings.search
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const tabParam = params.get('tab') as Tab | null
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : 'all'

  function update(next: { q?: string; tab?: Tab }) {
    const p = new URLSearchParams(params)
    const q = next.q ?? query
    const nextTab = next.tab ?? tab
    if (q) p.set('q', q)
    else p.delete('q')
    if (nextTab === 'all') p.delete('tab')
    else p.set('tab', nextTab)
    setParams(p, { replace: true })
  }

  // Places: loaded once, filtered in the browser.
  const restaurants = useRestaurants()
  const places = useMemo(
    () => searchRestaurants(restaurants.restaurants, query),
    [restaurants.restaurants, query],
  )
  // People: username search on the server.
  const people = usePeopleSearch(query)

  const hasQuery = query.trim() !== ''
  const tabLabel: Record<Tab, string> = { all: t.tabAll, places: t.tabPlaces, people: t.tabPeople }

  const placesSection = (limit?: number) => (
    <Results
      loading={restaurants.loading}
      error={restaurants.error}
      errorText={t.loadError}
      onRetry={restaurants.retry}
      count={places.length}
      emptyText={t.noResults}
    >
      {places.slice(0, limit).map((r) => (
        <li key={r.id}>
          <ResultRow restaurant={r} />
        </li>
      ))}
    </Results>
  )

  const peopleSection = (limit?: number) => (
    <Results
      loading={people.loading}
      error={people.error}
      errorText={t.peopleLoadError}
      onRetry={people.retry}
      count={people.people.length}
      emptyText={t.noPeople}
    >
      {people.people.slice(0, limit).map((u) => (
        <li key={u.id}>
          <UserRow user={u} />
        </li>
      ))}
    </Results>
  )

  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t.back}
          className="-ml-1 p-1"
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-xl font-semibold">{t.title}</h1>
      </div>

      <label className="flex items-center gap-2 rounded-md border border-line px-3 py-2 focus-within:border-fg">
        <Search size={18} className="text-muted" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => update({ q: e.target.value })}
          placeholder={t.placeholderAll}
          aria-label={t.placeholderAll}
          autoFocus
          className="w-full bg-transparent outline-none"
        />
      </label>

      <div role="tablist" aria-label={t.tabsLabel} className="mt-3 flex border-b border-line">
        {TABS.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => update({ tab: key })}
            className={`flex-1 border-b-2 py-2 text-sm ${
              tab === key ? 'border-fg font-semibold' : 'border-transparent text-muted'
            }`}
          >
            {tabLabel[key]}
          </button>
        ))}
      </div>

      <div className="mt-2" role="tabpanel">
        {!hasQuery && (
          <p className="py-4 text-sm text-muted">
            {tab === 'people' ? t.hintPeople : tab === 'places' ? t.hint : t.hintAll}
          </p>
        )}

        {hasQuery && tab === 'places' && placesSection()}
        {hasQuery && tab === 'people' && peopleSection()}

        {hasQuery && tab === 'all' && (
          <div className="space-y-4">
            <SectionHeader
              title={t.tabPeople}
              showAll={people.people.length > ALL_TAB_LIMIT.people}
              onShowAll={() => update({ tab: 'people' })}
            />
            {peopleSection(ALL_TAB_LIMIT.people)}
            <SectionHeader
              title={t.tabPlaces}
              showAll={places.length > ALL_TAB_LIMIT.places}
              onShowAll={() => update({ tab: 'places' })}
            />
            {placesSection(ALL_TAB_LIMIT.places)}
          </div>
        )}
      </div>
    </section>
  )
}

function SectionHeader({
  title,
  showAll,
  onShowAll,
}: {
  title: string
  showAll: boolean
  onShowAll: () => void
}) {
  return (
    <div className="flex items-center justify-between pt-2">
      <h2 className="text-sm font-semibold">{title}</h2>
      {showAll && (
        <button type="button" onClick={onShowAll} className="text-sm text-muted">
          {strings.search.seeAll}
        </button>
      )}
    </div>
  )
}

// Loading / error / empty / list states for one result list.
function Results({
  loading,
  error,
  errorText,
  onRetry,
  count,
  emptyText,
  children,
}: {
  loading: boolean
  error: boolean
  errorText: string
  onRetry: () => void
  count: number
  emptyText: string
  children: ReactNode
}) {
  if (loading) return <p className="py-3 text-sm text-muted">{strings.common.loading}</p>
  if (error) {
    return (
      <div className="py-3 text-sm">
        <p className="text-muted">{errorText}</p>
        <button type="button" onClick={onRetry} className="mt-2 rounded-md border border-line px-3 py-1">
          {strings.common.retry}
        </button>
      </div>
    )
  }
  if (count === 0) return <p className="py-3 text-sm text-muted">{emptyText}</p>
  return <ul className="divide-y divide-line">{children}</ul>
}
