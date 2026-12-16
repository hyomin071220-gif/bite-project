import { strings } from '../constants/strings'

// Stamp badges a post can carry (single choice or none). Keys match the DB check in 009.
export const BADGES = ['must_go', 'first_visit', 'worth_it', 'vibe_check', 'skip'] as const

export type Badge = (typeof BADGES)[number]

// Emoji + text, e.g. "🔥 MUST-GO" (post form chips, screen readers).
export function badgeLabel(badge: Badge): string {
  const { emoji, text } = strings.badges[badge]
  return `${emoji} ${text}`
}

// Emoji only (stamp on the feed photo).
export function badgeEmoji(badge: Badge): string {
  return strings.badges[badge].emoji
}
