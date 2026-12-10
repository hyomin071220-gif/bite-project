import { Archive, Camera, Moon, Sun } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import FollowStats from '../components/FollowStats'
import MemoriesCalendar from '../components/MemoriesCalendar'
import MyPlacesTab from '../components/MyPlacesTab'
import PostGrid from '../components/PostGrid'
import UserAvatar from '../components/UserAvatar'
import { strings } from '../constants/strings'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import { avatarUrl, fetchFollowCounts, type FollowCounts } from '../lib/follows'
import { checkImageFile } from '../lib/imageCompression'
import { fetchPostCount, uploadAvatar } from '../lib/profile'
import { supabase } from '../lib/supabaseClient'

type Tab = 'posts' | 'calendar' | 'places'
const TABS: Tab[] = ['posts', 'calendar', 'places']

const BIO_MAX = 160

export default function ProfilePage() {
  const { profile, setProfile } = useAuth()
  const { theme, setTheme } = useTheme()
  const isDark = theme === 'dark'
  const [editing, setEditing] = useState(false)
  const [bio, setBio] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [counts, setCounts] = useState<FollowCounts | null>(null)
  const [postCount, setPostCount] = useState<number | null>(null)

  // Tab lives in the URL (?tab=places) so "back" returns to the same tab.
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab') as Tab | null
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : 'posts'
  const tabLabel: Record<Tab, string> = {
    posts: strings.profile.tabPosts,
    calendar: strings.profile.tabCalendar,
    places: strings.profile.tabPlaces,
  }

  const [uploading, setUploading] = useState(false)
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const profileId = profile?.id
  useEffect(() => {
    if (!profileId) return
    // Counts show "–" if they fail to load.
    fetchFollowCounts(profileId)
      .then(setCounts)
      .catch(() => setCounts(null))
    fetchPostCount(profileId)
      .then(setPostCount)
      .catch(() => setPostCount(null))
  }, [profileId])

  if (!profile) return null

  async function onPickAvatar(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // picking the same file again still triggers onChange
    if (!file || !profile || uploading) return
    const check = checkImageFile(file)
    if (check !== 'ok') {
      setAvatarError(check === 'tooLarge' ? strings.post.errors.tooLarge : strings.post.errors.unsupportedType)
      return
    }
    setUploading(true)
    setAvatarError(null)
    try {
      setProfile(await uploadAvatar(profile, file))
    } catch {
      setAvatarError(strings.profile.avatarError)
    } finally {
      setUploading(false)
    }
  }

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
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold">@{profile.username}</h1>
        <Link
          to="/archive"
          className="mr-2 flex items-center gap-1 rounded-md border border-line px-3 py-1 text-sm"
        >
          <Archive size={14} aria-hidden />
          {strings.archive.open}
        </Link>
        <button
          type="button"
          onClick={() => void supabase.auth.signOut()}
          className="rounded-md border border-line px-3 py-1 text-sm"
        >
          {strings.auth.logout}
        </button>
      </div>

      <div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
            aria-label={strings.profile.changePhoto}
            className="relative shrink-0 disabled:opacity-60"
          >
            <UserAvatar username={profile.username} url={avatarUrl(profile.avatar_path)} size={80} />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-bg bg-fg text-bg">
              <Camera size={14} aria-hidden />
            </span>
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void onPickAvatar(e)}
            className="hidden"
          />
          <FollowStats username={profile.username} counts={counts} posts={postCount} />
        </div>
        {uploading && <p className="mt-2 text-sm text-muted">{strings.profile.avatarUploading}</p>}
        {avatarError && (
          <p role="alert" className="mt-2 text-sm text-muted">
            {avatarError}
          </p>
        )}
      </div>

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

      {/* Theme: Light / Dark switch (saved in this browser) */}
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-medium">
          {isDark ? (
            <Moon size={16} strokeWidth={2.2} aria-hidden />
          ) : (
            <Sun size={16} strokeWidth={2.2} aria-hidden />
          )}
          {strings.profile.theme}
          <span className="font-normal text-muted">
            ({isDark ? strings.profile.themeDark : strings.profile.themeLight})
          </span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          aria-label={strings.profile.themeDarkToggle}
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
          className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors ${
            isDark ? 'border-fg bg-fg' : 'border-line bg-line'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-5.5 w-5.5 rounded-full bg-bg shadow transition-transform motion-reduce:transition-none ${
              isDark ? 'translate-x-5' : ''
            }`}
            aria-hidden
          />
        </button>
      </div>

      <div>
        <div role="tablist" aria-label={strings.profile.tabsLabel} className="flex border-b border-line">
          {TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setParams(key === 'posts' ? {} : { tab: key }, { replace: true })}
              className={`flex-1 border-b-2 py-2 text-sm ${
                tab === key ? 'border-fg font-semibold' : 'border-transparent text-muted'
              }`}
            >
              {tabLabel[key]}
            </button>
          ))}
        </div>
        <div role="tabpanel" className="mt-0.5">
          {tab === 'posts' && <PostGrid userId={profile.id} emptyText={strings.profile.myPostsEmpty} />}
          {tab === 'calendar' && <MemoriesCalendar userId={profile.id} />}
          {tab === 'places' && <MyPlacesTab userId={profile.id} />}
        </div>
      </div>
    </section>
  )
}
