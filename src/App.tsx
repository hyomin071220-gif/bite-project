import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import FeedPage from './pages/FeedPage'
import MapPage from './pages/MapPage'
import PostPage from './pages/PostPage'
import ProfilePage from './pages/ProfilePage'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<FeedPage />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/post" element={<PostPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
