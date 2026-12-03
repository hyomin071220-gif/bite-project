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

// One post as shown in the feed (post + author + place + signed photo URL).
export type FeedPost = {
  id: string
  user_id: string
  caption: string | null
  rating: number | null
  audience: Audience
  created_at: string
  image_path: string
  image_url: string | null // short-lived signed URL; null if signing failed
  author: { username: string; avatar_url: string | null }
  restaurant: { id: string; name: string; branch_name: string | null }
}
