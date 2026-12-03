// All UI text lives here. Do not hard-code UI strings in components.
export const strings = {
  app: {
    name: 'BITE',
    tagline: 'See it. Save it. Eat it.',
  },
  nav: {
    feed: 'Feed',
    map: 'Map',
    post: 'Post',
    profile: 'Profile',
  },
  pages: {
    feedTitle: 'Feed',
    mapTitle: 'Map',
    postTitle: 'New post',
    profileTitle: 'Profile',
    comingSoon: 'Coming soon.',
  },
  connection: {
    checking: 'Checking connection to the server…',
    ok: 'Connected to the server.',
    notConfigured:
      'Server is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local and restart.',
    unreachable:
      'Cannot reach the server. The Supabase project may be paused. Please try again later.',
    retry: 'Retry',
  },
} as const
