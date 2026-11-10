import { useState, useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const DAY_KEYS   = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function toMinutes(t) {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function fmtTime(minutes) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const period  = h < 12 ? 'AM' : 'PM'
  const display = h === 0 ? 12 : h > 12 ? h - 12 : h
  return `${display}:${String(m).padStart(2, '0')} ${period}`
}

function toTimeStr(minutes) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

function localDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Normalise workingHours to per-day format regardless of what the caller passes.
// Legacy flat format: { start: "08:00", end: "18:00" }
// New per-day format: { mon: { start, end }, sat: { start, end }, ... }
// workingDays is only used for the legacy conversion fallback.
function normaliseHours(workingHours, workingDays) {
  if (!workingHours || Object.keys(workingHours).length === 0) {
    const days = workingDays ?? ['mon', 'tue', 'wed', 'thu', 'fri', 'sat']
    return Object.fromEntries(days.map(d => [d, { start: '08:00', end: '18:00' }]))
  }
  if ('start' in workingHours) {
    const days = workingDays ?? ['mon', 'tue', 'wed', 'thu', 'fri', 'sat']
    return Object.fromEntries(days.map(d => [d, { start: workingHours.start, end: workingHours.end }]))
  }
  return workingHours
}

export default function AvailabilityCalendar({
  workingDays,
  workingHours,
  bufferMinutes    = 30,
  bookingWindowDays = 30,
  existingBookings = [],
  blockedRanges    = [],   // [{ date_start: 'YYYY-MM-DD', date_end: 'YYYY-MM-DD' }]
  selectedDate,
  selectedTime,
  onDateChange,
  onTimeChange,
}) {
  const today = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  }, [])

  const maxDate = useMemo(() => {
    const d = new Date(today)
    d.setDate(d.getDate() + bookingWindowDays)
    return d
  }, [today, bookingWindowDays])

  const hoursMap = useMemo(
    () => normaliseHours(workingHours, workingDays),
    [workingHours, workingDays],
  )

  const [viewYear,  setViewYear]  = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())

  // date string → [bookedMinutes]
  const bookingMap = useMemo(() => {
    const map = {}
    for (const b of existingBookings) {
      if (!map[b.date]) map[b.date] = []
      map[b.date].push(toMinutes(b.time))
    }
    return map
  }, [existingBookings])

  const isDateBlocked = (dateStr) =>
    blockedRanges.some(r => dateStr >= r.date_start && dateStr <= r.date_end)

  const getSlotsForDate = (dateStr) => {
    if (isDateBlocked(dateStr)) return []
    const [y, mo, d] = dateStr.split('-').map(Number)
    const dayKey  = DAY_KEYS[new Date(y, mo - 1, d).getDay()]
    const hours   = hoursMap[dayKey]
    if (!hours) return []
    const startMin = toMinutes(hours.start)
    const endMin   = toMinutes(hours.end)
    const booked   = bookingMap[dateStr] ?? []
    const slots    = []
    for (let t = startMin; t < endMin; t += 30) {
      const blocked = booked.some(b => Math.abs(t - b) < bufferMinutes)
      slots.push({ time: toTimeStr(t), minutes: t, blocked })
    }
    return slots
  }

  const getDayState = (dateStr) => {
    const [y, mo, d] = dateStr.split('-').map(Number)
    const date = new Date(y, mo - 1, d)
    if (date < today)   return 'past'
    if (date > maxDate) return 'outside'
    if (isDateBlocked(dateStr)) return 'blocked'
    const dayKey = DAY_KEYS[date.getDay()]
    if (!hoursMap[dayKey]) return 'closed'
    const slots = getSlotsForDate(dateStr)
    if (slots.length > 0 && slots.every(s => s.blocked)) return 'full'
    return 'available'
  }

  const firstDay    = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const todayStr    = localDateStr(today)

  const canGoPrev = () => {
    const todayFirst = new Date(today.getFullYear(), today.getMonth(), 1)
    return new Date(viewYear, viewMonth - 1, 1) >= todayFirst
  }
  const canGoNext = () => {
    const maxFirst = new Date(maxDate.getFullYear(), maxDate.getMonth(), 1)
    return new Date(viewYear, viewMonth + 1, 1) <= maxFirst
  }

  const prevMonth = () => {
    if (!canGoPrev()) return
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11) }
    else setViewMonth(m => m - 1)
  }
  const nextMonth = () => {
    if (!canGoNext()) return
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0) }
    else setViewMonth(m => m + 1)
  }

  const monthLabel = new Date(viewYear, viewMonth, 1)
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  const cells = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(
      `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    )
  }

  const slotsForSelected = selectedDate ? getSlotsForDate(selectedDate) : []
  const selectedIsBlocked = selectedDate ? isDateBlocked(selectedDate) : false

  const selectedDateLabel = selectedDate
    ? new Date(selectedDate + 'T00:00').toLocaleDateString('en-US', {
        weekday: 'long', month: 'short', day: 'numeric',
      })
    : null

  return (
    <div className="space-y-5">

      {/* Month calendar */}
      <div>
        {/* Nav */}
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={prevMonth}
            disabled={!canGoPrev()}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="text-sm font-semibold text-white">{monthLabel}</span>
          <button
            onClick={nextMonth}
            disabled={!canGoNext()}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 mb-1">
          {DAY_LABELS.map(l => (
            <div key={l} className="text-center text-[10px] font-semibold uppercase tracking-wider text-slate-600 py-1">
              {l}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-0.5">
          {cells.map((dateStr, i) => {
            if (!dateStr) return <div key={`e${i}`} />
            const state      = getDayState(dateStr)
            const isSelected = dateStr === selectedDate
            const isToday    = dateStr === todayStr
            const clickable  = state === 'available'
            const dayNum     = parseInt(dateStr.split('-')[2], 10)

            let cls = 'relative flex h-9 w-full items-center justify-center rounded-lg text-sm transition-all select-none '
            if (isSelected && state !== 'blocked') {
              cls += 'bg-blue-600 text-white font-semibold shadow-lg shadow-blue-500/30'
            } else if (state === 'past' || state === 'outside') {
              cls += 'text-slate-700 cursor-default'
            } else if (state === 'closed') {
              cls += 'text-slate-700 cursor-default'
            } else if (state === 'blocked') {
              cls += 'bg-red-500/5 text-red-900/60 cursor-not-allowed'
            } else if (state === 'full') {
              cls += 'text-slate-600 line-through cursor-default'
            } else {
              cls += `text-white cursor-pointer hover:bg-white/10 ${isToday ? 'ring-1 ring-inset ring-blue-500/50 font-medium' : ''}`
            }

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => clickable && onDateChange(dateStr)}
                disabled={!clickable}
                className={cls}
                title={state === 'blocked' ? 'Unavailable / time off' : undefined}
              >
                {state === 'blocked' ? (
                  <span className="text-xs font-medium opacity-40">{dayNum}</span>
                ) : (
                  <>
                    {dayNum}
                    {isToday && !isSelected && (
                      <span className="absolute bottom-1 left-1/2 -translate-x-1/2 h-0.5 w-0.5 rounded-full bg-blue-400" />
                    )}
                  </>
                )}
              </button>
            )
          })}
        </div>

        {/* Legend */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-blue-600 text-[9px] text-white font-bold">8</span>
            Selected
          </span>
          <span className="flex items-center gap-1.5"><span className="line-through">8</span>Fully booked</span>
          <span className="flex items-center gap-1.5"><span className="text-slate-700">8</span>Unavailable</span>
          <span className="flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-red-500/5 text-[9px] text-red-900/60 font-bold">8</span>
            Time off
          </span>
        </div>
      </div>

      {/* Time slots */}
      {selectedDate && (
        <div>
          <p className="mb-2.5 text-xs font-medium text-slate-400">
            Available times for {selectedDateLabel}
          </p>
          {selectedIsBlocked ? (
            <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2.5 text-xs text-red-400">
              This date is blocked — no bookings available.
            </p>
          ) : slotsForSelected.length === 0 ? (
            <p className="text-xs text-slate-500">No available slots for this day.</p>
          ) : (
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
              {slotsForSelected.map(slot => (
                <button
                  key={slot.time}
                  type="button"
                  onClick={() => !slot.blocked && onTimeChange(slot.time)}
                  disabled={slot.blocked}
                  className={`rounded-lg py-2 text-xs font-medium transition-all ${
                    selectedTime === slot.time
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                      : slot.blocked
                      ? 'border border-white/5 bg-white/[0.02] text-slate-700 cursor-not-allowed line-through'
                      : 'border border-white/10 bg-white/5 text-slate-400 hover:border-blue-500/30 hover:bg-blue-500/10 hover:text-blue-300'
                  }`}
                >
                  {fmtTime(slot.minutes)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
