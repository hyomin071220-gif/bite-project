import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed, MapPin } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import { addRestaurantToCache, useRestaurants } from '../hooks/useRestaurants'
import { findNearbyDuplicates, insertPlace, type NewPlace } from '../lib/addPlace'
import type { Restaurant } from '../lib/types'
import BottomSheet from './BottomSheet'

const SEOUL: L.LatLngTuple = [37.5547, 126.9707]
const START_ZOOM = 15
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

type Props = {
  initialName?: string
  onClose: () => void
  onDone: (place: Restaurant) => void // new place, or an existing one the user picked instead
}

// Add a missing place: the pin stays in the middle, the user moves the map under it.
export default function AddPlaceSheet({ initialName = '', onClose, onDone }: Props) {
  const t = strings.addPlace
  const { session } = useAuth()
  const { restaurants } = useRestaurants()

  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const [center, setCenter] = useState<{ lat: number; lng: number }>({
    lat: SEOUL[0],
    lng: SEOUL[1],
  })

  const [name, setName] = useState(initialName)
  const [branch, setBranch] = useState('')
  const [cuisine, setCuisine] = useState('')
  const [duplicates, setDuplicates] = useState<Restaurant[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)

  useEffect(() => {
    if (!container.current) return
    const map = L.map(container.current, { zoomSnap: 0.5 }).setView(SEOUL, START_ZOOM)
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: strings.map.attribution }).addTo(map)
    map.on('moveend', () => {
      const c = map.getCenter().wrap()
      setCenter({ lat: c.lat, lng: c.lng })
      setDuplicates([]) // pin moved: check again on save
    })
    mapRef.current = map
    // The sheet slides in, so fix the map size once it has its final size.
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }))
    observer.observe(container.current)
    return () => {
      observer.disconnect()
      map.remove()
      mapRef.current = null
    }
  }, [])

  function locateMe() {
    if (!navigator.geolocation) {
      setError(t.locateError)
      return
    }
    setLocating(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        mapRef.current?.setView([pos.coords.latitude, pos.coords.longitude], 17)
        setLocating(false)
      },
      () => {
        setError(t.locateError)
        setLocating(false)
      },
      { timeout: 10000 },
    )
  }

  async function save(force: boolean) {
    if (!session) return
    if (name.trim() === '') {
      setError(t.needName)
      return
    }
    const place: NewPlace = {
      name,
      branch_name: branch,
      cuisine,
      latitude: center.lat,
      longitude: center.lng,
    }
    if (!force) {
      const found = findNearbyDuplicates(restaurants, place)
      if (found.length > 0) {
        setDuplicates(found)
        return
      }
    }
    setSaving(true)
    setError(null)
    try {
      const created = await insertPlace(place, session.user.id)
      addRestaurantToCache(created)
      onDone(created)
    } catch {
      setError(t.saveError)
      setSaving(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void save(false)
  }

  const inputClass =
    'mt-1 w-full rounded-md border border-line bg-transparent px-3 py-2 outline-none focus:border-fg'

  return (
    <BottomSheet title={t.title} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-3 py-3">
        <p className="text-sm text-muted">{t.mapHint}</p>
        <div className="relative h-56 overflow-hidden rounded-xl border border-line">
          <div ref={container} className="h-full w-full" aria-label={t.mapLabel} />
          {/* Fixed pin in the center; its tip marks the place. */}
          <MapPin
            size={36}
            strokeWidth={2.25}
            className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-full fill-fg text-bg drop-shadow"
            aria-hidden
          />
          <button
            type="button"
            onClick={locateMe}
            disabled={locating}
            aria-label={t.locateMe}
            className="absolute right-2 top-2 z-[500] rounded-full border border-line bg-bg p-2 shadow disabled:opacity-50"
          >
            <LocateFixed size={18} aria-hidden />
          </button>
        </div>

        <label className="block text-sm font-medium">
          {t.name}
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setDuplicates([])
            }}
            maxLength={100}
            placeholder={t.namePlaceholder}
            className={inputClass}
          />
        </label>
        <div className="flex gap-3">
          <label className="block flex-1 text-sm font-medium">
            {t.branch}
            <input
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              maxLength={100}
              placeholder={t.branchPlaceholder}
              className={inputClass}
            />
          </label>
          <label className="block flex-1 text-sm font-medium">
            {t.cuisine}
            <input
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              maxLength={50}
              placeholder={t.cuisinePlaceholder}
              className={inputClass}
            />
          </label>
        </div>

        {duplicates.length > 0 && (
          <div className="rounded-md border border-fg p-3" role="alert">
            <p className="text-sm font-medium">{t.duplicateTitle}</p>
            <ul className="mt-2 divide-y divide-line">
              {duplicates.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                  <p className="min-w-0 truncate text-sm">
                    {r.name}
                    {r.branch_name && <span className="text-muted"> · {r.branch_name}</span>}
                  </p>
                  <button
                    type="button"
                    onClick={() => onDone(r)}
                    className="shrink-0 rounded-full border border-line px-3 py-1 text-sm"
                  >
                    {t.useExisting}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && (
          <p className="text-sm text-muted" role="alert">
            {error}
          </p>
        )}

        {duplicates.length > 0 ? (
          <button
            type="button"
            onClick={() => void save(true)}
            disabled={saving}
            className="w-full rounded-full border border-fg py-2.5 font-medium disabled:opacity-50"
          >
            {saving ? t.saving : t.addAnyway}
          </button>
        ) : (
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-fg py-2.5 font-medium text-bg disabled:opacity-50"
          >
            {saving ? t.saving : t.save}
          </button>
        )}
      </form>
    </BottomSheet>
  )
}
