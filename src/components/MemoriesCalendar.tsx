import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { strings } from '../constants/strings'
import { useSaveSheet } from '../hooks/useSaveSheet'
import { fetchMyPostsBetween } from '../lib/feed'
import type { FeedPost } from '../lib/types'
import BottomSheet from './BottomSheet'
import PostCard from './PostCard'

type Month = { year: number; month: number } // month: 0-11

const monthTitle = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })
const dayTitle = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})

// Local calendar day of a timestamp, e.g. "2026-12-03".
function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function parseMonth(value: string | null, fallback: Month): Month {
  const match = value?.match(/^(\d{4})-(\d{2})$/)
  if (!match) return fallback
  const month = Number(match[2]) - 1
  return month >= 0 && month <= 11 ? { year: Number(match[1]), month } : fallback
}

const toParam = (m: Month) => `${m.year}-${String(m.month + 1).padStart(2, '0')}`
const isAfter = (a: Month, b: Month) => a.year > b.year || (a.year === b.year && a.month > b.month)

// Memories: a month grid (Sun-Sat) with my food photo on each day I posted.
// Tap a day to see that day's posts as full cards.
export default function MemoriesCalendar({ userId }: { userId: string }) {
  const t = strings.memories
  const [now] = useState(() => new Date()) // read once per visit
  const thisMonth: Month = { year: now.getFullYear(), month: now.getMonth() }
  const todayKey = dayKey(now)

  // Month lives in the URL (?month=2026-12) so "back" from a post returns here.
  const [params, setParams] = useSearchParams()
  const parsed = parseMonth(params.get('month'), thisMonth)
  const shown = isAfter(parsed, thisMonth) ? thisMonth : parsed // no future months
  const { year, month } = shown

  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [posts, setPosts] = useState<FeedPost[]>([])
  const [openDay, setOpenDay] = useState<string | null>(null)
  const { savedIds, openSaveSheet, overlay } = useSaveSheet()

  const load = useCallback(async () => {
    setStatus('loading')
    try {
      // Local month boundaries, sent as UTC timestamps.
      const from = new Date(year, month, 1).toISOString()
      const to = new Date(year, month + 1, 1).toISOString()
      setPosts(await fetchMyPostsBetween(userId, from, to))
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [userId, year, month])

  useEffect(() => {
    void load()
  }, [load])

  // Posts per local day, newest first (posts arrive newest first).
  const byDay = useMemo(() => {
    const map = new Map<string, FeedPost[]>()
    for (const p of posts) {
      const key = dayKey(new Date(p.created_at))
      const list = map.get(key) ?? []
      list.push(p)
      map.set(key, list)
    }
    return map
  }, [posts])

  function goTo(offset: number) {
    const d = new Date(year, month + offset, 1)
    const next = new URLSearchParams(params)
    next.set('month', toParam({ year: d.getFullYear(), month: d.getMonth() }))
    setParams(next, { replace: true })
  }

  // Grid cells: blanks before the 1st, then each day of the month.
  const firstWeekday = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (number | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  const isCurrentMonth = year === thisMonth.year && month === thisMonth.month
  const openPosts = openDay ? (byDay.get(openDay) ?? []) : []
  const closeDay = useCallback(() => setOpenDay(null), [])

  return (
    <div className="pt-3">
      {/* < December 2026 > */}
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => goTo(-1)} aria-label={t.prevMonth} className="p-2">
          <ChevronLeft size={22} />
        </button>
        <h2 className="font-semibold" aria-live="polite">
          {monthTitle.format(new Date(year, month, 1))}
        </h2>
        <button
          type="button"
          onClick={() => goTo(1)}
          disabled={isCurrentMonth}
          aria-label={t.nextMonth}
          className="p-2 disabled:opacity-30"
        >
          <ChevronRight size={22} />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs text-muted">
        {t.weekdays.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      {status === 'error' ? (
        <div className="py-10 text-center">
          <p className="text-muted">{t.loadError}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 rounded-md border border-line px-4 py-2"
          >
            {strings.common.retry}
          </button>
        </div>
      ) : (
        <>
          <div className={`grid grid-cols-7 gap-1 ${status === 'loading' ? 'opacity-40' : ''}`}>
            {cells.map((day, i) => {
              if (day === null) return <div key={`blank-${i}`} aria-hidden />
              const key = dayKey(new Date(year, month, day))
              const dayPosts = byDay.get(key)
              const cover = dayPosts?.[0] // newest post of the day
              const isToday = key === todayKey

              if (!cover) {
                return (
                  <div
                    key={key}
                    className={`flex aspect-square items-center justify-center text-sm ${
                      isToday ? 'font-bold text-fg' : 'text-muted'
                    }`}
                  >
                    {day}
                  </div>
                )
              }

              const extra = dayPosts.length - 1
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setOpenDay(key)}
                  aria-label={t.dayLabel(dayTitle.format(new Date(year, month, day)), dayPosts.length)}
                  className="relative aspect-square overflow-hidden rounded-lg bg-line"
                >
                  {cover.image_url && (
                    <img
                      src={cover.image_url}
                      alt=""
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  {/* Light shade so the white day number stays readable on any photo */}
                  <span className="absolute inset-0 bg-black/15" aria-hidden />
                  <span
                    className={`absolute left-1 top-0.5 text-xs text-white drop-shadow ${
                      isToday ? 'font-bold underline' : 'font-semibold'
                    }`}
                    aria-hidden
                  >
                    {day}
                  </span>
                  {extra > 0 && (
                    <span
                      className="absolute right-0.5 top-0.5 rounded-full bg-fg/80 px-1 text-[10px] font-semibold leading-4 text-bg"
                      aria-hidden
                    >
                      +{extra}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {status === 'loading' && <p className="py-3 text-center text-sm text-muted">{strings.common.loading}</p>}
          {status === 'ready' && posts.length === 0 && (
            <p className="py-6 text-center text-sm text-muted">{t.emptyMonth}</p>
          )}
        </>
      )}

      {/* Day sheet: that day's posts as full cards */}
      {openDay && openPosts.length > 0 && (
        <BottomSheet title={dayTitle.format(new Date(`${openDay}T00:00:00`))} onClose={closeDay}>
          {openPosts.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              saved={savedIds.has(p.restaurant.id)}
              onBookmark={() => openSaveSheet(p)}
              onDeleted={(id) => setPosts((list) => list.filter((x) => x.id !== id))}
              onArchivedChange={(id, archived) =>
                setPosts((list) => list.map((x) => (x.id === id ? { ...x, archived } : x)))
              }
            />
          ))}
        </BottomSheet>
      )}
      {overlay}
    </div>
  )
}
