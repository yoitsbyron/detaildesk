import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { createPortal } from 'react-dom'
import {
  LayoutDashboard, FileText, CalendarDays, Users,
  UserCheck, Receipt, Package, Settings, MoreHorizontal, X,
} from 'lucide-react'

const PRIMARY = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/estimates', label: 'Estimates',  icon: FileText },
  { to: '/bookings',  label: 'Bookings',   icon: CalendarDays },
  { to: '/clients',   label: 'Clients',    icon: Users },
]

const MORE_ITEMS = [
  { to: '/employees', label: 'Employees', icon: UserCheck },
  { to: '/expenses',  label: 'Expenses',  icon: Receipt },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/settings',  label: 'Settings',  icon: Settings },
]

export default function BottomNav() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const moreActive = MORE_ITEMS.some(({ to }) => pathname.startsWith(to))

  return (
    <>
      <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-line bg-surface md:hidden">
        <div className="flex">
          {PRIMARY.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center justify-center gap-1 py-3 text-xs font-medium transition-colors ${
                  isActive ? 'text-accent' : 'text-muted hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={21} strokeWidth={isActive ? 2.5 : 1.75} />
                  {label}
                </>
              )}
            </NavLink>
          ))}

          <button
            onClick={() => setOpen(true)}
            className={`flex flex-1 flex-col items-center justify-center gap-1 py-3 text-xs font-medium transition-colors ${
              moreActive ? 'text-accent' : 'text-muted hover:text-ink'
            }`}
          >
            <MoreHorizontal size={21} strokeWidth={moreActive ? 2.5 : 1.75} />
            More
          </button>
        </div>
      </nav>

      {open && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-t-2xl border-t border-x border-line bg-surface"
            onClick={e => e.stopPropagation()}
          >
            {/* Handle + header */}
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <p className="text-sm font-semibold text-ink">More</p>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-canvas hover:text-ink"
              >
                <X size={15} />
              </button>
            </div>

            {/* Items */}
            <div className="px-3 pb-8 pt-1 space-y-0.5">
              {MORE_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3.5 rounded-xl px-4 py-3.5 transition-colors ${
                      isActive ? 'bg-canvas' : 'active:bg-canvas'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        size={20}
                        strokeWidth={1.75}
                        className={isActive ? 'text-accent' : 'text-ink-2'}
                      />
                      <span className={`text-sm font-medium ${isActive ? 'text-accent' : 'text-ink'}`}>
                        {label}
                      </span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
