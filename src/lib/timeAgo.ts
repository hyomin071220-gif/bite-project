import { strings } from '../constants/strings'

// "just now", "5m", "3h", "2d", then a short date.
export function timeAgo(iso: string, now: Date = new Date()): string {
  const t = strings.time
  const seconds = Math.max(0, (now.getTime() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return t.justNow
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return t.minutes(minutes)
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t.hours(hours)
  const days = Math.floor(hours / 24)
  if (days < 7) return t.days(days)
  return new Date(iso).toLocaleDateString('en', { month: 'short', day: 'numeric' })
}
