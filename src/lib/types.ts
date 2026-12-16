import type { Badge } from './badges'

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
  order_tip: string | null // order tip / recommended menu; null = none
  badge: Badge | null // stamp shown on the photo; null = none
  rating: number | null
  audience: Audience
  created_at: string
  image_path: string
  image_url: string | null // short-lived signed URL; null if signing failed
  archived: boolean // only the author ever gets archived posts (RLS)
  author: { username: string; avatar_url: string | null }
  restaurant: { id: string; name: string; branch_name: string | null }
  like_count: number
  comment_count: number
  liked_by_me: boolean
}

// One comment under a post.
export type PostComment = {
  id: string
  post_id: string
  user_id: string
  content: string
  created_at: string
  updated_at: string
  author: { username: string; avatar_url: string | null }
}

// Map status of a place for the current user.
export type PlaceStatus = 'want' | 'visited'

// A place on my map: saved and/or visited.
export type MapPlace = {
  restaurant: Restaurant
  status: PlaceStatus
  visitCount: number
  collections: string[] // names of my collections that hold this place
}

// A post shown in the place panel (thumbnail only).
export type PlacePost = {
  id: string
  username: string
  image_url: string | null
}
