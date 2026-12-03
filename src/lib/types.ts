// Row shapes used in the app (subset of DB columns).
export type Profile = {
  id: string
  username: string
  bio: string | null
  avatar_path: string | null
  created_at: string
}

export type Audience = 'public' | 'followers'

export type Restaurant = {
  id: string
  name: string
  name_local: string | null
  branch_name: string | null
  address: string | null
  neighborhood: string | null
  latitude: number
  longitude: number
  cuisine: string | null
}
