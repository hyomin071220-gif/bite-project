// Security checklist (CLAUDE.md "Testing checklist"), run against the Supabase API directly.
//
// Accounts: A = author, B = follows A, C = does not follow A.
// The script creates a temporary followers-only post (with photo, like, comment) and a
// private collection as A, runs every check, then deletes everything it created and
// restores the B -> A / C -> A follow state it found.
//
// Run:  npm run test:security
// Needs .env.local (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) and .env.test.local:
//   TEST_A_EMAIL=...  TEST_A_PASSWORD=...
//   TEST_B_EMAIL=...  TEST_B_PASSWORD=...
//   TEST_C_EMAIL=...  TEST_C_PASSWORD=...
// Both files are ignored by Git (.env*). Run `npm run build` first for check 8.

import { createClient } from '@supabase/supabase-js'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const URL = process.env.VITE_SUPABASE_URL
const KEY = process.env.VITE_SUPABASE_ANON_KEY
const BUCKET = 'post-photos'
const TAG = `sec-test-${Date.now()}`

const missing = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']
  .concat(['A', 'B', 'C'].flatMap((u) => [`TEST_${u}_EMAIL`, `TEST_${u}_PASSWORD`]))
  .filter((k) => !process.env[k])
if (missing.length) {
  console.error(`Missing env vars: ${missing.join(', ')}\nSee the top of scripts/security-check.mjs.`)
  process.exit(2)
}

// 1x1 white JPEG (the bucket only accepts image types).
const TINY_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==',
  'base64',
)

const results = []
function check(id, name, ok, detail = '') {
  results.push({ id, name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'}  [${id}] ${name}${!ok && detail ? `  -> ${detail}` : ''}`)
}

async function signIn(label) {
  const client = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await client.auth.signInWithPassword({
    email: process.env[`TEST_${label}_EMAIL`],
    password: process.env[`TEST_${label}_PASSWORD`],
  })
  if (error) throw new Error(`Sign-in failed for account ${label}: ${error.message}`)
  return { client, id: data.user.id }
}

async function isFollowing(client, follower, following) {
  const { data } = await client
    .from('follows')
    .select('id')
    .eq('follower_id', follower)
    .eq('following_id', following)
  return (data ?? []).length > 0
}

async function follow(client, follower, following) {
  const { error } = await client.from('follows').insert({ follower_id: follower, following_id: following })
  if (error && error.code !== '23505') throw error
}

async function unfollow(client, follower, following) {
  const { error } = await client
    .from('follows')
    .delete()
    .eq('follower_id', follower)
    .eq('following_id', following)
  if (error) throw error
}

async function canSeePost(client, postId) {
  const { data } = await client.from('posts').select('id').eq('id', postId)
  return (data ?? []).length === 1
}

// bypassCache: add a unique query so the request skips the CDN copy and the storage
// policy is checked again. (The CDN keeps a per-user copy of a photo a user already
// downloaded, for the upload's cacheControl time. Other users never get that copy.)
async function canOpenPhoto(client, path, { bypassCache = false } = {}) {
  const signed = await client.storage.from(BUCKET).createSignedUrl(path, 60)
  let direct
  if (bypassCache) {
    const { data } = await client.auth.getSession()
    const res = await fetch(`${URL}/storage/v1/object/authenticated/${BUCKET}/${path}?nocache=${Date.now()}`, {
      headers: { Authorization: `Bearer ${data.session.access_token}`, apikey: KEY },
    })
    direct = res.ok
  } else {
    const r = await client.storage.from(BUCKET).download(path)
    direct = !r.error && !!r.data
  }
  return { signed: !signed.error && !!signed.data?.signedUrl, direct }
}

async function main() {
  const A = await signIn('A')
  const B = await signIn('B')
  const C = await signIn('C')
  console.log(`Signed in as A, B, C. Temporary data tag: ${TAG}\n`)

  // Remember follow state so it can be restored.
  const bFollowedA = await isFollowing(A.client, B.id, A.id)
  const cFollowedA = await isFollowing(A.client, C.id, A.id)
  await follow(B.client, B.id, A.id)
  if (cFollowedA) await unfollow(C.client, C.id, A.id)

  const created = { path: null, postId: null, commentId: null, collectionId: null, likeB: false }
  let restaurantId = null
  let visitsBefore = 0

  try {
    // ---------- Setup as A ----------
    const { data: place, error: placeError } = await A.client.from('restaurants').select('id').limit(1).single()
    if (placeError) throw placeError
    restaurantId = place.id
    const { count } = await A.client
      .from('visit_events')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', A.id)
      .eq('restaurant_id', restaurantId)
    visitsBefore = count ?? 0

    created.path = `${A.id}/${TAG}.jpg`
    const up = await A.client.storage.from(BUCKET).upload(created.path, TINY_JPEG, { contentType: 'image/jpeg' })
    if (up.error) throw up.error

    const { data: post, error: postError } = await A.client
      .from('posts')
      .insert({
        user_id: A.id,
        restaurant_id: restaurantId,
        image_path: created.path,
        caption: `${TAG} followers-only`,
        order_tip: 'secret tip',
        badge: 'must_go',
        audience: 'followers',
      })
      .select('id')
      .single()
    if (postError) throw postError
    created.postId = post.id

    const { error: likeAError } = await A.client.from('likes').insert({ post_id: post.id, user_id: A.id })
    if (likeAError) throw likeAError
    const { data: comment, error: commentError } = await A.client
      .from('comments')
      .insert({ post_id: post.id, user_id: A.id, content: `${TAG} comment` })
      .select('id')
      .single()
    if (commentError) throw commentError
    created.commentId = comment.id

    const { data: coll, error: collError } = await A.client
      .from('collections')
      .insert({ owner_id: A.id, name: TAG, visibility: 'private' })
      .select('id')
      .single()
    if (collError) throw collError
    created.collectionId = coll.id

    // ---------- 1. C cannot see A's followers-only post ----------
    check(1, 'C: post not returned by direct request (id)', !(await canSeePost(C.client, post.id)))
    {
      const { data } = await C.client.from('posts').select('id').eq('user_id', A.id)
      check(1, "C: post not in A's profile/feed query", !(data ?? []).some((p) => p.id === post.id))
    }
    {
      const { data } = await C.client.from('posts').select('id').eq('restaurant_id', restaurantId)
      check(1, 'C: post not in place panel query', !(data ?? []).some((p) => p.id === post.id))
    }

    // ---------- 2. C cannot open the image ----------
    // (Also re-checked after B has downloaded it, so a cached copy cannot leak to C.)
    {
      const r = await canOpenPhoto(C.client, created.path)
      check(2, 'C: no signed URL for the photo', !r.signed)
      check(2, 'C: direct download of the path fails', !r.direct)
    }

    // ---------- 3. C cannot see or add likes/comments ----------
    {
      const likes = await C.client.from('likes').select('id').eq('post_id', post.id)
      check(3, 'C: likes on the post are hidden', (likes.data ?? []).length === 0)
      const comments = await C.client.from('comments').select('id').eq('post_id', post.id)
      check(3, 'C: comments on the post are hidden', (comments.data ?? []).length === 0)
      const like = await C.client.from('likes').insert({ post_id: post.id, user_id: C.id })
      check(3, 'C: cannot like the post', !!like.error)
      const com = await C.client.from('comments').insert({ post_id: post.id, user_id: C.id, content: 'x' })
      check(3, 'C: cannot comment on the post', !!com.error)
    }

    // ---------- 4. B can see it ----------
    check(4, 'B: can see the post', await canSeePost(B.client, post.id))
    {
      const r = await canOpenPhoto(B.client, created.path)
      check(4, 'B: can open the photo (signed URL)', r.signed)
      const likes = await B.client.from('likes').select('id').eq('post_id', post.id)
      check(4, 'B: can see likes', (likes.data ?? []).length === 1)
      const comments = await B.client.from('comments').select('id').eq('post_id', post.id)
      check(4, 'B: can see comments', (comments.data ?? []).length === 1)
    }

    {
      const r = await canOpenPhoto(C.client, created.path)
      check(2, 'C: cannot download the photo after B opened it (CDN copy)', !r.direct)
    }

    // ---------- 7. No double like / double follow (B still follows A here) ----------
    {
      const first = await B.client.from('likes').insert({ post_id: post.id, user_id: B.id })
      created.likeB = !first.error
      const second = await B.client.from('likes').insert({ post_id: post.id, user_id: B.id })
      check(7, 'B: second like is rejected', !first.error && second.error?.code === '23505', second.error?.message ?? 'second like was accepted')
      const again = await B.client.from('follows').insert({ follower_id: B.id, following_id: A.id })
      check(7, 'B: second follow is rejected', again.error?.code === '23505', again.error?.message ?? 'second follow was accepted')
    }

    // ---------- 5. A's private collection is invisible to B and C ----------
    for (const [label, u] of [['B', B], ['C', C]]) {
      const { data } = await u.client.from('collections').select('id').eq('id', created.collectionId)
      check(5, `${label}: cannot see A's private collection`, (data ?? []).length === 0)
    }

    // ---------- 6. B cannot edit/delete A's post, comment, collection ----------
    {
      await B.client.from('posts').update({ caption: 'hacked' }).eq('id', post.id)
      await B.client.from('posts').delete().eq('id', post.id)
      const { data: p } = await A.client.from('posts').select('caption').eq('id', post.id).maybeSingle()
      check(6, "B: cannot edit A's post", p?.caption === `${TAG} followers-only`, `caption is now: ${p?.caption}`)
      check(6, "B: cannot delete A's post", !!p)

      await B.client.from('comments').update({ content: 'hacked' }).eq('id', created.commentId)
      await B.client.from('comments').delete().eq('id', created.commentId)
      const { data: c } = await A.client.from('comments').select('content').eq('id', created.commentId).maybeSingle()
      check(6, "B: cannot edit A's comment", c?.content === `${TAG} comment`, `content is now: ${c?.content}`)
      check(6, "B: cannot delete A's comment", !!c)

      await B.client.from('collections').update({ name: 'hacked' }).eq('id', created.collectionId)
      await B.client.from('collections').delete().eq('id', created.collectionId)
      const { data: k } = await A.client.from('collections').select('name').eq('id', created.collectionId).maybeSingle()
      check(6, "B: cannot edit A's collection", k?.name === TAG, `name is now: ${k?.name}`)
      check(6, "B: cannot delete A's collection", !!k)

      const rm = await B.client.storage.from(BUCKET).remove([created.path])
      const stillThere = await A.client.storage.from(BUCKET).download(created.path)
      check(6, "B: cannot delete A's photo file", !stillThere.error, rm.error?.message)
    }

    // ---------- 4 (cont.). After B unfollows, B cannot see it ----------
    if (created.likeB) {
      await B.client.from('likes').delete().eq('post_id', post.id).eq('user_id', B.id)
      created.likeB = false
    }
    await unfollow(B.client, B.id, A.id)
    check(4, 'B after unfollow: post hidden', !(await canSeePost(B.client, post.id)))
    {
      const r = await canOpenPhoto(B.client, created.path, { bypassCache: true })
      check(4, 'B after unfollow: no signed URL for the photo', !r.signed)
      check(4, 'B after unfollow: direct download of the path fails', !r.direct)
    }

    // ---------- Extra: logged-out visitor gets nothing ----------
    {
      const anon = createClient(URL, KEY, { auth: { persistSession: false } })
      const { data } = await anon.from('posts').select('id').limit(1)
      check('+', 'Logged-out visitor cannot read posts', (data ?? []).length === 0)
    }
  } finally {
    // ---------- Cleanup ----------
    if (created.likeB && created.postId) {
      await B.client.from('likes').delete().eq('post_id', created.postId).eq('user_id', B.id)
    }
    if (created.postId) await A.client.from('posts').delete().eq('id', created.postId) // cascades likes/comments
    if (created.path) await A.client.storage.from(BUCKET).remove([created.path])
    if (created.collectionId) await A.client.from('collections').delete().eq('id', created.collectionId)
    if (restaurantId) {
      // Publishing records a first visit; remove it if this test added one.
      const { data: visits } = await A.client
        .from('visit_events')
        .select('id')
        .eq('user_id', A.id)
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false })
      if ((visits ?? []).length > visitsBefore) {
        await A.client.from('visit_events').delete().eq('id', visits[0].id)
      }
    }
    // Restore follow state.
    if (bFollowedA) await follow(B.client, B.id, A.id)
    else await unfollow(B.client, B.id, A.id)
    if (cFollowedA) await follow(C.client, C.id, A.id)
    console.log('\nCleanup done (temporary post, photo, comment, collection removed; follows restored).')
  }
}

// ---------- 8. service_role key is not in the built frontend ----------
function checkBuild() {
  const dir = join(process.cwd(), 'dist', 'assets')
  if (!existsSync(dir)) {
    check(8, 'service_role key not in built files', false, 'dist/ not found: run `npm run build` first')
    return
  }
  let leak = ''
  for (const file of readdirSync(dir)) {
    const text = readFileSync(join(dir, file), 'utf8')
    if (text.includes('service_role')) leak ||= `"service_role" text in ${file}`
    // A real secret key is the prefix plus a long random part. (supabase-js itself
    // contains the bare prefix in a startsWith() check, which is not a leak.)
    if (/sb_secret_[A-Za-z0-9_-]{20,}/.test(text)) leak ||= `secret key in ${file}`
    // Decode every JWT-looking string and check its role.
    for (const jwt of text.match(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g) ?? []) {
      try {
        const payload = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString())
        if (payload.role === 'service_role') leak ||= `service_role JWT in ${file}`
      } catch {
        // not a JWT
      }
    }
  }
  check(8, 'service_role key not in built files', !leak, leak)
}

try {
  await main()
} catch (err) {
  console.error(`\nStopped early: ${err.message ?? err}`)
  results.push({ ok: false })
}
checkBuild()

const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
