import type { PlaceStatus } from './types'

// Colors a user can pick for map markers (all readable with a white border on the map).
export const MARKER_COLOR_PRESETS = [
  '#f97316', // orange
  '#ef4444', // red
  '#ec4899', // pink
  '#8b5cf6', // purple
  '#2563eb', // blue
  '#0d9488', // teal
  '#16a34a', // green
  '#171717', // black
] as const

export type MarkerColors = Record<PlaceStatus, string>

export const DEFAULT_MARKER_COLORS: MarkerColors = { want: '#f97316', visited: '#2563eb' }

// Saved in this browser only (no account setting in the database).
const STORAGE_KEY = 'bite.markerColors'

const isPreset = (value: unknown): value is string =>
  typeof value === 'string' && (MARKER_COLOR_PRESETS as readonly string[]).includes(value)

export function loadMarkerColors(): MarkerColors {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (parsed && typeof parsed === 'object') {
      const { want, visited } = parsed as Record<string, unknown>
      if (isPreset(want) && isPreset(visited) && want !== visited) return { want, visited }
    }
  } catch {
    // Broken or blocked storage: fall back to defaults.
  }
  return DEFAULT_MARKER_COLORS
}

export function saveMarkerColors(colors: MarkerColors): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(colors))
  } catch {
    // Storage blocked (e.g. private mode): the choice lasts until the page closes.
  }
}
