import { ArrowLeft, ChevronRight, Folder, Inbox, Plus } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import {
  COLLECTION_NAME_MAX,
  createCollection,
  fetchMyCollections,
  NameTakenError,
  type Collection,
} from '../lib/collections'

type Status = 'loading' | 'error' | 'ready'

// My collections with place counts, plus "New collection".
export default function CollectionsPage() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const myId = session?.user.id
  const t = strings.collections

  const [status, setStatus] = useState<Status>('loading')
  const [collections, setCollections] = useState<Collection[]>([])

  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const creatingRef = useRef(false) // blocks double submit

  const load = useCallback(async () => {
    if (!myId) return
    setStatus('loading')
    try {
      setCollections(await fetchMyCollections(myId))
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [myId])

  useEffect(() => {
    void load()
  }, [load])

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!myId || creatingRef.current || name.trim() === '') return
    creatingRef.current = true
    setCreating(true)
    setCreateError(null)
    try {
      const created = await createCollection(myId, name)
      setCollections((list) => [...list, created])
      setName('')
      setAdding(false)
    } catch (err) {
      setCreateError(err instanceof NameTakenError ? t.nameTaken : t.createError)
    } finally {
      creatingRef.current = false
      setCreating(false)
    }
  }

  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label={t.back} className="-ml-1 p-1">
          <ArrowLeft size={22} />
        </button>
        <h1 className="flex-1 text-xl font-semibold">{t.title}</h1>
        {status === 'ready' && !adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex items-center gap-1 rounded-md border border-line px-3 py-1 text-sm"
          >
            <Plus size={16} aria-hidden />
            {t.new}
          </button>
        )}
      </div>

      {adding && (
        <form onSubmit={(e) => void create(e)} className="mb-4 space-y-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={COLLECTION_NAME_MAX}
            placeholder={t.namePlaceholder}
            aria-label={t.namePlaceholder}
            autoFocus
            className="w-full rounded-md border border-line bg-bg px-3 py-2 outline-none focus:border-fg"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setAdding(false)
                setName('')
                setCreateError(null)
              }}
              className="rounded-md border border-line px-3 py-1 text-sm"
            >
              {strings.common.cancel}
            </button>
            <button
              type="submit"
              disabled={creating || name.trim() === ''}
              className="rounded-md bg-fg px-3 py-1 text-sm text-bg disabled:opacity-50"
            >
              {creating ? t.creating : t.create}
            </button>
          </div>
          {createError && (
            <p role="alert" className="text-sm text-muted">
              {createError}
            </p>
          )}
        </form>
      )}

      {status === 'loading' && <p className="py-10 text-center text-muted">{strings.common.loading}</p>}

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

      {status === 'ready' && (
        <>
          <ul className="divide-y divide-line">
            {collections.map((c) => {
              const Icon = c.is_system ? Inbox : Folder
              return (
                <li key={c.id}>
                  <Link to={`/collections/${c.id}`} className="flex items-center gap-3 py-3">
                    <Icon size={22} className="shrink-0 text-muted" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{c.name}</p>
                      <p className="text-sm text-muted">{t.placeCount(c.placeCount)}</p>
                    </div>
                    <ChevronRight size={18} className="text-muted" aria-hidden />
                  </Link>
                </li>
              )
            })}
          </ul>
          {collections.length <= 1 && <p className="mt-4 text-sm text-muted">{t.hint}</p>}
        </>
      )}
    </section>
  )
}
