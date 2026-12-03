// Row shapes used in the app (subset of DB columns).
export type Profile = {
  id: string
  username: string
  bio: string | null
  avatar_path: string | null
  created_at: string
}
