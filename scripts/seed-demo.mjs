// Demo data seeder (CLAUDE.md "Demo data"): 3 demo accounts with mutual follows and ~15 posts.
//
// Uses ONLY the public anon key and signs in as each demo account, so every write goes
// through the same RLS policies as the app. Safe to run again: posts whose photo was
// already uploaded are skipped, and duplicate follows / likes are ignored.
//
// Setup:
// 1. Create the 3 demo accounts in the app (sign up with username), then put in .env.demo.local:
//      DEMO_A_EMAIL=...  DEMO_A_PASSWORD=...
//      DEMO_B_EMAIL=...  DEMO_B_PASSWORD=...
//      DEMO_C_EMAIL=...  DEMO_C_PASSWORD=...
// 2. Put your own (or free-licensed) photos in demo-photos/ and describe the posts in
//    demo-photos/posts.json (copy scripts/demo-posts.example.json).
// 3. npm run seed:demo
//
// Spread-out dates (optional): give an entry "date": "YYYY-MM-DD HH:MM" (Seoul time).
// The app never lets a client set created_at, so the script writes those dates to
// supabase/seed/demo_dates.sql. Run that file once in the Supabase SQL editor.
//
// Photos are rotated upright, center-cropped to 3:4 (portrait) or 4:3 (landscape), resized to
// JPEG with macOS `sips` (built in, no extra package) and stripped of all metadata (EXIF, GPS
// location), like the in-app compression.

import { createClient } from '@supabase/supabase-js'
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, basename, extname } from 'node:path'
import { tmpdir } from 'node:os'

const URL = process.env.VITE_SUPABASE_URL
const KEY = process.env.VITE_SUPABASE_ANON_KEY
const BUCKET = 'post-photos'
const PHOTO_DIR = 'demo-photos'
const MANIFEST = join(PHOTO_DIR, 'posts.json')
const MAX_EDGE = 1440
const MAX_BYTES = 5 * 1024 * 1024
const ACCOUNTS = ['A', 'B', 'C']

const missing = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']
  .concat(ACCOUNTS.flatMap((u) => [`DEMO_${u}_EMAIL`, `DEMO_${u}_PASSWORD`]))
  .filter((k) => !process.env[k])
if (missing.length) {
  console.error(`Missing env vars: ${missing.join(', ')}\nSee the top of scripts/seed-demo.mjs.`)
  process.exit(2)
}
if (!existsSync(MANIFEST)) {
  console.error(`${MANIFEST} not found. Copy scripts/demo-posts.example.json there and edit it.`)
  process.exit(2)
}

const posts = JSON.parse(readFileSync(MANIFEST, 'utf8'))
const DUPLICATE = '23505' // unique_violation

async function signIn(label) {
  const client = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await client.auth.signInWithPassword({
    email: process.env[`DEMO_${label}_EMAIL`],
    password: process.env[`DEMO_${label}_PASSWORD`],
  })
  if (error) throw new Error(`Sign-in failed for demo account ${label}: ${error.message}`)
  return { client, id: data.user.id }
}

// Drop every APP1..APP15 segment (EXIF incl. GPS location, XMP, ...) from a JPEG, like the
// in-app canvas compression does. sips already wrote the pixels upright, so the EXIF
// orientation tag must go too, or browsers would rotate the photo a second time.
function stripMetadata(jpeg) {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error('Not a JPEG')
  const parts = [jpeg.subarray(0, 2)]
  let i = 2
  while (i < jpeg.length) {
    if (jpeg[i] !== 0xff) throw new Error('Unexpected JPEG structure')
    const marker = jpeg[i + 1]
    if (marker === 0xda) {
      parts.push(jpeg.subarray(i)) // start of scan: image data until the end
      break
    }
    const len = jpeg.readUInt16BE(i + 2)
    if (marker < 0xe1 || marker > 0xef) parts.push(jpeg.subarray(i, i + 2 + len))
    i += 2 + len
  }
  return Buffer.concat(parts)
}

// EXIF orientation (1-8) of a JPEG, or 1 if there is none. iPhone photos store the pixels
// sideways plus this tag, and sips cannot read it, so parse the EXIF block directly.
function exifOrientation(jpeg) {
  let i = 2
  while (i + 4 < jpeg.length && jpeg[i] === 0xff && jpeg[i + 1] !== 0xda) {
    const len = jpeg.readUInt16BE(i + 2)
    if (jpeg[i + 1] === 0xe1 && jpeg.toString('latin1', i + 4, i + 10) === 'Exif\0\0') {
      const t = i + 10 // TIFF header
      const le = jpeg.toString('latin1', t, t + 2) === 'II'
      const u16 = (o) => (le ? jpeg.readUInt16LE(o) : jpeg.readUInt16BE(o))
      const u32 = (o) => (le ? jpeg.readUInt32LE(o) : jpeg.readUInt32BE(o))
      const ifd = t + u32(t + 4)
      for (let n = 0; n < u16(ifd); n++) {
        const e = ifd + 2 + n * 12
        if (u16(e) === 0x0112) return u16(e + 8)
      }
      return 1
    }
    i += 2 + len
  }
  return 1
}

function sips(args) {
  return execFileSync('sips', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
}

// Rotate upright, center-crop to 3:4 or 4:3, resize, and drop all metadata.
// Separate sips passes, because in one pass sips resizes before it crops.
function preparePhoto(file, tmpDir) {
  const out = join(tmpDir, `${basename(file, extname(file))}.jpg`)
  sips(['-s', 'format', 'jpeg', '-s', 'formatOptions', '100', file, '--out', out])

  const degrees = { 3: 180, 6: 90, 8: 270 }[exifOrientation(readFileSync(out))]
  if (degrees) sips(['-r', String(degrees), out])

  const info = sips(['-g', 'pixelWidth', '-g', 'pixelHeight', out])
  const w = Number(/pixelWidth: (\d+)/.exec(info)?.[1])
  const h = Number(/pixelHeight: (\d+)/.exec(info)?.[1])
  if (!w || !h) throw new Error(`Cannot read image size of ${file}`)
  const ratio = w > h ? 4 / 3 : 3 / 4
  let cw = w
  let ch = h
  if (w / h > ratio) cw = Math.round(h * ratio)
  else ch = Math.round(w / ratio)
  sips(['--cropToHeightWidth', String(ch), String(cw), out])
  sips(['-Z', String(MAX_EDGE), '-s', 'formatOptions', '80', out])

  const bytes = stripMetadata(readFileSync(out))
  if (bytes.length > MAX_BYTES) throw new Error(`${file} is still larger than 5 MB after resizing`)
  return bytes
}

async function main() {
  const users = {}
  for (const label of ACCOUNTS) users[label] = await signIn(label)
  console.log('Signed in as A, B, C')

  // Mutual follows (A<->B, A<->C, B<->C).
  for (const f of ACCOUNTS) {
    for (const t of ACCOUNTS) {
      if (f === t) continue
      const { error } = await users[f].client
        .from('follows')
        .insert({ follower_id: users[f].id, following_id: users[t].id })
      if (error && error.code !== DUPLICATE) throw new Error(`Follow ${f}->${t}: ${error.message}`)
    }
  }
  console.log('Mutual follows OK')

  const { data: restaurants, error: rError } = await users.A.client
    .from('restaurants')
    .select('id, name, branch_name')
  if (rError) throw new Error(`Load restaurants: ${rError.message}`)

  const tmpDir = mkdtempSync(join(tmpdir(), 'bite-demo-'))
  let created = 0
  let skipped = 0
  try {
    // Oldest first, so the last entry in posts.json is the newest post in the feed.
    for (const [i, p] of posts.entries()) {
      const tag = `#${i + 1} ${p.photo}`
      const author = users[p.account]
      if (!author) throw new Error(`${tag}: account must be A, B or C`)

      const place = restaurants.find(
        (r) => r.name === p.restaurant && (!p.branch || r.branch_name === p.branch),
      )
      if (!place) throw new Error(`${tag}: restaurant "${p.restaurant}" not found`)

      // Deterministic path = re-running skips posts that already exist.
      const path = `${author.id}/demo-${basename(p.photo, extname(p.photo))}.jpg`
      const { data: existing } = await author.client.from('posts').select('id').eq('image_path', path)
      let postId = existing?.[0]?.id

      if (postId) {
        skipped++
      } else {
        const file = join(PHOTO_DIR, p.photo)
        if (!existsSync(file)) throw new Error(`${tag}: photo not found in ${PHOTO_DIR}/`)
        const bytes = preparePhoto(file, tmpDir)

        // A file left over from an earlier failed run: replace it.
        await author.client.storage.from(BUCKET).remove([path])
        const { error: upError } = await author.client.storage
          .from(BUCKET)
          .upload(path, bytes, { contentType: 'image/jpeg', upsert: false, cacheControl: '600' })
        if (upError) throw new Error(`${tag}: upload failed: ${upError.message}`)

        const { data, error } = await author.client
          .from('posts')
          .insert({
            user_id: author.id,
            restaurant_id: place.id,
            image_path: path,
            caption: p.caption?.trim() || null,
            order_tip: p.order_tip?.trim() || null,
            badge: p.badge ?? null,
            rating: p.rating ?? null,
            audience: p.audience ?? 'public',
          })
          .select('id')
          .single()
        if (error || !data) {
          await author.client.storage.from(BUCKET).remove([path])
          throw new Error(`${tag}: post insert failed: ${error?.message}`)
        }
        postId = data.id
        created++

        // Comments only on new posts, so re-running does not repeat them.
        for (const c of p.comments ?? []) {
          const by = users[c.by]
          const { error: cError } = await by.client
            .from('comments')
            .insert({ post_id: postId, user_id: by.id, content: c.text })
          if (cError) throw new Error(`${tag}: comment by ${c.by}: ${cError.message}`)
        }
      }

      for (const l of p.likes ?? []) {
        const by = users[l]
        const { error } = await by.client.from('likes').insert({ post_id: postId, user_id: by.id })
        if (error && error.code !== DUPLICATE) throw new Error(`${tag}: like by ${l}: ${error.message}`)
      }
      console.log(`${existing?.[0] ? 'skip' : 'post'}  ${tag} -> ${p.restaurant} (${p.account})`)
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
  console.log(`\nDone: ${created} new posts, ${skipped} already existed.`)
  writeDatesSql()
}

const DATES_SQL = 'supabase/seed/demo_dates.sql'

// SQL that moves each demo post (and its comments, likes and first visit) to its "date".
// Matches posts by their deterministic photo path, so only demo posts are touched.
function writeDatesSql() {
  const dated = posts.filter((p) => p.date)
  if (dated.length === 0) return
  const rows = dated.map((p) => {
    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(p.date)) throw new Error(`Bad date "${p.date}" for ${p.photo}`)
    const file = `demo-${basename(p.photo, extname(p.photo))}.jpg`.replaceAll("'", "''")
    return `  ('${file}', timestamptz '${p.date}:00+09')`
  })
  const sql = `-- demo_dates.sql (generated by scripts/seed-demo.mjs, do not edit by hand)
-- Spreads the demo posts over past dates so the feed and Memories calendar look like
-- steady use. Touches ONLY posts whose photo path is .../demo-<photo>.jpg, plus their
-- comments, likes and the first visit the publish trigger recorded.
-- Run once in the Supabase SQL editor, after npm run seed:demo. Safe to run again.
--
-- The set_updated_at triggers keep created_at fixed on every update (by design), so they
-- are switched off only inside this transaction and switched back on before commit.

begin;

alter table public.posts disable trigger posts_set_updated_at;
alter table public.comments disable trigger comments_set_updated_at;

create temp table demo_dates (photo text primary key, at timestamptz not null) on commit drop;
insert into demo_dates (photo, at) values
${rows.join(',\n')};

-- Posts: created_at = updated_at, so they do not look edited.
update public.posts p
set created_at = d.at, updated_at = d.at
from demo_dates d
where p.image_path like '%/' || d.photo;

-- Comments: a few hours after their post, a few minutes apart.
update public.comments c
set created_at = x.at, updated_at = x.at
from (
  select c2.id,
         p.created_at + interval '3 hours'
           + (row_number() over (partition by c2.post_id order by c2.created_at, c2.id)) * interval '7 minutes' as at
  from public.comments c2
  join public.posts p on p.id = c2.post_id
  join demo_dates d on p.image_path like '%/' || d.photo
) x
where c.id = x.id;

-- Likes: within the first hour after their post.
update public.likes l
set created_at = p.created_at + interval '40 minutes'
from public.posts p
join demo_dates d on p.image_path like '%/' || d.photo
where l.post_id = p.id;

-- First visit recorded on publish: move it to the post time (earliest event per user + place).
update public.visit_events v
set created_at = x.at
from (
  select distinct on (v2.user_id, v2.restaurant_id) v2.id, p.at
  from public.visit_events v2
  join (
    select p.user_id, p.restaurant_id, min(p.created_at) as at
    from public.posts p
    join demo_dates d on p.image_path like '%/' || d.photo
    group by p.user_id, p.restaurant_id
  ) p on p.user_id = v2.user_id and p.restaurant_id = v2.restaurant_id
  order by v2.user_id, v2.restaurant_id, v2.created_at, v2.id
) x
where v.id = x.id;

alter table public.posts enable trigger posts_set_updated_at;
alter table public.comments enable trigger comments_set_updated_at;

commit;

-- Check: demo posts per day
select (p.created_at at time zone 'Asia/Seoul')::date as day, count(*) as posts
from public.posts p
where p.image_path like '%/demo-%'
group by 1
order by 1;
`
  writeFileSync(DATES_SQL, sql)
  console.log(`Wrote ${DATES_SQL} (${dated.length} dates). Run it once in the Supabase SQL editor.`)
}

main().catch((e) => {
  console.error(`\nError: ${e.message}`)
  process.exit(1)
})
