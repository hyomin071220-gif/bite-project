import { ChevronRight, Folder } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import FollowStats from '../components/FollowStats'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import { fetchFollowCounts, type FollowCounts } from '../lib/follows'
import { supabase } from '../lib/supabaseClient'

const BIO_MAX = 160

export default function ProfilePage() {
  const { profile, setProfile } = useAuth()
  const [editing, setEditing] = useState(false)
  const [bio, setBio] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [counts, setCounts] = useState<FollowCounts | null>(null)

  const profileId = profile?.id
  useEffect(() => {
    if (!profileId) return
    fetchFollowCounts(profileId)
      .then(setCounts)
      .catch(() => setCounts(null)) // counts show "–" if they fail to load
  }, [profileId])

  if (!profile) return null

  function startEdit() {
    setBio(profile?.bio ?? '')
    setError(null)
    setEditing(true)
  }

  async function saveBio() {
    if (!profile || saving) return
    setSaving(true)
    setError(null)
    const value = bio.trim() === '' ? null : bio.trim()
    const { data, error: saveError } = await supabase
      .from('profiles')
      .update({ bio: value })
      .eq('id', profile.id)
      .select('id, username, bio, avatar_path, created_at')
      .single()
    setSaving(false)
    if (saveError || !data) {
      setError(strings.profile.bioSaveError)
      return
    }
    setProfile(data)
    setEditing(false)
  }

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">@{profile.username}</h1>
        <button
          type="button"
          onClick={() => void supabase.auth.signOut()}
          className="rounded-md border border-line px-3 py-1 text-sm"
        >
          {strings.auth.logout}
        </button>
      </div>

      <FollowStats username={profile.username} counts={counts} />

      <Link
        to="/collections"
        className="flex items-center gap-3 rounded-md border border-line px-3 py-2"
      >
        <Folder size={20} className="text-muted" aria-hidden />
        <span className="flex-1 font-medium">{strings.collections.open}</span>
        <ChevronRight size={18} className="text-muted" aria-hidden />
      </Link>

      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">{strings.profile.bio}</h2>
          {!editing && (
            <button type="button" onClick={startEdit} className="text-sm text-muted">
              {strings.common.edit}
            </button>
          )}
        </div>

        {editing ? (
          <div className="mt-2 space-y-2">
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={BIO_MAX}
              rows={3}
              placeholder={strings.profile.bioPlaceholder}
              className="w-full rounded-md border border-line bg-bg px-3 py-2 outline-none focus:border-fg"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted">
                {bio.length}/{BIO_MAX}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-md border border-line px-3 py-1 text-sm"
                >
                  {strings.common.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => void saveBio()}
                  disabled={saving}
                  className="rounded-md bg-fg px-3 py-1 text-sm text-bg disabled:opacity-50"
                >
                  {saving ? strings.common.saving : strings.common.save}
                </button>
              </div>
            </div>
            {error && <p className="text-sm" role="alert">{error}</p>}
          </div>
        ) : (
          <p className={`mt-2 ${profile.bio ? '' : 'text-muted'}`}>
            {profile.bio ?? strings.profile.noBio}
          </p>
        )}
      </div>
    </section>
  )
}
