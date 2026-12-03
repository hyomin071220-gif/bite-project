import { Check, X } from 'lucide-react'
import { strings } from '../constants/strings'
import { MARKER_COLOR_PRESETS, type MarkerColors } from '../lib/markerColors'
import type { PlaceStatus } from '../lib/types'

type Props = {
  colors: MarkerColors
  onChange: (status: PlaceStatus, color: string) => void
  onReset: () => void
  onClose: () => void
}

// Small card with a row of swatches for each marker type.
// A color already used by the other type is disabled, so the two stay different.
export default function MarkerColorPicker({ colors, onChange, onReset, onClose }: Props) {
  const t = strings.map
  const rows: { status: PlaceStatus; label: string }[] = [
    { status: 'want', label: t.statusWant },
    { status: 'visited', label: t.statusVisited },
  ]

  return (
    <div
      role="dialog"
      aria-label={t.colors.title}
      className="absolute right-0 top-full z-[1100] mt-2 w-72 rounded-2xl border border-line bg-bg p-4 shadow-lg"
    >
      <div className="flex items-center justify-between">
        <p className="font-medium">{t.colors.title}</p>
        <button type="button" onClick={onClose} aria-label={t.colors.close} className="p-1">
          <X size={18} aria-hidden />
        </button>
      </div>

      {rows.map(({ status, label }) => {
        const other = colors[status === 'want' ? 'visited' : 'want']
        return (
          <div key={status} className="mt-3">
            <p className="text-sm text-muted">{label}</p>
            <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
              {MARKER_COLOR_PRESETS.map((color, i) => {
                const selected = colors[status] === color
                const taken = color === other
                return (
                  <button
                    key={color}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={t.colors.pick(label, i + 1)}
                    title={taken ? t.colors.usedByOther : undefined}
                    disabled={taken}
                    onClick={() => onChange(status, color)}
                    style={{ backgroundColor: color }}
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-white transition disabled:opacity-20 ${
                      selected ? 'ring-2 ring-fg ring-offset-2' : ''
                    }`}
                  >
                    {selected && <Check size={14} strokeWidth={3} aria-hidden />}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}

      <button type="button" onClick={onReset} className="mt-4 text-sm text-muted underline">
        {t.colors.reset}
      </button>
    </div>
  )
}
