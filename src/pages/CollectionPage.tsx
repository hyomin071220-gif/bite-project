import { ArrowLeft, MapPin, MoreHorizontal } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import {
  COLLECTION_NAME_MAX,
  deleteCollection,
  fetchCollection,
  fetchCollectionPlaces,
  fetchMyCollections,
  moveSavedPlace,
  NameTakenError,
  removeSavedPlace,
  renameCollection,
  type Collection,
  type SavedPlaceItem,
} from '../lib/collections'

type Status = 'loading' | 'error' | 'notAvailable' | 'ready'

// One collection: its places, Move / Remove per place, Rename / Delete for custom ones.
export default function CollectionPage() {
  const { collectionId = '' } = useParams()
  const navigate = useNavigate()
  const { session } = useAuth()
  const myId = session?.user.id
  const t = strings.collections

  const [status, setStatus] = useState<Status>('loading')
  const [collection, setCollection] = useState<Collection | null>(null)
  const [places, setPlaces] = useState<SavedPlaceItem[]>([])
  const [others, setOthers] = useState<Collection[]>([]) // move targets

  const load = useCallback(async () => {
    if (!myId) return
    setStatus('loading')
    try {
      const c = await fetchCollection(collectionId)
      if (!c) {
        setStatus('notAvailable')
        return
      }
      const [items, mine] = await Promise.all([
        fetchCollectionPlaces(collectionId),
        c.owner_id === myId ? fetchMyCollections(myId) : Promise.resolve([]),
      ])
      setCollection(c)
      setPlaces(items)
      setOthers(mine.filter((x) => x.id !== c.id))
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [collectionId, myId])

  useEffect(() => {
    void load()
  }, [load])

  const isOwner = collection?.owner_id === myId
  const dropPlace = (savedId: string) => setPlaces((list) => list.filter((p) => p.id !== savedId))

  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label={t.back} className="-ml-1 p-1">
          <ArrowLeft size={22} />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold">
          {collection?.name ?? t.title}
        </h1>
      </div>

      {status === 'loading' && <p className="py-10 text-center text-muted">{strings.common.loading}</p>}

      {status === 'notAvailable' && <p className="py-10 text-center text-muted">{t.notAvailable}</p>}

      {status === 'error' && (
        <div className="py-10 text-center">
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

      {status === 'ready' && collection && (
        <>
          {isOwner && !collection.is_system && (
            <CollectionSettings
              collection={collection}
              onRenamed={(name) => setCollection({ ...collection, name })}
              onDeleted={() => navigate('/collections', { replace: true })}
            />
          )}
          {collection.is_system && <p className="mb-2 text-sm text-muted">{t.unsortedNote}</p>}

          {places.length === 0 ? (
            <p className="py-10 text-center text-muted">{t.empty}</p>
          ) : (
            <ul className="divide-y divide-line">
              {places.map((p) => (
                <li key={p.id}>
                  <PlaceItem
                    item={p}
                    canEdit={isOwner}
                    targets={others}
                    onGone={() => dropPlace(p.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

// Rename / Delete for a custom collection.
function CollectionSettings({
  collection,
  onRenamed,
  onDeleted,
}: {
  collection: Collection
  onRenamed: (name: string) => void
  onDeleted: () => void
}) {
  const t = strings.collections
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(collection.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function saveName() {
    const trimmed = name.trim()
    if (busy || trimmed === '') return
    setBusy(true)
    setError(null)
    try {
      await renameCollection(collection.id, trimmed)
      onRenamed(trimmed)
      setRenaming(false)
    } catch (err) {
      setError(err instanceof NameTakenError ? t.nameTaken : t.renameError)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (busy || !window.confirm(t.deleteConfirm(collection.name))) return
    setBusy(true)
    setError(null)
    try {
      await deleteCollection(collection.id)
      onDeleted()
    } catch {
      setError(t.deleteError)
      setBusy(false)
    }
  }

  return (
    <div className="mb-3 space-y-2">
      {renaming ? (
        <div className="space-y-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={COLLECTION_NAME_MAX}
            aria-label={t.namePlaceholder}
            autoFocus
            className="w-full rounded-md border border-line bg-bg px-3 py-2 outline-none focus:border-fg"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setName(collection.name)
                setRenaming(false)
                setError(null)
              }}
              className="rounded-md border border-line px-3 py-1 text-sm"
            >
              {strings.common.cancel}
            </button>
            <button
              type="button"
              onClick={() => void saveName()}
              disabled={busy || name.trim() === ''}
              className="rounded-md bg-fg px-3 py-1 text-sm text-bg disabled:opacity-50"
            >
              {busy ? strings.common.saving : strings.common.save}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setRenaming(true)}
            disabled={busy}
            className="rounded-md border border-line px-3 py-1 text-sm"
          >
            {t.rename}
          </button>
          <button
            type="button"
            onClick={() => void remove()}
            disabled={busy}
            className="rounded-md border border-line px-3 py-1 text-sm"
          >
            {t.delete}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-muted">
          {error}
        </p>
      )}
    </div>
  )
}

// One place row with a "⋯" menu: Move to another collection, or Remove.
function PlaceItem({
  item,
  canEdit,
  targets,
  onGone,
}: {
  item: SavedPlaceItem
  canEdit: boolean
  targets: Collection[]
  onGone: () => void
}) {
  const t = strings.collections
  const r = item.restaurant
  const [menu, setMenu] = useState<'closed' | 'actions' | 'move'>('closed')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>, errorText: string) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await action()
      onGone() // the place left this collection
    } catch {
      setError(errorText)
      setBusy(false)
    }
  }

  return (
    <div className="py-3">
      <div className="flex items-start gap-3">
        <MapPin size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">
            {r.name}
            {r.branch_name && <span className="font-normal text-muted"> · {r.branch_name}</span>}
          </p>
          {r.neighborhood && <p className="truncate text-sm text-muted">{r.neighborhood}</p>}
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setMenu(menu === 'closed' ? 'actions' : 'closed')}
            aria-label={t.placeActions(r.name)}
            aria-expanded={menu !== 'closed'}
            className="p-1 text-muted"
          >
            <MoreHorizontal size={20} />
          </button>
        )}
      </div>

      {menu === 'actions' && (
        <div className="mt-2 flex gap-2 pl-7">
          <button
            type="button"
            onClick={() => setMenu('move')}
            disabled={busy}
            className="rounded-md border border-line px-3 py-1 text-sm"
          >
            {t.moveTo}
          </button>
          <button
            type="button"
            onClick={() => void run(() => removeSavedPlace(item.id), t.removeError)}
            disabled={busy}
            className="rounded-md border border-line px-3 py-1 text-sm"
          >
            {t.remove}
          </button>
        </div>
      )}

      {menu === 'move' && (
        <div className="mt-2 pl-7">
          <p className="mb-1 text-sm text-muted">{t.movePrompt}</p>
          {targets.length === 0 ? (
            <p className="text-sm text-muted">{t.noTargets}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {targets.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void run(() => moveSavedPlace(item.id, c.id), t.moveError)}
                  disabled={busy}
                  className="rounded-full border border-line px-3 py-1 text-sm disabled:opacity-50"
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => setMenu('closed')}
            className="mt-2 text-sm text-muted"
          >
            {strings.common.cancel}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-1 pl-7 text-sm text-muted">
          {error}
        </p>
      )}
    </div>
  )
}
