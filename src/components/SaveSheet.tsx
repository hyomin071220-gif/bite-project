import { Check, Inbox, Folder, Plus, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { strings } from '../constants/strings'
import {
  COLLECTION_NAME_MAX,
  createCollection,
  fetchMyCollections,
  NameTakenError,
  type Collection,
} from '../lib/collections'
import {
  addPlaceToCollection,
  fetchPlaceCollectionIds,
  removePlaceFromCollection,
  unsavePlace,
} from '../lib/savedPlaces'

type Props = {
  userId: string
  restaurant: { id: string; name: string }
  sourcePostId: string
  wasSaved: boolean // false: save to "Unsorted" right away when the sheet opens
  onSavedChange: (saved: boolean) => void // keeps the bookmark icon in sync
  onToast: (message: string) => void
  onClose: () => void
}

type Status = 'loading' | 'error' | 'ready'

// Bottom sheet: my collections as checkboxes. Tap = add / remove right away.
export default function SaveSheet({
  userId,
  restaurant,
  sourcePostId,
  wasSaved,
  onSavedChange,
  onToast,
  onClose,
}: Props) {
  const t = strings.saveSheet
  const [status, setStatus] = useState<Status>('loading')
  const [collections, setCollections] = useState<Collection[]>([])
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  // The first-tap save runs only once, even if load() runs twice (dev StrictMode).
  const autoSave = useRef<Promise<void> | null>(null)
  const busy = useRef(new Set<string>()) // blocks double taps immediately

  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)

  const setIn = (set: Set<string>, id: string, on: boolean) => {
    const next = new Set(set)
    if (on) next.add(id)
    else next.delete(id)
    return next
  }

  const load = useCallback(async () => {
    setStatus('loading')
    setError(null)
    try {
      const [list, ids] = await Promise.all([
        fetchMyCollections(userId),
        fetchPlaceCollectionIds(userId, restaurant.id),
      ])
      // First tap on an unsaved place: save it to "Unsorted" (one-tap save).
      const unsorted = list.find((c) => c.is_system)
      if (!wasSaved && unsorted && (ids.size === 0 || autoSave.current)) {
        autoSave.current ??= addPlaceToCollection(userId, restaurant.id, unsorted.id, sourcePostId).then(
          () => onToast(t.savedTo(unsorted.name)),
        )
        await autoSave.current
        ids.add(unsorted.id)
      }
      setCollections(list)
      setChecked(ids)
      onSavedChange(ids.size > 0)
      setStatus('ready')
    } catch {
      autoSave.current = null
      onSavedChange(wasSaved) // undo the optimistic filled icon
      setStatus('error')
    }
  }, [userId, restaurant.id, sourcePostId, wasSaved, onSavedChange, onToast, t])

  useEffect(() => {
    void load()
  }, [load])

  // Close with Escape; stop the page behind from scrolling.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  async function toggle(c: Collection) {
    if (busy.current.has(c.id)) return
    const on = !checked.has(c.id)
    busy.current.add(c.id)
    setBusyIds((s) => setIn(s, c.id, true))
    setError(null)
    const next = setIn(checked, c.id, on)
    setChecked(next) // optimistic
    try {
      if (on) await addPlaceToCollection(userId, restaurant.id, c.id, sourcePostId)
      else await removePlaceFromCollection(userId, restaurant.id, c.id)
      onSavedChange(next.size > 0)
      onToast(on ? t.savedTo(c.name) : t.removedFrom(c.name))
    } catch {
      setChecked((s) => setIn(s, c.id, !on)) // roll back
      setError(t.updateError)
    } finally {
      busy.current.delete(c.id)
      setBusyIds((s) => setIn(s, c.id, false))
    }
  }

  async function createAndSave(e: FormEvent) {
    e.preventDefault()
    const name = newName.trim()
    if (creating || name === '') return
    setCreating(true)
    setError(null)
    let created: Collection | null = null
    try {
      created = await createCollection(userId, name)
      await addPlaceToCollection(userId, restaurant.id, created.id, sourcePostId)
      const done = created
      setCollections((list) => [...list, { ...done, placeCount: 1 }])
      setChecked((s) => setIn(s, done.id, true))
      onSavedChange(true)
      onToast(t.savedTo(done.name))
      setNewName('')
      setAdding(false)
    } catch (err) {
      if (created) {
        // Collection exists but the place was not added: show it unchecked.
        const made = created
        setCollections((list) => [...list, made])
        setAdding(false)
        setNewName('')
        setError(t.updateError)
      } else {
        setError(err instanceof NameTakenError ? strings.collections.nameTaken : t.createError)
      }
    } finally {
      setCreating(false)
    }
  }

  async function unsaveAll() {
    if (busy.current.size > 0) return
    busy.current.add('*')
    setError(null)
    try {
      await unsavePlace(userId, restaurant.id)
      onSavedChange(false)
      onToast(t.removed)
      onClose()
    } catch {
      setError(t.updateError)
    } finally {
      busy.current.delete('*')
    }
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="save-sheet-title">
      {/* Backdrop: tap to close */}
      <button
        type="button"
        aria-label={t.close}
        onClick={onClose}
        className="absolute inset-0 h-full w-full animate-fade-in bg-black/40 motion-reduce:animate-none"
      />

      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[75dvh] max-w-xl animate-sheet-up flex-col rounded-t-2xl bg-bg pb-[env(safe-area-inset-bottom)] shadow-lg motion-reduce:animate-none">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line" aria-hidden />

        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 id="save-sheet-title" className="font-semibold">
              {t.title}
            </h2>
            <p className="truncate text-sm text-muted">{restaurant.name}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t.close} className="p-1">
            <X size={22} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4">
          {status === 'loading' && <p className="py-8 text-center text-muted">{strings.common.loading}</p>}

          {status === 'error' && (
            <div className="py-8 text-center">
              <p className="text-muted">{t.loadError}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-3 rounded-md border border-line px-4 py-2"
              >
                {strings.common.retry}
              </button>
            </div>
          )}

          {status === 'ready' && (
            <>
              {/* New collection: create and save in one step */}
              {adding ? (
                <form onSubmit={(e) => void createAndSave(e)} className="space-y-2 py-3">
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    maxLength={COLLECTION_NAME_MAX}
                    placeholder={strings.collections.namePlaceholder}
                    aria-label={strings.collections.namePlaceholder}
                    autoFocus
                    className="w-full rounded-md border border-line bg-bg px-3 py-2 outline-none focus:border-fg"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAdding(false)
                        setNewName('')
                      }}
                      className="rounded-md border border-line px-3 py-1 text-sm"
                    >
                      {strings.common.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={creating || newName.trim() === ''}
                      className="rounded-md bg-fg px-3 py-1 text-sm text-bg disabled:opacity-50"
                    >
                      {creating ? strings.collections.creating : t.createAndSave}
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="flex w-full items-center gap-3 py-3 text-left font-medium"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-md border border-line">
                    <Plus size={18} aria-hidden />
                  </span>
                  {t.newCollection}
                </button>
              )}

              <ul className="divide-y divide-line border-t border-line">
                {collections.map((c) => {
                  const on = checked.has(c.id)
                  const Icon = c.is_system ? Inbox : Folder
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() => void toggle(c)}
                        disabled={busyIds.has(c.id)}
                        className="flex w-full items-center gap-3 py-3 text-left disabled:opacity-60"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-md border border-line text-muted">
                          <Icon size={18} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1 truncate">{c.name}</span>
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                            on ? 'border-fg bg-fg text-bg' : 'border-line'
                          }`}
                          aria-hidden
                        >
                          {on && <Check size={14} strokeWidth={3} />}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}

          {error && (
            <p role="alert" className="py-2 text-sm text-muted">
              {error}
            </p>
          )}
        </div>

        {status === 'ready' && checked.size > 0 && (
          <div className="border-t border-line px-4 py-3">
            <button
              type="button"
              onClick={() => void unsaveAll()}
              className="w-full rounded-md border border-line py-2 text-sm font-medium"
            >
              {t.unsave}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
