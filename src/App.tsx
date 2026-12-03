import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import StatusScreen from './components/StatusScreen'
import { strings } from './constants/strings'
import { useAuth } from './hooks/useAuth'
import { supabase } from './lib/supabaseClient'
import ArchivePage from './pages/ArchivePage'
import AuthPage from './pages/AuthPage'
import CollectionPage from './pages/CollectionPage'
import CollectionsPage from './pages/CollectionsPage'
import CommentsPage from './pages/CommentsPage'
import FeedPage from './pages/FeedPage'
import FollowListPage from './pages/FollowListPage'
import LikesPage from './pages/LikesPage'
import MapPage from './pages/MapPage'
import PostDetailPage from './pages/PostDetailPage'
import PostPage from './pages/PostPage'
import ProfilePage from './pages/ProfilePage'
import SearchPage from './pages/SearchPage'
import UserProfilePage from './pages/UserProfilePage'

export default function App() {
  const { session, loading, profileError, reloadProfile } = useAuth()

  if (loading) return <StatusScreen message={strings.common.loading} />

  // Signed out: every URL shows the login / sign-up screen.
  if (!session) {
    return (
      <Routes>
        <Route path="*" element={<AuthPage />} />
      </Routes>
    )
  }

  // Signed in but the profile could not be loaded (paused backend, permissions...).
  if (profileError) {
    return (
      <StatusScreen
        message={`${strings.profile.loadError} ${profileError}`}
        onRetry={() => void reloadProfile()}
        onLogout={() => void supabase.auth.signOut()}
      />
    )
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<FeedPage />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/post" element={<PostPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/u/:username" element={<UserProfilePage />} />
        <Route path="/u/:username/followers" element={<FollowListPage kind="followers" />} />
        <Route path="/u/:username/following" element={<FollowListPage kind="following" />} />
        <Route path="/p/:postId" element={<PostDetailPage />} />
        <Route path="/p/:postId/comments" element={<CommentsPage />} />
        <Route path="/p/:postId/likes" element={<LikesPage />} />
        <Route path="/archive" element={<ArchivePage />} />
        <Route path="/collections" element={<CollectionsPage />} />
        <Route path="/collections/:collectionId" element={<CollectionPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
