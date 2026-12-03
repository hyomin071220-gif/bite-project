import { Outlet } from 'react-router-dom'
import BottomNav from './BottomNav'

// Centered content column (mobile-first) with the bottom navigation.
export default function Layout() {
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <main className="mx-auto max-w-xl px-4 pb-24 pt-4">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
