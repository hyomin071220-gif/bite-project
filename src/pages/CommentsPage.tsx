import { ArrowLeft } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import UserAvatar from '../components/UserAvatar'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import {
  addComment,
  COMMENT_MAX,
  deleteComment,
  editComment,
  fetchComments,
  fetchPostHeader,
  type PostHeader,
} from '../lib/comments'
import { timeAgo } from '../lib/timeAgo'
import type { PostComment } from '../lib/types'

type Status = 'loading' | 'error' | 'notAvailable' | 'ready'

// Caption on top, comments oldest first, add box at the bottom.
// I can edit and delete only my own comments (also enforced by RLS).
export default function CommentsPage() {
  const { postId = '' } = useParams()
  const navigate = useNavigate()
  const { session } = useAuth()
  const myId = session?.user.id
  const t = strings.comments

  const [status, setStatus] = useState<Status>('loading')
  const [post, setPost] = useState<PostHeader | null>(null)
  const [comments, setComments] = useState<PostComment[]>([])

  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [addError, setAddError] = useState(false)
  const sendingRef = useRef(false) // blocks double submit

  const load = useCallback(async () => {
    setStatus('loading')
    try {
      const header = await fetchPostHeader(postId)
      if (!header) {
        setStatus('notAvailable')
        return
      }
      setPost(header)
      setComments(await fetchComments(postId))
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [postId])

  useEffect(() => {
    void load()
  }, [load])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!myId || sendingRef.current || draft.trim() === '') return
    sendingRef.current = true
    setSending(true)
    setAddError(false)
    try {
      const created = await addComment(myId, postId, draft)
      setComments((list) => [...list, created])
      setDraft('')
    } catch {
      setAddError(true) // keep the draft so the user can retry
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  const replace = (c: PostComment) => setComments((list) => list.map((x) => (x.id === c.id ? c : x)))
  const remove = (id: string) => setComments((list) => list.filter((x) => x.id !== id))

  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label={t.back} className="-ml-1 p-1">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-xl font-semibold">{t.title}</h1>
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

      {status === 'ready' && post && (
        <>
          {post.caption && (
            <div className="flex gap-3 border-b border-line pb-4">
              <UserAvatar username={post.author.username} url={post.author.avatar_url} size={32} />
              <p className="min-w-0 whitespace-pre-line break-words">
                <Link to={`/u/${post.author.username}`} className="mr-1.5 font-semibold">
                  {post.author.username}
                </Link>
                {post.caption}
              </p>
            </div>
          )}

          {comments.length === 0 ? (
            <p className="py-8 text-center text-muted">{t.empty}</p>
          ) : (
            <ul className="divide-y divide-line">
              {comments.map((c) => (
                <li key={c.id}>
                  <CommentItem
                    comment={c}
                    mine={c.user_id === myId}
                    onEdited={replace}
                    onDeleted={remove}
                  />
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={(e) => void submit(e)}
            className="sticky bottom-20 mt-4 border-t border-line bg-bg pt-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={COMMENT_MAX}
                rows={1}
                placeholder={t.placeholder}
                aria-label={t.placeholder}
                className="max-h-32 min-h-10 flex-1 resize-y rounded-md border border-line bg-bg px-3 py-2 outline-none focus:border-fg"
              />
              <button
                type="submit"
                disabled={sending || draft.trim() === ''}
                className="rounded-md bg-fg px-4 py-2 text-sm font-medium text-bg disabled:opacity-40"
              >
                {sending ? t.sending : t.send}
              </button>
            </div>
            {draft.length > COMMENT_MAX - 50 && (
              <p className="mt-1 text-xs text-muted">{t.counter(draft.length, COMMENT_MAX)}</p>
            )}
            {addError && (
              <p role="alert" className="mt-1 text-sm text-muted">
                {t.addError}
              </p>
            )}
          </form>
        </>
      )}
    </section>
  )
}

function CommentItem({
  comment: c,
  mine,
  onEdited,
  onDeleted,
}: {
  comment: PostComment
  mine: boolean
  onEdited: (c: PostComment) => void
  onDeleted: (id: string) => void
}) {
  const t = strings.comments
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(c.content)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    if (busy || text.trim() === '') return
    setBusy(true)
    setError(null)
    try {
      onEdited(await editComment(c.id, text))
      setEditing(false)
    } catch {
      setError(t.editError)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (busy || !window.confirm(t.deleteConfirm)) return
    setBusy(true)
    setError(null)
    try {
      await deleteComment(c.id)
      onDeleted(c.id)
    } catch {
      setError(t.deleteError)
      setBusy(false)
    }
  }

  const edited = c.updated_at !== c.created_at

  return (
    <div className="flex gap-3 py-3">
      <UserAvatar username={c.author.username} url={c.author.avatar_url} size={32} />
      <div className="min-w-0 flex-1">
        {editing ? (
          <div className="space-y-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={COMMENT_MAX}
              rows={2}
              autoFocus
              className="w-full rounded-md border border-line bg-bg px-3 py-2 outline-none focus:border-fg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setText(c.content)
                  setEditing(false)
                  setError(null)
                }}
                className="rounded-md border border-line px-3 py-1 text-sm"
              >
                {strings.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => void save()}
                disabled={busy || text.trim() === ''}
                className="rounded-md bg-fg px-3 py-1 text-sm text-bg disabled:opacity-50"
              >
                {busy ? strings.common.saving : strings.common.save}
              </button>
            </div>
          </div>
        ) : (
          <p className="whitespace-pre-line break-words">
            <Link to={`/u/${c.author.username}`} className="mr-1.5 font-semibold">
              {c.author.username}
            </Link>
            {c.content}
          </p>
        )}

        <div className="mt-1 flex gap-3 text-xs text-muted">
          <span>{timeAgo(c.created_at)}</span>
          {edited && <span>{t.edited}</span>}
          {mine && !editing && (
            <>
              <button type="button" onClick={() => setEditing(true)} disabled={busy}>
                {t.edit}
              </button>
              <button type="button" onClick={() => void remove()} disabled={busy}>
                {t.delete}
              </button>
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-1 text-sm text-muted">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
