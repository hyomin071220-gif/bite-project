import { Star } from 'lucide-react'
import { useState } from 'react'
import { strings } from '../constants/strings'
import { MAX_CAPTION_LENGTH } from '../lib/createPost'
import { updatePost } from '../lib/editPost'

type Details = { caption: string | null; rating: number | null }

type Props = {
  postId: string
  initial: Details
  onSaved: (details: Details) => void
  onCancel: () => void
}

// Edit caption and rating in place (photo, place and audience stay the same).
export default function PostEditForm({ postId, initial, onSaved, onCancel }: Props) {
  const t = strings.editPost
  const [caption, setCaption] = useState(initial.caption ?? '')
  const [rating, setRating] = useState<number | null>(initial.rating)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)

  async function save() {
    if (saving) return
    setSaving(true)
    setError(false)
    try {
      onSaved(await updatePost(postId, caption, rating))
    } catch {
      setError(true)
      setSaving(false)
    }
  }

  return (
    <div className="mt-2 space-y-3">
      <div className="flex gap-1" role="group" aria-label={strings.post.rating}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(rating === n ? null : n)} // tap the same star to clear
            aria-label={strings.post.ratingStar(n)}
            aria-pressed={rating !== null && n <= rating}
            disabled={saving}
          >
            <Star
              size={24}
              className={rating !== null && n <= rating ? 'fill-fg text-fg' : 'text-line'}
              aria-hidden
            />
          </button>
        ))}
      </div>
      <input
        type="text"
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        maxLength={MAX_CAPTION_LENGTH}
        placeholder={strings.post.captionPlaceholder}
        aria-label={strings.post.caption}
        disabled={saving}
        autoFocus
        className="w-full rounded-full border border-line bg-bg px-4 py-2 outline-none focus:border-fg"
      />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="rounded-md border border-line px-3 py-1 text-sm"
        >
          {strings.common.cancel}
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="rounded-md bg-fg px-3 py-1 text-sm text-bg disabled:opacity-50"
        >
          {saving ? strings.common.saving : strings.common.save}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-muted">
          {t.saveError}
        </p>
      )}
    </div>
  )
}
