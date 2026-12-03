import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PostGrid from '../components/PostGrid'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'

// My archived posts (only I can see them). Tap one to open it and unarchive.
export default function ArchivePage() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const t = strings.archive
  if (!profile) return null

  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={strings.comments.back}
          className="-ml-1 p-1"
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-xl font-semibold">{t.title}</h1>
      </div>
      <p className="mb-3 text-sm text-muted">{t.note}</p>
      <PostGrid userId={profile.id} emptyText={t.empty} archived />
    </section>
  )
}
