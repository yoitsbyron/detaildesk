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
  { to: '/employees', label: 'Employees', icon: UserCheck, color: 'text-teal-400'   },
  { to: '/expenses',  label: 'Expenses',  icon: Receipt,   color: 'text-rose-400'   },
  { to: '/inventory', label: 'Inventory', icon: Package,   color: 'text-orange-400' },
  { to: '/settings',  label: 'Settings',  icon: Settings,  color: 'text-slate-400'  },
]

export default function BottomNav() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const moreActive = MORE_ITEMS.some(({ to }) => pathname.startsWith(to))

  return (
    <>
      <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-[#090c14] md:hidden">
        <div className="flex">
          {PRIMARY.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center justify-center gap-1 py-3 text-[10px] font-medium transition-colors ${
                  isActive ? 'text-blue-400' : 'text-slate-500 hover:text-slate-300'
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
            className={`flex flex-1 flex-col items-center justify-center gap-1 py-3 text-[10px] font-medium transition-colors ${
              moreActive ? 'text-blue-400' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <MoreHorizontal size={21} strokeWidth={moreActive ? 2.5 : 1.75} />
            More
          </button>
        </div>
      </nav>

      {open && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-t-2xl border-t border-x border-white/10 bg-[#0f1117]"
            onClick={e => e.stopPropagation()}
          >
            {/* Handle + header */}
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <p className="text-sm font-semibold text-white">More</p>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-300"
              >
                <X size={15} />
              </button>
            </div>

            {/* Items */}
            <div className="px-3 pb-8 pt-1 space-y-0.5">
              {MORE_ITEMS.map(({ to, label, icon: Icon, color }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3.5 rounded-xl px-4 py-3.5 transition-colors ${
                      isActive ? 'bg-white/[0.05]' : 'active:bg-white/[0.06]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        size={20}
                        strokeWidth={1.75}
                        className={isActive ? 'text-blue-400' : color}
                      />
                      <span className={`text-sm font-medium ${isActive ? 'text-blue-400' : 'text-slate-200'}`}>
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
