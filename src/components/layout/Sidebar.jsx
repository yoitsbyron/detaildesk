import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, FileText, CalendarDays, Users, UserCheck, Receipt, Package,
  Settings, LogOut, Zap,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { Wordmark } from '../ui'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/estimates', label: 'Estimates', icon: FileText },
  { to: '/bookings',  label: 'Bookings',  icon: CalendarDays },
  { to: '/clients',   label: 'Clients',   icon: Users },
  { to: '/employees', label: 'Employees', icon: UserCheck },
  { to: '/expenses',  label: 'Expenses',  icon: Receipt },
  { to: '/inventory', label: 'Inventory', icon: Package },
]

function avatarInitials(email = '') {
  return email.slice(0, 2).toUpperCase()
}

export default function Sidebar() {
  const { user, plan, signOut } = useAuth()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <aside className="hidden md:flex h-screen w-60 flex-col bg-surface shrink-0 border-r border-line">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-line">
        <Wordmark className="text-ink" />
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-0.5 px-3 py-4 overflow-y-auto">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-lg border-l-2 px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'border-accent bg-canvas text-ink'
                  : 'border-transparent text-ink-2 hover:bg-canvas hover:text-ink'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`shrink-0 transition-all ${isActive ? 'text-accent' : 'text-muted group-hover:text-ink-2'}`}>
                  <Icon size={17} />
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Upgrade prompt for free users */}
      {plan === 'free' && (
        <div className="mx-3 mb-3 rounded-xl border border-accent/40 bg-accent-tint px-4 py-3.5">
          <p className="text-xs font-semibold text-accent">Free Plan</p>
          <p className="mt-1 text-xs leading-snug text-ink-2">
            Unlock unlimited access with Pro.
          </p>
          <NavLink
            to="/upgrade"
            className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-accent py-1.5 text-xs font-semibold text-white transition-all hover:bg-accent-hover"
          >
            <Zap size={11} />
            Upgrade to Pro
          </NavLink>
        </div>
      )}

      {/* Bottom */}
      <div className="border-t border-line px-3 py-3 space-y-0.5">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg border-l-2 px-3 py-2.5 text-sm font-medium transition-all ${
              isActive
                ? 'border-accent bg-canvas text-ink'
                : 'border-transparent text-ink-2 hover:bg-canvas hover:text-ink'
            }`
          }
        >
          <Settings size={17} className="text-muted" />
          Settings
        </NavLink>

        <div className="flex items-center gap-2.5 rounded-lg px-3 py-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
            {avatarInitials(user?.email)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-ink">{user?.email ?? '—'}</p>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign out"
            className="rounded-md p-1 text-muted hover:bg-canvas hover:text-ink-2 transition-colors"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  )
}
