import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, FileText, CalendarDays, Users, UserCheck, Receipt, Package,
  Settings, Sparkles, LogOut, Zap,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, color: 'text-blue-400',    glow: 'glow-blue'    },
  { to: '/estimates', label: 'Estimates', icon: FileText,        color: 'text-violet-400',  glow: 'glow-violet'  },
  { to: '/bookings',  label: 'Bookings',  icon: CalendarDays,    color: 'text-emerald-400', glow: 'glow-emerald' },
  { to: '/clients',   label: 'Clients',   icon: Users,           color: 'text-amber-400',   glow: 'glow-amber'   },
  { to: '/employees', label: 'Employees', icon: UserCheck,       color: 'text-teal-400',    glow: 'glow-teal'    },
  { to: '/expenses',  label: 'Expenses',  icon: Receipt,         color: 'text-rose-400',    glow: 'glow-rose'    },
  { to: '/inventory', label: 'Inventory', icon: Package,         color: 'text-orange-400',  glow: 'glow-amber'   },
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
    <aside className="hidden md:flex h-screen w-60 flex-col bg-[#090c14] shrink-0 border-r border-white/5">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-white/5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-500/30">
          <Sparkles size={15} className="text-white" />
        </div>
        <span className="text-base font-bold tracking-tight text-white">DetailDesk</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-0.5 px-3 py-4 overflow-y-auto">
        {navItems.map(({ to, label, icon: Icon, color, glow }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-lg border-l-2 px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'border-blue-500 bg-white/5 text-white'
                  : 'border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`shrink-0 transition-all ${isActive ? `${color} ${glow}` : `text-slate-500 group-hover:${color}`}`}>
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
        <div className="mx-3 mb-3 rounded-xl border border-blue-500/20 bg-blue-500/5 px-4 py-3.5">
          <p className="text-xs font-semibold text-blue-400">Free Plan</p>
          <p className="mt-1 text-xs leading-snug text-slate-400">
            Unlock unlimited access with Pro.
          </p>
          <NavLink
            to="/upgrade"
            className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 py-1.5 text-xs font-semibold text-white transition-all hover:from-blue-500 hover:to-indigo-500"
          >
            <Zap size={11} />
            Upgrade to Pro
          </NavLink>
        </div>
      )}

      {/* Bottom */}
      <div className="border-t border-white/5 px-3 py-3 space-y-0.5">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg border-l-2 px-3 py-2.5 text-sm font-medium transition-all ${
              isActive
                ? 'border-blue-500 bg-white/5 text-white'
                : 'border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`
          }
        >
          <Settings size={17} className="text-slate-500" />
          Settings
        </NavLink>

        <div className="flex items-center gap-2.5 rounded-lg px-3 py-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-xs font-bold text-white">
            {avatarInitials(user?.email)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-slate-300">{user?.email ?? '—'}</p>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign out"
            className="rounded-md p-1 text-slate-600 hover:bg-white/5 hover:text-slate-400 transition-colors"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  )
}
