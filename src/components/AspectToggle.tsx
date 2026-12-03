import { RectangleHorizontal, RectangleVertical } from 'lucide-react'
import { strings } from '../constants/strings'
import type { PhotoAspect } from '../lib/photoAspect'

type Props = {
  value: PhotoAspect
  onChange: (aspect: PhotoAspect) => void
  disabled?: boolean
}

// Two pills: portrait 3:4 / landscape 4:3.
export default function AspectToggle({ value, onChange, disabled = false }: Props) {
  const t = strings.post.aspect
  const options = [
    { value: 'portrait' as const, label: t.portrait, Icon: RectangleVertical },
    { value: 'landscape' as const, label: t.landscape, Icon: RectangleHorizontal },
  ]

  return (
    <div className="flex justify-center gap-2" role="group" aria-label={t.label}>
      {options.map(({ value: v, label, Icon }) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          disabled={disabled}
          aria-pressed={value === v}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition disabled:opacity-40 ${
            value === v ? 'border-fg bg-fg text-bg' : 'border-line text-muted'
          }`}
        >
          <Icon size={16} aria-hidden />
          {label}
        </button>
      ))}
    </div>
  )
}
