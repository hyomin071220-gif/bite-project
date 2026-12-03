import { Palette } from 'lucide-react'
import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import MarkerColorPicker from '../components/MarkerColorPicker'
import PlaceMap from '../components/PlaceMap'
import PlacePanel from '../components/PlacePanel'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import { useMarkerColors } from '../hooks/useMarkerColors'
import { useMyPlaces } from '../hooks/useMyPlaces'
import type { PlaceStatus } from '../lib/types'

type Filter = 'all' | PlaceStatus

export default function MapPage() {
  const { session } = useAuth()
  const t = strings.map
  const {
    places,
    loading,
    error,
    reload,
    busyId,
    actionError,
    clearActionError,
    markVisited,
    undoVisit,
  } = useMyPlaces(session?.user.id)
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const { colors, setColor, reset: resetColors } = useMarkerColors()
  const [colorsOpen, setColorsOpen] = useState(false)
  // Markers, legend dots and the panel read these CSS variables (see index.css).
  const colorVars = {
    '--color-want': colors.want,
    '--color-visited': colors.visited,
  } as CSSProperties

  const shown = useMemo(
    () => (filter === 'all' ? places : places.filter((p) => p.status === filter)),
    [places, filter],
  )
  // Panel closes by itself if the place leaves the map (e.g. undo on an unsaved place).
  const selected = shown.find((p) => p.restaurant.id === selectedId) ?? null

  function select(id: string | null) {
    setSelectedId(id)
    clearActionError()
  }

  const filters: { value: Filter; label: string; dot?: string }[] = [
    { value: 'all', label: t.filterAll },
    { value: 'want', label: t.filterWant, dot: 'bg-want' },
    { value: 'visited', label: t.filterVisited, dot: 'bg-visited' },
  ]

  return (
    <section style={colorVars}>
      <h1 className="text-xl font-semibold">{strings.pages.mapTitle}</h1>

      {/* Status filter (dots double as the marker legend) */}
      <div className="relative mt-3 flex items-center gap-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t.filterLabel}>
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${
                filter === f.value ? 'border-fg bg-fg text-bg' : 'border-line text-muted'
              }`}
            >
              {f.dot && <span className={`h-2.5 w-2.5 rounded-full ${f.dot}`} aria-hidden />}
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setColorsOpen((open) => !open)}
          aria-label={t.colors.open}
          aria-expanded={colorsOpen}
          className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line"
        >
          <Palette size={18} aria-hidden />
        </button>
        {colorsOpen && (
          <MarkerColorPicker
            colors={colors}
            onChange={setColor}
            onReset={resetColors}
            onClose={() => setColorsOpen(false)}
          />
        )}
      </div>

      {/* Map fills the rest of the screen above the bottom nav */}
      <div className="relative mt-3 h-[calc(100svh-12rem)] min-h-80 overflow-hidden rounded-2xl border border-line">
        <PlaceMap places={shown} selectedId={selected?.restaurant.id ?? null} onSelect={select} />

        {loading && (
          <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-bg/70 text-muted">
            {strings.common.loading}
          </div>
        )}

        {!loading && error && (
          <div className="absolute inset-0 z-[1000] flex flex-col items-center justify-center gap-3 bg-bg/90 px-8 text-center">
            <p className="text-muted">{t.loadError}</p>
            <button
              type="button"
              onClick={reload}
              className="rounded-md border border-line px-4 py-2"
            >
              {strings.common.retry}
            </button>
          </div>
        )}

        {!loading && !error && places.length === 0 && (
          <div className="absolute inset-x-4 top-4 z-[1000] rounded-2xl border border-line bg-bg p-4 text-center shadow-lg">
            <p className="font-medium">{t.emptyTitle}</p>
            <p className="mt-1 text-sm text-muted">{t.emptyBody}</p>
            <Link
              to="/"
              className="mt-3 inline-block rounded-full bg-fg px-4 py-2 text-sm font-medium text-bg"
            >
              {t.goToFeed}
            </Link>
          </div>
        )}

        {!loading && !error && places.length > 0 && shown.length === 0 && (
          <div className="absolute inset-x-4 top-4 z-[1000] rounded-2xl border border-line bg-bg p-3 text-center text-sm text-muted shadow-lg">
            {t.filterEmpty}
          </div>
        )}

        {selected && (
          <PlacePanel
            key={selected.restaurant.id}
            place={selected}
            busy={busyId === selected.restaurant.id}
            actionError={actionError}
            onMarkVisited={() => void markVisited(selected.restaurant.id)}
            onUndoVisit={() => void undoVisit(selected.restaurant.id)}
            onClose={() => select(null)}
          />
        )}
      </div>
    </section>
  )
}
