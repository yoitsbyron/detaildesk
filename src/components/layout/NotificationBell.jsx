import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, X, Calendar, UserPlus, CheckCheck } from 'lucide-react'
import { useNotifications } from '../../contexts/NotificationsContext'

// ── Helpers ───────────────────────────────────────────────────────────────────

function timeAgo(ts) {
  const s = Math.floor((Date.now() - new Date(ts)) / 1000)
  if (s < 60)    return 'just now'
  if (s < 3600)  return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

const TYPE_CONFIG = {
  new_booking: { Icon: UserPlus, color: 'text-blue-400',   bg: 'bg-blue-500/10'   },
  upcoming:    { Icon: Calendar, color: 'text-violet-400', bg: 'bg-violet-500/10' },
}
const DEFAULT_CONFIG = { Icon: Bell, color: 'text-slate-400', bg: 'bg-slate-500/10' }

// ── Component ─────────────────────────────────────────────────────────────────

export default function NotificationBell() {
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications()
  const [open, setOpen] = useState(false)
  const containerRef    = useRef(null)
  const navigate        = useNavigate()

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (!containerRef.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    const handler = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open])

  const handleClick = async (notif) => {
    setOpen(false)
    if (!notif.read) await markRead(notif.id)
    navigate('/bookings')
  }

  return (
    <div ref={containerRef} className="relative">

      {/* Bell button */}
      <button
        onClick={() => setOpen(o => !o)}
        aria-label="Notifications"
        className={`relative rounded-lg p-2 transition-colors ${
          open
            ? 'bg-white/10 text-slate-200'
            : 'text-slate-500 hover:bg-white/5 hover:text-slate-300'
        }`}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-0.5 text-[9px] font-bold leading-none text-white ring-2 ring-dark-base">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-white/10 bg-dark-surface shadow-2xl shadow-black/50 animate-fade-in">

          {/* Header row */}
          <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">Notifications</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold text-red-400">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-300"
                >
                  <CheckCheck size={12} />
                  All read
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-slate-600 transition-colors hover:bg-white/5 hover:text-slate-400"
              >
                <X size={13} />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="max-h-[400px] overflow-y-auto divide-y divide-white/[0.04]">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/5">
                  <Bell size={18} className="text-slate-600" />
                </div>
                <p className="text-sm text-slate-600">All caught up!</p>
              </div>
            ) : (
              notifications.map(notif => {
                const { Icon, color, bg } = TYPE_CONFIG[notif.type] ?? DEFAULT_CONFIG
                return (
                  <button
                    key={notif.id}
                    onClick={() => handleClick(notif)}
                    className={`group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.04] ${
                      !notif.read ? 'bg-blue-500/[0.04]' : ''
                    }`}
                  >
                    {/* Icon badge */}
                    <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${bg}`}>
                      <Icon size={15} className={color} />
                    </div>

                    {/* Text */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-[13px] font-medium leading-snug ${notif.read ? 'text-slate-400' : 'text-white'}`}>
                          {notif.title}
                        </p>
                        <span className="shrink-0 text-[10px] text-slate-600 tabular-nums">
                          {timeAgo(notif.created_at)}
                        </span>
                      </div>
                      {notif.message && (
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {notif.message}
                        </p>
                      )}
                    </div>

                    {/* Unread dot */}
                    {!notif.read && (
                      <div className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" />
                    )}
                  </button>
                )
              })
            )}
          </div>

          {/* Footer — only when there are notifications */}
          {notifications.length > 0 && (
            <div className="border-t border-white/5 px-4 py-2.5">
              <p className="text-center text-[11px] text-slate-600">
                {notifications.length} notification{notifications.length !== 1 ? 's' : ''}
                {unreadCount > 0 ? ` · ${unreadCount} unread` : ' · all read'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
