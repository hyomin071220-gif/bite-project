import { House, Map, SquarePlus, User } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { strings } from '../constants/strings'

const items = [
  { to: '/', label: strings.nav.feed, Icon: House },
  { to: '/map', label: strings.nav.map, Icon: Map },
  { to: '/post', label: strings.nav.post, Icon: SquarePlus },
  { to: '/profile', label: strings.nav.profile, Icon: User },
]

export default function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-bg">
      <ul className="mx-auto flex max-w-xl justify-around">
        {items.map(({ to, label, Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 px-4 py-2 text-xs ${
                  isActive ? 'font-semibold text-fg' : 'text-subtle'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={24} strokeWidth={isActive ? 2.6 : 2.2} />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
