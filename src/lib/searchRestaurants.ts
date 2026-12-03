import type { Restaurant } from './types'

// Lowercase and drop spaces/punctuation so "Gidae Yeonnam", "기대, 연남"
// and "기대연남" all match the same place.
export function normalize(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s.,'’&\-_/()]+/g, '')
}

const FIELDS = ['name', 'branch_name', 'name_local', 'neighborhood'] as const

// Filters the already-loaded list in the browser.
// Order: name starts with the query, then any field starts with it,
// then any field contains it; ties sorted by name.
export function searchRestaurants(list: Restaurant[], query: string): Restaurant[] {
  const q = normalize(query)
  if (!q) return []

  const scored: { r: Restaurant; score: number }[] = []
  for (const r of list) {
    const values = FIELDS.map((f) => normalize(r[f] ?? ''))
    // Also match "name + branch" typed together, e.g. "konghongdae".
    values.push(normalize(`${r.name}${r.branch_name ?? ''}`))
    let score = 0
    if (values[0].startsWith(q)) score = 3
    else if (values.some((v) => v.startsWith(q))) score = 2
    else if (values.some((v) => v.includes(q))) score = 1
    if (score > 0) scored.push({ r, score })
  }

  return scored
    .sort((a, b) => b.score - a.score || a.r.name.localeCompare(b.r.name))
    .map((s) => s.r)
}
