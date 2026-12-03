import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import { strings } from '../constants/strings'
import type { MapPlace } from '../lib/types'

const SEOUL: L.LatLngTuple = [37.5547, 126.9707]
const DEFAULT_ZOOM = 12
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' // standard OSM tiles over HTTPS
const CHECK_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M20 6 9 17l-5-5"/></svg>'

type Props = {
  places: MapPlace[]
  selectedId: string | null
  onSelect: (restaurantId: string | null) => void
}

function markerIcon(place: MapPlace, selected: boolean): L.DivIcon {
  const classes = `bite-marker bite-marker--${place.status}${selected ? ' is-selected' : ''}`
  return L.divIcon({
    className: 'bite-marker-icon',
    html: `<span class="${classes}">${place.status === 'visited' ? CHECK_SVG : ''}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

// Leaflet map (plain Leaflet, no wrapper library): full-color OSM tiles + colored markers.
// Want to visit = orange dot, Visited = blue dot with a check.
export default function PlaceMap({ places, selectedId, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)
  const fitted = useRef(false) // zoom to my places only once
  const onSelectRef = useRef(onSelect)

  const markersRef = useRef(new Map<string, { marker: L.Marker; place: MapPlace }>())
  const selectedRef = useRef(selectedId)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  // Create the map once.
  useEffect(() => {
    if (!container.current) return
    const map = L.map(container.current, {
      // Smoother mouse-wheel / trackpad zoom (smaller steps, less jumpy).
      zoomSnap: 0.5,
      wheelPxPerZoomLevel: 120,
      wheelDebounceTime: 20,
    }).setView(SEOUL, DEFAULT_ZOOM)
    L.tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: strings.map.attribution,
      keepBuffer: 4, // keep more tiles around the view, so panning shows fewer blank squares
    }).addTo(map)
    layerRef.current = L.layerGroup().addTo(map)
    map.on('click', () => onSelectRef.current(null)) // tap empty map closes the panel
    mapRef.current = map

    // Recalculate the map size only when the container really changes size,
    // at most once per frame (avoids repeated work while the page settles).
    let frame = 0
    let lastSize = ''
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      const size = `${Math.round(width)}x${Math.round(height)}`
      if (size === lastSize) return
      lastSize = size
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => map.invalidateSize({ pan: false }))
    })
    observer.observe(container.current)
    const markers = markersRef.current

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      map.remove()
      markers.clear()
      mapRef.current = null
      layerRef.current = null
      fitted.current = false
    }
  }, [])

  // Rebuild markers only when the list of places changes.
  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    if (!map || !layer) return
    layer.clearLayers()
    markersRef.current.clear()

    for (const place of places) {
      const { restaurant } = place
      const selected = restaurant.id === selectedRef.current
      const status = place.status === 'visited' ? strings.map.statusVisited : strings.map.statusWant
      const marker = L.marker([restaurant.latitude, restaurant.longitude], {
        icon: markerIcon(place, selected),
        title: strings.map.markerTitle(restaurant.name, status),
        alt: strings.map.markerTitle(restaurant.name, status),
        zIndexOffset: selected ? 1000 : 0,
      })
      marker.on('click', () => onSelectRef.current(restaurant.id))
      marker.addTo(layer)
      markersRef.current.set(restaurant.id, { marker, place })
    }

    if (!fitted.current && places.length > 0) {
      fitted.current = true
      const bounds = L.latLngBounds(
        places.map((p) => [p.restaurant.latitude, p.restaurant.longitude] as L.LatLngTuple),
      )
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 })
    }
  }, [places])

  // Selection change: update only the old and the new marker.
  useEffect(() => {
    const previous = selectedRef.current
    selectedRef.current = selectedId
    for (const id of [previous, selectedId]) {
      const entry = id ? markersRef.current.get(id) : undefined
      if (!entry) continue
      const selected = id === selectedId
      entry.marker.setIcon(markerIcon(entry.place, selected))
      entry.marker.setZIndexOffset(selected ? 1000 : 0)
    }
  }, [selectedId])

  return (
    <div
      ref={container}
      role="region"
      aria-label={strings.map.label}
      className="bite-map z-0 h-full w-full"
    />
  )
}
