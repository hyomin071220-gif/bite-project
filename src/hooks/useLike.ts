import { useRef, useState } from 'react'
import { likePost, unlikePost } from '../lib/likes'
import { useAuth } from './useAuth'

// Like state of one post, with optimistic toggle and double-tap guard.
export function useLike(postId: string, initialLiked: boolean, initialCount: number) {
  const { session } = useAuth()
  const userId = session?.user.id
  const [liked, setLiked] = useState(initialLiked)
  const [count, setCount] = useState(initialCount)
  const [failed, setFailed] = useState(false)
  const pending = useRef(false)

  async function toggle() {
    if (!userId || pending.current) return
    const was = liked
    pending.current = true
    setFailed(false)
    setLiked(!was) // optimistic
    setCount((n) => n + (was ? -1 : 1))
    try {
      if (was) await unlikePost(userId, postId)
      else await likePost(userId, postId)
    } catch {
      setLiked(was) // roll back
      setCount((n) => n + (was ? 1 : -1))
      setFailed(true)
    } finally {
      pending.current = false
    }
  }

  return { liked, count, failed, toggle }
}
