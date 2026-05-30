import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { SERVICE_DURATIONS } from '../../data/estimateData'
import { useServices } from '../../contexts/ServicesContext'
import { resolveServiceName } from '../../lib/resolveService'

const HOUR_HEIGHT = 56
const START_HOUR  = 8
const END_HOUR    = 18
const TOTAL_H     = (END_HOUR - START_HOUR) * HOUR_HEIGHT
const HOURS       = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => i + START_HOUR)

function toLocalISO(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
function getWeekStart(date) {
  const d = new Date(date)
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day))
  d.setHours(0, 0, 0, 0)
  return d
}
function getWeekDays(weekStart) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + i)
    return d
  })
}
function formatWeekRange(weekStart) {
  const end = new Date(weekStart)
  end.setDate(end.getDate() + 6)
  const startStr = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const endStr   = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return `${startStr} – ${endStr}, ${weekStart.getFullYear()}`
}
function formatHour(h) {
  if (h === 12) return '12 PM'
  return h < 12 ? `${h} AM` : `${h - 12} PM`
}

const BLOCK_COLORS = {
  confirmed: 'border-blue-500    bg-blue-500/20  text-blue-200',
  pending:   'border-amber-500   bg-amber-500/20 text-amber-200',
  completed: 'border-slate-600   bg-white/5      text-slate-400',
}

function BookingBlock({ booking }) {
  const { services } = useServices()
  const [hh, mm]       = booking.time.split(':').map(Number)
  const minutesFromStart = (hh - START_HOUR) * 60 + mm
  const top            = (minutesFromStart / 60) * HOUR_HEIGHT
  const durMin         = SERVICE_DURATIONS[booking.serviceId] ?? 60
  const height         = Math.max((durMin / 60) * HOUR_HEIGHT, 24)
  const clampedH       = Math.min(height, TOTAL_H - top)
  const label          = resolveServiceName(booking.serviceId, services)
  const colors         = BLOCK_COLORS[booking.status] ?? BLOCK_COLORS.confirmed

  return (
    <div
      title={`${booking.client} · ${label} · ${booking.time}`}
      className={`absolute inset-x-1 overflow-hidden rounded-md border-l-2 px-1.5 py-1 cursor-pointer transition-opacity hover:opacity-80 ${colors}`}
      style={{ top, height: clampedH }}
    >
      <p className="truncate text-xs font-semibold leading-tight">{booking.client}</p>
      {clampedH >= 42 && <p className="truncate text-xs leading-tight opacity-70">{label}</p>}
      {clampedH >= 70 && <p className="mt-0.5 text-xs leading-tight opacity-50">{booking.time}</p>}
    </div>
  )
}

export default function WeekCalendar({ bookings }) {
  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date()))
  const days     = getWeekDays(weekStart)
  const todayISO = toLocalISO(new Date())

  const shiftWeek = (delta) => {
    setWeekStart(prev => {
      const d = new Date(prev)
      d.setDate(d.getDate() + delta * 7)
      return d
    })
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-dark-surface overflow-hidden">
      {/* Nav */}
      <div className="flex items-center justify-between gap-3 border-b border-white/5 px-4 py-3">
        <div className="flex items-center gap-1">
          <NavBtn onClick={() => shiftWeek(-1)}><ChevronLeft size={15} /></NavBtn>
          <NavBtn onClick={() => shiftWeek(1)}><ChevronRight size={15} /></NavBtn>
        </div>
        <span className="text-sm font-semibold text-white">{formatWeekRange(weekStart)}</span>
        <button
          onClick={() => setWeekStart(getWeekStart(new Date()))}
          className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
        >
          Today
        </button>
      </div>

      {/* Grid */}
      <div className="flex overflow-x-auto">
        {/* Time gutter */}
        <div className="w-12 shrink-0 border-r border-white/5">
          <div className="h-14 border-b border-white/5" />
          <div className="relative" style={{ height: TOTAL_H }}>
            {HOURS.map((h, i) => (
              <div
                key={h}
                className="absolute right-1.5 text-right text-[10px] leading-none text-slate-600"
                style={{ top: i * HOUR_HEIGHT + 3 }}
              >
                {formatHour(h)}
              </div>
            ))}
          </div>
        </div>

        {/* Day columns */}
        <div className="flex flex-1 min-w-0">
          {days.map(day => {
            const iso     = toLocalISO(day)
            const isToday = iso === todayISO
            const dayBks  = bookings.filter(b => b.date === iso)
            const dayName = day.toLocaleDateString('en-US', { weekday: 'short' })
            const dayNum  = day.getDate()

            return (
              <div key={iso} className="flex-1 min-w-[90px] border-r border-white/5 last:border-r-0">
                <div className="flex h-14 flex-col items-center justify-center gap-0.5 border-b border-white/5">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-slate-600">{dayName}</span>
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
                      isToday ? 'bg-blue-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    {dayNum}
                  </span>
                </div>
                <div className="relative" style={{ height: TOTAL_H }}>
                  {HOURS.map((_, i) => (
                    <div key={`h${i}`} className="absolute inset-x-0 border-t border-white/[0.04]" style={{ top: i * HOUR_HEIGHT }} />
                  ))}
                  {HOURS.map((_, i) => (
                    <div key={`hh${i}`} className="absolute inset-x-0 border-t border-dashed border-white/[0.02]" style={{ top: i * HOUR_HEIGHT + HOUR_HEIGHT / 2 }} />
                  ))}
                  {isToday && <div className="absolute inset-0 bg-blue-500/[0.03] pointer-events-none" />}
                  {dayBks.map(bk => <BookingBlock key={bk.id} booking={bk} />)}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function NavBtn({ children, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-500 hover:bg-white/10 hover:text-slate-300 transition-colors"
    >
      {children}
    </button>
  )
}
