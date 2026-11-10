import { useState, useEffect, useMemo, Fragment } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, List, Plus, Search, Trash2, CheckCircle2, FileDown, Send, Camera, AlertTriangle, RefreshCw, Pencil, ClipboardList, Play, Square, Clock, Timer, RotateCcw, MoreHorizontal, X, UserCheck } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import BookingSlideOver from '../components/bookings/BookingSlideOver'
import ConditionReportModal from '../components/bookings/ConditionReportModal'
import JobPhotosModal from '../components/bookings/JobPhotosModal'
import PhotoLightbox from '../components/photos/PhotoLightbox'
import WeekCalendar from '../components/bookings/WeekCalendar'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { isCountLimitReached, isProFeatureGated } from '../lib/planLimits'
import UpgradeModal from '../components/common/UpgradeModal'
import { useServices } from '../contexts/ServicesContext'
import { resolveServiceName } from '../lib/resolveService'
import { generateInvoice } from '../lib/generateInvoice'
import { getStoredToken, createCalendarEvent } from '../lib/googleCalendar'

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS_CYCLE = { pending: 'confirmed', confirmed: 'completed', completed: 'pending' }

const STATUS_CONFIG = {
  confirmed: { dot: 'bg-blue-400',    text: 'text-blue-400',    bg: 'bg-blue-400/10',    label: 'Confirmed' },
  pending:   { dot: 'bg-amber-400',   text: 'text-amber-400',   bg: 'bg-amber-400/10',   label: 'Pending'   },
  completed: { dot: 'bg-emerald-400', text: 'text-emerald-400', bg: 'bg-emerald-400/10', label: 'Completed' },
}

// Returns all service names for a booking, preferring vehicles_services over the single service field
function bookingServiceNames(booking, services) {
  const vs = booking.vehicles_services
  if (vs?.length > 0) {
    return vs.map(v => resolveServiceName(v.service_id, services)).join(', ')
  }
  return resolveServiceName(booking.serviceId, services)
}

// ─── Query function ───────────────────────────────────────────────────────────
function photoUrl(path) {
  return supabase.storage.from('job-photos').getPublicUrl(path).data.publicUrl
}

async function fetchBookingsPage(userId) {
  const todayStr = new Date().toISOString().split('T')[0]
  const [bookRes, clientsRes, photosRes, crRes, overridesRes, empRes, bkEmpRes] = await Promise.all([
    supabase.from('bookings').select('id, user_id, client_id, vehicle_id, service, date, time, status, price, tip, notes, custom_items, created_at, vehicles_services, job_started_at, job_ended_at, job_duration_minutes, clients(name)').eq('user_id', userId).order('date').order('time'),
    supabase.from('clients').select('id, name, address, city, state, zip').eq('user_id', userId).order('name'),
    supabase.from('job_photos').select('id, booking_id, photo_url, photo_type, caption, created_at').eq('user_id', userId).order('created_at'),
    supabase.from('condition_reports').select('booking_id').eq('user_id', userId),
    supabase.from('availability_overrides').select('date_start, date_end').eq('user_id', userId).gte('date_end', todayStr),
    supabase.from('employees').select('id, name, role, pay_type, pay_rate, active').eq('user_id', userId).order('name'),
    supabase.from('booking_employees').select('booking_id, employee_id, hours_worked').eq('user_id', userId),
  ])
  if (bookRes.error) throw new Error('Bookings fetch failed')

  const byBooking = {}
  for (const p of photosRes.data ?? []) {
    if (!byBooking[p.booking_id]) byBooking[p.booking_id] = []
    byBooking[p.booking_id].push({ ...p, src: photoUrl(p.photo_url) })
  }

  const assignmentMap = {} // { [booking_id]: { ids: string[], hours: { [emp_id]: number } } }
  for (const a of bkEmpRes.data ?? []) {
    if (!assignmentMap[a.booking_id]) assignmentMap[a.booking_id] = { ids: [], hours: {} }
    assignmentMap[a.booking_id].ids.push(a.employee_id)
    if (a.hours_worked != null) assignmentMap[a.booking_id].hours[a.employee_id] = a.hours_worked
  }

  return {
    bookings: (bookRes.data ?? []).map(row => ({
      ...normalize(row),
      assignedEmployeeIds: assignmentMap[row.id]?.ids  ?? [],
      empHours:            assignmentMap[row.id]?.hours ?? {},
    })),
    clients:             clientsRes.data ?? [],
    photosByBooking:     byBooking,
    conditionReportIds:  new Set((crRes.data ?? []).map(r => r.booking_id)),
    blockedRanges:       overridesRes.data ?? [],
    employees:           empRes.data ?? [],
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function normalize(row) {
  return {
    ...row,
    serviceId: row.service,
    client:    row.clients?.name ?? '—',
    time:      row.time?.slice(0, 5) ?? row.time,
    tip:       row.tip ?? 0,
  }
}

function parseTimestamp(ts) {
  if (!ts) return null
  // Supabase timestamp columns (no tz) come back without a Z; treat them as UTC
  const s = ts.endsWith('Z') || ts.includes('+') ? ts : ts + 'Z'
  return new Date(s).getTime()
}

function formatElapsed(startedAt) {
  const startMs = parseTimestamp(startedAt)
  if (!startMs) return '0m 00s'
  const secs = Math.max(0, Math.floor((Date.now() - startMs) / 1000))
  const h    = Math.floor(secs / 3600)
  const m    = Math.floor((secs % 3600) / 60)
  const s    = secs % 60
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`
  return `${m}m ${String(s).padStart(2, '0')}s`
}

function formatDuration(minutes) {
  if (!minutes) return null
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h > 0 && m > 0) return `${h}h ${m}m`
  if (h > 0) return `${h}h`
  return `${m}m`
}

function toDatetimeLocal(ts) {
  const ms = parseTimestamp(ts)
  if (!ms) return ''
  const d   = new Date(ms)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function LiveTimer({ startedAt }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const startMs = parseTimestamp(startedAt)
  if (!startMs) return <>0m 00s</>
  const secs = Math.max(0, Math.floor((now - startMs) / 1000))
  const h    = Math.floor(secs / 3600)
  const m    = Math.floor((secs % 3600) / 60)
  const s    = secs % 60
  return <>{h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s).padStart(2, '0')}s`}</>
}

// ─── TimerManageModal ─────────────────────────────────────────────────────────
function TimerManageModal({ booking, services, onSave, onReset, onClose }) {
  const [startVal,      setStartVal]      = useState(() => toDatetimeLocal(booking?.job_started_at))
  const [endVal,        setEndVal]        = useState(() => toDatetimeLocal(booking?.job_ended_at))
  const [confirmReset,  setConfirmReset]  = useState(false)

  useEffect(() => {
    if (booking) {
      setStartVal(toDatetimeLocal(booking.job_started_at))
      setEndVal(toDatetimeLocal(booking.job_ended_at))
      setConfirmReset(false)
    }
  }, [booking?.id])

  if (!booking) return null

  const svcName    = bookingServiceNames(booking, services)
  const hasEnd     = !!booking.job_ended_at
  const startMs    = startVal ? new Date(startVal).getTime() : null
  const endMs      = endVal   ? new Date(endVal).getTime()   : null
  const previewMins = (startMs && endMs && endMs > startMs)
    ? Math.max(1, Math.round((endMs - startMs) / 60000))
    : null
  const canSave = !!startVal && (!hasEnd || (!!endVal && endMs > startMs))

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-[#0f1117] p-6 shadow-2xl">
        <h2 className="text-base font-semibold text-white">Edit Job Timer</h2>
        <p className="mt-0.5 text-sm text-slate-400 truncate">{booking.client} · {svcName}</p>
        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Start time</label>
            <input type="datetime-local" value={startVal} onChange={e => setStartVal(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500/30 [color-scheme:dark]" />
          </div>
          {hasEnd && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">End time</label>
              <input type="datetime-local" value={endVal} onChange={e => setEndVal(e.target.value)}
                min={startVal}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500/30 [color-scheme:dark]" />
            </div>
          )}
          {previewMins && (
            <p className="text-xs text-slate-500">
              Duration: <span className="font-semibold text-slate-300">{formatDuration(previewMins)}</span>
            </p>
          )}
          {hasEnd && endVal && !previewMins && (
            <p className="text-xs text-red-400">End time must be after start time.</p>
          )}
        </div>
        <div className="mt-5 flex gap-2.5">
          <button onClick={onClose}
            className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 transition-colors">
            Cancel
          </button>
          <button onClick={() => onSave(booking.id, new Date(startVal).toISOString(), endVal ? new Date(endVal).toISOString() : null, previewMins)}
            disabled={!canSave}
            className="flex-1 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 disabled:opacity-40 transition-all shadow-lg shadow-blue-500/20">
            Save
          </button>
        </div>
        <div className="mt-5 border-t border-white/5 pt-4">
          {!confirmReset ? (
            <button onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-red-400 transition-colors">
              <RotateCcw size={11} />
              Reset timer
            </button>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-400">Are you sure? This will clear the job timer.</p>
              <div className="flex gap-2">
                <button onClick={() => setConfirmReset(false)}
                  className="flex-1 rounded-lg border border-white/10 bg-white/5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors">
                  Keep
                </button>
                <button onClick={() => { onReset(booking.id); onClose() }}
                  className="flex-1 rounded-lg border border-red-500/20 bg-red-500/10 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20 transition-colors">
                  Clear timer
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

// ─── ManualDurationModal ──────────────────────────────────────────────────────
function ManualDurationModal({ booking, services, onSave, onReset, onClose }) {
  const [hours,        setHours]        = useState('')
  const [minutes,      setMinutes]      = useState('')
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    if (booking) {
      const m = booking.job_duration_minutes ?? 0
      setHours(m ? String(Math.floor(m / 60)) : '')
      setMinutes(m ? String(m % 60) : '')
      setConfirmClear(false)
    }
  }, [booking?.id])

  if (!booking) return null

  const svcName    = bookingServiceNames(booking, services)
  const totalMins  = (parseInt(hours) || 0) * 60 + (parseInt(minutes) || 0)
  const canSave    = totalMins > 0
  const hasExisting = !!booking.job_duration_minutes

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-[#0f1117] p-6 shadow-2xl">
        <h2 className="text-base font-semibold text-white">Log Job Duration</h2>
        <p className="mt-0.5 text-sm text-slate-400 truncate">{booking.client} · {svcName}</p>
        <div className="mt-5">
          <label className="block text-xs font-medium text-slate-400 mb-2">How long did this job take?</label>
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <input type="number" min="0" max="23" value={hours} onChange={e => setHours(e.target.value)}
                placeholder="0" autoFocus
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-center text-sm text-white placeholder-slate-600 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500/30" />
              <p className="mt-1 text-center text-xs text-slate-500">hours</p>
            </div>
            <span className="pb-5 text-lg font-semibold text-slate-500">:</span>
            <div className="flex-1">
              <input type="number" min="0" max="59" value={minutes} onChange={e => setMinutes(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-center text-sm text-white placeholder-slate-600 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500/30" />
              <p className="mt-1 text-center text-xs text-slate-500">minutes</p>
            </div>
          </div>
          {canSave && (
            <p className="mt-3 text-xs text-slate-500">
              Total: <span className="font-semibold text-slate-300">{formatDuration(totalMins)}</span>
            </p>
          )}
        </div>
        <div className="mt-5 flex gap-2.5">
          <button onClick={onClose}
            className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 transition-colors">
            Cancel
          </button>
          <button onClick={() => canSave && onSave(booking.id, totalMins)} disabled={!canSave}
            className="flex-1 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 disabled:opacity-40 transition-all shadow-lg shadow-blue-500/20">
            Save
          </button>
        </div>
        {hasExisting && (
          <div className="mt-5 border-t border-white/5 pt-4">
            {!confirmClear ? (
              <button onClick={() => setConfirmClear(true)}
                className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-red-400 transition-colors">
                <RotateCcw size={11} />
                Remove duration
              </button>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-400">Remove the logged duration?</p>
                <div className="flex gap-2">
                  <button onClick={() => setConfirmClear(false)}
                    className="flex-1 rounded-lg border border-white/10 bg-white/5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors">
                    Keep
                  </button>
                  <button onClick={() => { onReset(booking.id); onClose() }}
                    className="flex-1 rounded-lg border border-red-500/20 bg-red-500/10 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20 transition-colors">
                    Remove
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

// ─── Mobile bottom sheet ──────────────────────────────────────────────────────
function SheetAction({ icon: Icon, label, color, loading, onClick }) {
  return (
    <button onClick={onClick} disabled={loading}
      className="w-full flex items-center gap-3.5 px-5 py-3.5 text-left hover:bg-white/[0.03] active:bg-white/[0.06] transition-colors disabled:opacity-40">
      <Icon size={17} className={`shrink-0 ${color}`} />
      <span className="text-sm text-slate-200">{label}</span>
      {loading && <div className="ml-auto h-3.5 w-3.5 rounded-full border-2 border-slate-600 border-t-slate-300 animate-spin" />}
    </button>
  )
}

function BookingActionsSheet({
  booking, services, conditionReportIds, invoicing, emailInvoicing, onClose,
  onStartJob, onEndJob, onOpenTimerManage, onOpenManualDuration,
  onOpenEdit, onOpenCondition, onOpenPhotos, onOpenComplete,
  onInvoice, onSendInvoice, onDeleteBooking, onResetTimer,
}) {
  const [confirmingReset, setConfirmingReset] = useState(false)
  useEffect(() => { if (booking) setConfirmingReset(false) }, [booking?.id])

  if (!booking) return null

  const timerRunning = !!booking.job_started_at && !booking.job_ended_at
  const timerEnded   = !!booking.job_started_at && !!booking.job_ended_at
  const manualDur    = !booking.job_started_at && !!booking.job_duration_minutes
  const anyTimerData = timerRunning || timerEnded || manualDur
  const noTimerAtAll = !booking.job_started_at && !booking.job_duration_minutes
  const svcName      = bookingServiceNames(booking, services)

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative rounded-t-2xl border-t border-white/10 bg-[#0f1117]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{booking.client}</p>
            <p className="text-xs text-slate-500 truncate">{svcName}</p>
          </div>
          <button onClick={onClose} className="ml-4 shrink-0 rounded-lg p-1.5 text-slate-500 hover:text-white transition-colors">
            <X size={16} />
          </button>
        </div>
        <div className="max-h-[65vh] overflow-y-auto pb-8">
          {booking.status !== 'completed' && noTimerAtAll && (
            <SheetAction icon={Play} label="Start job timer" color="text-emerald-400"
              onClick={() => { onStartJob(booking.id); onClose() }} />
          )}
          {noTimerAtAll && (
            <SheetAction icon={Clock} label="Log duration manually" color="text-blue-400"
              onClick={() => { onOpenManualDuration(booking); onClose() }} />
          )}
          {timerRunning && booking.status !== 'completed' && (
            <SheetAction icon={Square} label="Stop job timer" color="text-red-400"
              onClick={() => { onEndJob(booking.id); onClose() }} />
          )}
          {(timerRunning || timerEnded) && (
            <SheetAction icon={Pencil} label="Edit timer" color="text-slate-300"
              onClick={() => { onOpenTimerManage(booking); onClose() }} />
          )}
          {manualDur && (
            <SheetAction icon={Pencil} label="Edit logged duration" color="text-slate-300"
              onClick={() => { onOpenManualDuration(booking); onClose() }} />
          )}
          {anyTimerData && !confirmingReset && (
            <SheetAction icon={RotateCcw} label="Reset timer" color="text-red-400"
              onClick={() => setConfirmingReset(true)} />
          )}
          {anyTimerData && confirmingReset && (
            <div className="px-5 py-3 space-y-2.5">
              <p className="text-xs text-slate-400">Are you sure? This will clear the job timer.</p>
              <div className="flex gap-2">
                <button onClick={() => setConfirmingReset(false)}
                  className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors">
                  Keep
                </button>
                <button onClick={() => { onResetTimer(booking.id); onClose() }}
                  className="flex-1 rounded-lg border border-red-500/20 bg-red-500/10 py-2 text-xs font-medium text-red-400 hover:bg-red-500/20 transition-colors">
                  Clear timer
                </button>
              </div>
            </div>
          )}
          <div className="mx-5 my-1 border-t border-white/5" />
          <SheetAction icon={Pencil} label="Edit booking" color="text-slate-300"
            onClick={() => { onOpenEdit(booking); onClose() }} />
          <SheetAction icon={ClipboardList}
            label={conditionReportIds.has(booking.id) ? 'View condition report' : 'Add condition report'}
            color={conditionReportIds.has(booking.id) ? 'text-emerald-400' : 'text-slate-300'}
            onClick={() => { onOpenCondition(booking); onClose() }} />
          <SheetAction icon={Camera} label="View photos" color="text-sky-400"
            onClick={() => { onOpenPhotos(booking); onClose() }} />
          {booking.status !== 'completed' && (
            <SheetAction icon={CheckCircle2} label="Mark as complete" color="text-emerald-400"
              onClick={() => { onOpenComplete(booking); onClose() }} />
          )}
          <SheetAction icon={FileDown} label="Download invoice PDF" color="text-blue-400"
            loading={invoicing.has(booking.id)} onClick={() => { onInvoice(booking); onClose() }} />
          <SheetAction icon={Send} label="Send invoice email" color="text-violet-400"
            loading={emailInvoicing.has(booking.id)} onClick={() => { onSendInvoice(booking); onClose() }} />
          <div className="mx-5 my-1 border-t border-white/5" />
          <SheetAction icon={Trash2} label="Delete booking" color="text-red-400"
            onClick={() => { onDeleteBooking(booking.id); onClose() }} />
        </div>
      </div>
    </div>,
    document.body,
  )
}

function CompleteWithTipModal({ booking, services, onConfirm, onCancel }) {
  const [tip, setTip] = useState('')
  useEffect(() => { if (booking) setTip('') }, [booking])
  if (!booking) return null
  const svcName = bookingServiceNames(booking, services)
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-[#0f1117] p-6 shadow-2xl">
        <h2 className="text-base font-semibold text-white">Mark as Complete</h2>
        <p className="mt-0.5 text-sm text-slate-400 truncate">{booking.client} · {svcName}</p>
        <div className="mt-5">
          <label className="block text-xs font-medium text-slate-400 mb-1.5">
            Add a tip? <span className="text-slate-600">(optional)</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500">$</span>
            <input
              type="number" min="0" step="0.01"
              value={tip}
              onChange={e => setTip(e.target.value)}
              placeholder="0.00"
              autoFocus
              className="w-full rounded-lg border border-white/10 bg-white/5 pl-7 pr-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>
        <div className="mt-5 flex gap-2.5">
          <button onClick={onCancel}
            className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 transition-colors">
            Cancel
          </button>
          <button onClick={() => onConfirm(0)}
            className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 transition-colors">
            No Tip
          </button>
          <button onClick={() => onConfirm(Math.max(0, parseFloat(tip) || 0))}
            className="flex-1 rounded-lg bg-gradient-to-r from-emerald-600 to-green-600 py-2.5 text-sm font-semibold text-white hover:from-emerald-500 hover:to-green-500 transition-all shadow-lg shadow-emerald-500/20">
            Complete
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function initials(name) {
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
}

function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function formatTime(t) {
  const [h, m] = t.split(':').map(Number)
  const period  = h < 12 ? 'AM' : 'PM'
  const display = h === 0 ? 12 : h > 12 ? h - 12 : h
  return `${display}:${String(m).padStart(2, '0')} ${period}`
}

function StatusBadge({ status, onClick }) {
  const s = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending
  return (
    <button
      onClick={onClick}
      title="Click to advance status"
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium transition-all hover:opacity-70 ${s.bg} ${s.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </button>
  )
}

function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      <td className="px-5 py-3.5"><div className="flex items-center gap-2.5"><div className="h-7 w-7 rounded-full bg-white/5" /><div className="h-3 w-24 rounded-full bg-white/5" /></div></td>
      <td className="px-5 py-3.5"><div className="h-3 w-28 rounded-full bg-white/5" /></td>
      <td className="px-5 py-3.5"><div className="h-3 w-16 rounded-full bg-white/5" /></td>
      <td className="px-5 py-3.5"><div className="h-3 w-16 rounded-full bg-white/5" /></td>
      <td className="px-5 py-3.5"><div className="h-5 w-20 rounded-full bg-white/5" /></td>
      <td className="px-5 py-3.5 text-right"><div className="ml-auto h-3 w-10 rounded-full bg-white/5" /></td>
      <td className="pr-4" />
    </tr>
  )
}

function Th({ children, right }) {
  return (
    <th className={`px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 ${right ? 'text-right' : 'text-left'}`}>
      {children}
    </th>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function Bookings() {
  const { user, plan } = useAuth()
  const { services } = useServices()
  const queryClient = useQueryClient()

  const { data, isLoading: loading, isError: fetchError, refetch } = useQuery({
    queryKey: ['bookings-page', user?.id],
    queryFn:  () => fetchBookingsPage(user.id),
    enabled:  !!user,
  })
  const bookings           = data?.bookings           ?? []
  const clients            = data?.clients            ?? []
  const photosByBooking    = data?.photosByBooking    ?? {}
  const conditionReportIds = data?.conditionReportIds ?? new Set()
  const blockedRanges      = data?.blockedRanges      ?? []
  const employees          = data?.employees          ?? []

  const [formOpen,       setFormOpen]       = useState(false)
  const [editingBooking, setEditingBooking] = useState(null)
  const [upgradeReason,  setUpgradeReason]  = useState(null)

  const openNewBookingForm = () => {
    if (isCountLimitReached(plan, 'bookings', bookings.length)) {
      setUpgradeReason('bookings')
    } else {
      setFormOpen(true)
    }
  }

  const openConditionReportGated = (booking) => {
    if (isProFeatureGated(plan, 'conditionReports')) { setUpgradeReason('conditionReports'); return }
    setConditionReportBooking(booking)
  }

  const openPhotosGated = (booking) => {
    if (isProFeatureGated(plan, 'jobPhotos')) { setUpgradeReason('jobPhotos'); return }
    setPhotosBooking(booking)
  }
  const [view,           setView]           = useState('list')
  const [query,          setQuery]          = useState('')
  const [filterTab,      setFilterTab]      = useState('upcoming')
  const [invoicing,      setInvoicing]      = useState(new Set())
  const [emailInvoicing, setEmailInvoicing] = useState(new Set())
  const [toasts,         setToasts]         = useState([])
  const [photosBooking,          setPhotosBooking]          = useState(null)
  const [lightbox,               setLightbox]               = useState(null)
  const [conditionReportBooking, setConditionReportBooking] = useState(null)
  const [completingBooking,      setCompletingBooking]      = useState(null)
  const [timerManageBooking,     setTimerManageBooking]     = useState(null)
  const [manualDurationBooking,  setManualDurationBooking]  = useState(null)
  const [mobileActionsBooking,   setMobileActionsBooking]   = useState(null)

  // Helpers for updating the cache
  const setBookings = (updater) => queryClient.setQueryData(
    ['bookings-page', user.id],
    prev => prev ? { ...prev, bookings: typeof updater === 'function' ? updater(prev.bookings) : updater } : prev,
  )
  const setPhotosByBooking = (updater) => queryClient.setQueryData(
    ['bookings-page', user.id],
    prev => {
      if (!prev) return prev
      const next = typeof updater === 'function' ? updater(prev.photosByBooking) : updater
      return { ...prev, photosByBooking: next }
    },
  )
  const setConditionReportIds = (updater) => queryClient.setQueryData(
    ['bookings-page', user.id],
    prev => {
      if (!prev) return prev
      const next = typeof updater === 'function' ? updater(prev.conditionReportIds) : updater
      return { ...prev, conditionReportIds: next }
    },
  )

  const durationStats = useMemo(() => {
    const withDuration = bookings.filter(b => b.job_duration_minutes > 0)
    if (withDuration.length === 0) return []
    const byService = {}
    for (const b of withDuration) {
      const name = resolveServiceName(b.serviceId, services)
      if (!byService[name]) byService[name] = []
      byService[name].push(b.job_duration_minutes)
    }
    return Object.entries(byService)
      .map(([name, durations]) => ({
        name,
        avg:   Math.round(durations.reduce((s, d) => s + d, 0) / durations.length),
        count: durations.length,
      }))
      .sort((a, b) => b.count - a.count)
  }, [bookings, services])

  const handlePhotosChange = (bookingId, updatedPhotos) => {
    setPhotosByBooking(prev => ({ ...prev, [bookingId]: updatedPhotos }))
  }

  const handleConditionPhotosChange = (bookingId, newConditionPhotos) => {
    setPhotosByBooking(prev => {
      const existing   = prev[bookingId] ?? []
      const nonCondition = existing.filter(p => p.photo_type !== 'condition')
      return { ...prev, [bookingId]: [...nonCondition, ...newConditionPhotos] }
    })
  }

  const addToast = (message, type = 'success') => {
    const id = Date.now()
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }

  const sendReviewRequest = async (booking) => {
    if (!booking.client_id) return
    const [clientRes, profileRes] = await Promise.all([
      supabase.from('clients').select('name, email').eq('id', booking.client_id).maybeSingle(),
      supabase.from('profiles').select('business_name, full_name, google_review_url').eq('id', user.id).maybeSingle(),
    ])
    const clientEmail = clientRes.data?.email
    const reviewUrl   = profileRes.data?.google_review_url
    if (!clientEmail || !reviewUrl) return
    const businessName    = profileRes.data?.business_name || profileRes.data?.full_name || 'Your detailer'
    const clientFirstName = (clientRes.data?.name ?? '').split(' ')[0] || 'there'
    const { error } = await supabase.functions.invoke('send-review-request', {
      body: { clientEmail, clientFirstName, businessName, googleReviewUrl: reviewUrl },
    })
    if (error) {
      console.error('[Bookings] review request failed:', error)
    } else {
      addToast(`Review request sent to ${clientEmail}`)
    }
  }

  const markComplete = async (id, tipAmount = 0) => {
    const prev = bookings.find(b => b.id === id)
    if (!prev || prev.status === 'completed') return
    setBookings(bs => bs.map(b => b.id === id ? { ...b, status: 'completed', tip: tipAmount } : b))
    const { error } = await supabase.from('bookings')
      .update({ status: 'completed', tip: tipAmount })
      .eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Bookings] mark complete failed:', error)
      setBookings(bs => bs.map(b => b.id === id ? { ...b, status: prev.status, tip: prev.tip } : b))
      return
    }
    if (prev.client_id) {
      sendReviewRequest(prev).catch(err => console.error('[Bookings] review request error:', err))
    }
    queryClient.invalidateQueries({ queryKey: ['dashboard', user.id] })
  }

  const startJob = async (id) => {
    const startedAt = new Date().toISOString()
    setBookings(bs => bs.map(b => b.id === id ? { ...b, job_started_at: startedAt, job_ended_at: null, job_duration_minutes: null } : b))
    const { error } = await supabase.from('bookings')
      .update({ job_started_at: startedAt, job_ended_at: null, job_duration_minutes: null })
      .eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Bookings] start job failed:', error)
      setBookings(bs => bs.map(b => b.id === id ? { ...b, job_started_at: null, job_ended_at: null } : b))
    }
  }

  const endJob = async (id) => {
    const bk = bookings.find(b => b.id === id)
    if (!bk?.job_started_at) return
    const endedAt         = new Date().toISOString()
    const startMs         = parseTimestamp(bk.job_started_at)
    const durationMinutes = Math.max(1, Math.round((Date.now() - startMs) / 60000))
    setBookings(bs => bs.map(b => b.id === id ? { ...b, job_ended_at: endedAt, job_duration_minutes: durationMinutes } : b))
    const { error } = await supabase.from('bookings')
      .update({ job_ended_at: endedAt, job_duration_minutes: durationMinutes })
      .eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Bookings] end job failed:', error)
      setBookings(bs => bs.map(b => b.id === id ? { ...b, job_ended_at: null, job_duration_minutes: null } : b))
    }
  }

  const editTimer = async (id, startIso, endIso, durationMinutes) => {
    setBookings(bs => bs.map(b => b.id === id ? {
      ...b, job_started_at: startIso, job_ended_at: endIso, job_duration_minutes: endIso ? durationMinutes : null,
    } : b))
    const { error } = await supabase.from('bookings')
      .update({ job_started_at: startIso, job_ended_at: endIso, job_duration_minutes: endIso ? durationMinutes : null })
      .eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Bookings] edit timer failed:', error)
      queryClient.invalidateQueries({ queryKey: ['bookings-page', user.id] })
    }
  }

  const resetTimer = async (id) => {
    setBookings(bs => bs.map(b => b.id === id ? {
      ...b, job_started_at: null, job_ended_at: null, job_duration_minutes: null,
    } : b))
    const { error } = await supabase.from('bookings')
      .update({ job_started_at: null, job_ended_at: null, job_duration_minutes: null })
      .eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Bookings] reset timer failed:', error)
      queryClient.invalidateQueries({ queryKey: ['bookings-page', user.id] })
    }
  }

  const logManualDuration = async (id, minutes) => {
    setBookings(bs => bs.map(b => b.id === id ? { ...b, job_duration_minutes: minutes } : b))
    const { error } = await supabase.from('bookings')
      .update({ job_duration_minutes: minutes })
      .eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Bookings] log duration failed:', error)
      queryClient.invalidateQueries({ queryKey: ['bookings-page', user.id] })
    }
  }

  const tabFiltered = filterTab === 'upcoming'
    ? bookings.filter(b => b.status !== 'completed')
    : filterTab === 'completed'
    ? bookings.filter(b => b.status === 'completed')
    : bookings

  const filtered = query.trim()
    ? tabFiltered.filter(b => (b.client ?? '').toLowerCase().includes(query?.toLowerCase() ?? ''))
    : tabFiltered

  const sorted = [...filtered].sort((a, b) =>
    a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date),
  )

  const handleSave = (data) => {
    if (data.id) updateBooking(data)
    else addBooking(data)
  }

  const updateBooking = async (data) => {
    setBookings(prev => prev.map(b => b.id === data.id ? {
      ...b,
      serviceId:           data.serviceId,
      vehicles_services:   data.vehiclesServices ?? b.vehicles_services,
      date:                data.date,
      time:                data.time?.slice(0, 5) ?? data.time,
      status:              data.status,
      price:               data.price,
      notes:               data.notes,
      assignedEmployeeIds: data.employeeIds ?? [],
      empHours:            data.empHours ?? {},
    } : b))
    const { error } = await supabase
      .from('bookings')
      .update({
        service:           data.serviceId,
        vehicles_services: data.vehiclesServices ?? null,
        date:              data.date,
        time:              data.time,
        status:            data.status,
        price:             data.price,
        notes:             data.notes,
        custom_items:      data.customItems ?? [],
      })
      .eq('id', data.id)
    if (error) { console.error('[Bookings] update failed:', error); return }

    // Replace employee assignments (with hours)
    await supabase.from('booking_employees').delete().eq('booking_id', data.id).eq('user_id', user.id)
    if (data.employeeIds?.length > 0) {
      await supabase.from('booking_employees').insert(
        data.employeeIds.map(empId => ({
          booking_id:   data.id,
          employee_id:  empId,
          user_id:      user.id,
          hours_worked: data.empHours?.[empId] ?? null,
        }))
      )
    }
  }

  const addBooking = async (data) => {
    const tempId     = `temp-${Date.now()}`
    const optimistic = { id: tempId, ...data, assignedEmployeeIds: data.employeeIds ?? [], empHours: data.empHours ?? {} }
    setBookings(prev => [...prev, optimistic])

    const { data: row, error } = await supabase
      .from('bookings')
      .insert({
        user_id:           user.id,
        client_id:         data.client_id || null,
        service:           data.serviceId,
        vehicles_services: data.vehiclesServices ?? null,
        date:              data.date,
        time:              data.time,
        notes:             data.notes || null,
        status:            data.status,
        price:             data.price,
        custom_items:      data.customItems ?? [],
      })
      .select('id, user_id, client_id, vehicle_id, service, date, time, status, price, tip, notes, custom_items, created_at, vehicles_services, job_started_at, job_ended_at, job_duration_minutes, clients(name)')
      .single()

    if (error) {
      console.error('[Bookings] insert failed:', error)
      setBookings(prev => prev.filter(b => b.id !== tempId))
      return
    }
    // Save employee assignments (with hours)
    if (data.employeeIds?.length > 0) {
      await supabase.from('booking_employees').insert(
        data.employeeIds.map(empId => ({
          booking_id:   row.id,
          employee_id:  empId,
          user_id:      user.id,
          hours_worked: data.empHours?.[empId] ?? null,
        }))
      )
    }

    setBookings(prev => prev.map(b => b.id === tempId
      ? { ...normalize(row), assignedEmployeeIds: data.employeeIds ?? [], empHours: data.empHours ?? {} }
      : b,
    ))
    queryClient.invalidateQueries({ queryKey: ['dashboard', user.id] })

    // Fire-and-forget: add to Google Calendar if connected
    const gcalTokenData = getStoredToken(user.id)
    if (gcalTokenData) {
      const client  = clients.find(c => c.id === data.client_id)
      const address = [client?.address, client?.city, client?.state, client?.zip].filter(Boolean).join(', ')
      createCalendarEvent({
        accessToken: gcalTokenData.access_token,
        booking:     { date: data.date, time: data.time, notes: data.notes },
        clientName:  row.clients?.name ?? data.client ?? '',
        serviceName: resolveServiceName(data.serviceId, services),
        address,
      }).catch(err => console.warn('[Calendar] event not created:', err.message))
    }
  }

  const deleteBooking = async (id) => {
    setBookings(prev => prev.filter(b => b.id !== id))
    const { error } = await supabase.from('bookings').delete().eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Bookings] delete failed:', error)
      queryClient.invalidateQueries({ queryKey: ['bookings-page', user.id] })
    }
    queryClient.invalidateQueries({ queryKey: ['dashboard', user.id] })
  }

  const cycleStatus = async (id) => {
    const bk   = bookings.find(b => b.id === id)
    if (!bk) return
    const next = STATUS_CYCLE[bk.status]
    setBookings(prev => prev.map(b => b.id === id ? { ...b, status: next } : b))
    const { error } = await supabase.from('bookings').update({ status: next }).eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Bookings] status update failed:', error)
      setBookings(prev => prev.map(b => b.id === id ? { ...b, status: bk.status } : b))
    }
  }

  const handleInvoice = async (booking) => {
    setInvoicing(prev => new Set(prev).add(booking.id))
    try {
      const [clientRes, vehicleRes, profileRes] = await Promise.all([
        booking.client_id
          ? supabase.from('clients').select('name, email, phone').eq('id', booking.client_id).maybeSingle()
          : Promise.resolve({ data: null }),
        booking.client_id
          ? supabase.from('vehicles').select('make, model, year, color, license_plate').eq('client_id', booking.client_id).limit(1).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.from('profiles').select('full_name, business_name, phone').eq('id', user.id).maybeSingle(),
      ])
      if (clientRes.error)  console.error('[Invoice] client fetch failed:', clientRes.error)
      if (vehicleRes.error) console.error('[Invoice] vehicle fetch failed:', vehicleRes.error)
      if (profileRes.error) console.error('[Invoice] profile fetch failed:', profileRes.error)

      generateInvoice({
        booking,
        client:          clientRes.data,
        vehicle:         vehicleRes.data,
        vehiclesServices: booking.vehicles_services,
        profile:         profileRes.data,
        userEmail:       user.email,
        services,
      })
    } catch (err) {
      console.error('[Invoice] generation failed:', err)
    } finally {
      setInvoicing(prev => { const s = new Set(prev); s.delete(booking.id); return s })
    }
  }

  const handleSendInvoiceEmail = async (booking) => {
    if (!booking.client_id) {
      alert('This booking has no linked client.')
      return
    }
    setEmailInvoicing(prev => new Set(prev).add(booking.id))
    try {
      const [clientRes, vehicleRes, profileRes] = await Promise.all([
        supabase.from('clients').select('name, email, phone').eq('id', booking.client_id).maybeSingle(),
        supabase.from('vehicles').select('make, model, year, color, license_plate').eq('client_id', booking.client_id).limit(1).maybeSingle(),
        supabase.from('profiles').select('full_name, business_name, phone').eq('id', user.id).maybeSingle(),
      ])

      if (!clientRes.data?.email) {
        alert('This client has no email address on file. Add one in the Clients page first.')
        return
      }

      const { error } = await supabase.functions.invoke('send-invoice', {
        body: {
          booking,
          client:    clientRes.data,
          vehicle:   vehicleRes.data,
          profile:   profileRes.data,
          userEmail: user.email,
        },
      })

      if (error) {
        console.error('[Bookings] send-invoice failed:', error)
        alert('Failed to send invoice email. Please try again.')
      }
    } catch (err) {
      console.error('[Bookings] send-invoice error:', err)
      alert('Failed to send invoice email. Please try again.')
    } finally {
      setEmailInvoicing(prev => { const s = new Set(prev); s.delete(booking.id); return s })
    }
  }

  const sendInvoiceEmailGated = (booking) => {
    if (isProFeatureGated(plan, 'emailInvoices')) { setUpgradeReason('emailInvoices'); return }
    handleSendInvoiceEmail(booking)
  }

  return (
    <>
      <div className="space-y-5">
        {fetchError && (
          <FetchError onRetry={refetch} />
        )}
        {/* Toolbar */}
        <div className="space-y-2 md:space-y-0">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search by client name…"
                className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
              />
            </div>
            <button
              onClick={openNewBookingForm}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20"
            >
              <Plus size={15} />
              <span className="hidden sm:inline">New Booking</span>
              <span className="sm:hidden">New</span>
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex rounded-lg border border-white/10 bg-white/5 p-0.5">
              {[['upcoming', 'Upcoming'], ['completed', 'Completed'], ['all', 'All']].map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setFilterTab(val)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    filterTab === val ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex rounded-lg border border-white/10 bg-white/5 p-0.5">
              <ViewBtn active={view === 'list'}     onClick={() => setView('list')}>
                <List size={14} /><span>List</span>
              </ViewBtn>
              <ViewBtn active={view === 'calendar'} onClick={() => setView('calendar')}>
                <CalendarDays size={14} /><span>Week</span>
              </ViewBtn>
            </div>
          </div>
        </div>

        {/* Avg duration stats */}
        {durationStats.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            <span className="shrink-0 text-xs text-slate-600 flex items-center gap-1"><Clock size={11} /> Avg:</span>
            {durationStats.map(({ name, avg, count }) => (
              <span key={name} className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-slate-400 whitespace-nowrap">
                {name}
                <span className="font-semibold text-slate-300">{formatDuration(avg)}</span>
                <span className="text-slate-600">×{count}</span>
              </span>
            ))}
          </div>
        )}

        {/* List view */}
        {view === 'list' && (
          loading || sorted.length > 0 ? (
            <>
              {/* Desktop table */}
              <div className="hidden md:block rounded-2xl border border-white/10 bg-dark-surface overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/5 bg-white/[0.02]">
                      <Th>Client</Th>
                      <Th>Service</Th>
                      <Th>Date</Th>
                      <Th>Time</Th>
                      <Th>Status</Th>
                      <Th right>Price</Th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {loading
                      ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} />)
                      : sorted.map(b => (
                        <Fragment key={b.id}>
                        <tr className="group hover:bg-white/[0.025] transition-colors">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-xs font-bold text-slate-300">
                                {initials(b.client)}
                              </div>
                              <span className="font-medium text-white whitespace-nowrap">{b.client}</span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-slate-400">
                            <div className="space-y-1">
                              <ServiceCell booking={b} services={services} />
                              <EmployeeChip booking={b} employees={employees} />
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-slate-400 whitespace-nowrap">{formatDate(b.date)}</td>
                          <td className="px-5 py-3.5 text-slate-400 whitespace-nowrap">{formatTime(b.time)}</td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status={b.status} onClick={() => cycleStatus(b.id)} />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <p className="font-semibold text-white">${b.price}</p>
                            {b.tip > 0 && <p className="text-xs text-emerald-400">+${b.tip} tip</p>}
                          </td>
                          <td className="pr-2">
                            <div className="flex items-center justify-end gap-1">
                              {/* Timer state machine — always visible */}
                              {b.status !== 'completed' && !b.job_started_at && !b.job_duration_minutes && (
                                <>
                                  <button onClick={() => startJob(b.id)} title="Start job timer"
                                    className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-slate-500 hover:text-emerald-400 hover:border-emerald-500/30 transition-colors">
                                    <Play size={9} /><span>Start</span>
                                  </button>
                                  <button onClick={() => setManualDurationBooking(b)} title="Log duration manually"
                                    className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-slate-500 hover:text-blue-400 hover:border-blue-500/30 transition-colors">
                                    <Clock size={9} /><span>Log</span>
                                  </button>
                                </>
                              )}
                              {b.job_started_at && !b.job_ended_at && (
                                <>
                                  <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-mono font-medium text-emerald-400">
                                    <Timer size={9} />
                                    <LiveTimer startedAt={b.job_started_at} />
                                  </span>
                                  <button onClick={() => endJob(b.id)} title="Stop timer"
                                    className="rounded-lg p-1.5 text-emerald-500 hover:bg-red-500/10 hover:text-red-400 transition-colors">
                                    <Square size={13} />
                                  </button>
                                  <button onClick={() => setTimerManageBooking(b)} title="Edit or reset timer"
                                    className="rounded-lg p-1.5 text-slate-600 hover:bg-white/10 hover:text-slate-400 transition-colors">
                                    <Pencil size={11} />
                                  </button>
                                </>
                              )}
                              {b.job_started_at && b.job_ended_at && (
                                <>
                                  <span className="flex items-center gap-1 text-xs text-slate-500">
                                    <Clock size={10} />
                                    {formatDuration(b.job_duration_minutes)}
                                  </span>
                                  <button onClick={() => setTimerManageBooking(b)} title="Edit or reset timer"
                                    className="rounded-lg p-1.5 text-slate-600 hover:bg-white/10 hover:text-slate-400 transition-colors">
                                    <Pencil size={11} />
                                  </button>
                                </>
                              )}
                              {!b.job_started_at && b.job_duration_minutes > 0 && (
                                <>
                                  <span className="flex items-center gap-1 text-xs text-slate-500">
                                    <Clock size={10} />
                                    {formatDuration(b.job_duration_minutes)}
                                  </span>
                                  <button onClick={() => setManualDurationBooking(b)} title="Edit duration"
                                    className="rounded-lg p-1.5 text-slate-600 hover:bg-white/10 hover:text-slate-400 transition-colors">
                                    <Pencil size={11} />
                                  </button>
                                </>
                              )}
                              {/* Hover-visible admin actions */}
                              <div className="invisible group-hover:visible flex items-center gap-1">
                                <button onClick={() => setEditingBooking(b)}
                                  className="rounded-lg p-1.5 text-slate-600 hover:bg-white/10 hover:text-white transition-colors" title="Edit booking">
                                  <Pencil size={14} />
                                </button>
                                <button onClick={() => openConditionReportGated(b)}
                                  className={`rounded-lg p-1.5 transition-colors ${conditionReportIds.has(b.id) ? 'text-emerald-500 hover:bg-emerald-500/10 hover:text-emerald-400' : 'text-slate-600 hover:bg-emerald-500/10 hover:text-emerald-400'}`}
                                  title={conditionReportIds.has(b.id) ? 'View condition report' : 'Add condition report'}>
                                  <ClipboardList size={14} />
                                </button>
                                <button onClick={() => openPhotosGated(b)}
                                  className="rounded-lg p-1.5 text-slate-600 hover:bg-sky-500/10 hover:text-sky-400 transition-colors" title="View photos">
                                  <Camera size={14} />
                                </button>
                                {b.status !== 'completed' && (
                                  <button onClick={() => setCompletingBooking(b)} title="Mark as complete"
                                    className="rounded-lg p-1.5 text-slate-600 hover:bg-emerald-500/10 hover:text-emerald-400 transition-colors">
                                    <CheckCircle2 size={14} />
                                  </button>
                                )}
                                <button onClick={() => handleInvoice(b)} disabled={invoicing.has(b.id)}
                                  className="rounded-lg p-1.5 text-slate-600 hover:bg-blue-500/10 hover:text-blue-400 transition-colors disabled:opacity-40" title="Download invoice PDF">
                                  <FileDown size={14} />
                                </button>
                                <button onClick={() => sendInvoiceEmailGated(b)} disabled={emailInvoicing.has(b.id)}
                                  className="rounded-lg p-1.5 text-slate-600 hover:bg-violet-500/10 hover:text-violet-400 transition-colors disabled:opacity-40" title="Send invoice email to client">
                                  <Send size={14} />
                                </button>
                                <button onClick={() => deleteBooking(b.id)}
                                  className="rounded-lg p-1.5 text-slate-600 hover:bg-red-500/10 hover:text-red-400 transition-colors" title="Delete booking">
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                        {/* Inline photo strip */}
                        {(photosByBooking[b.id] ?? []).length > 0 && (
                          <tr className="border-b border-white/5">
                            <td colSpan={7} className="px-5 pb-3 pt-0">
                              <div className="flex items-center gap-1.5 overflow-x-auto">
                                {(photosByBooking[b.id] ?? []).slice(0, 6).map((photo, i) => (
                                  <button
                                    key={photo.id}
                                    onClick={() => setLightbox({ photos: photosByBooking[b.id], index: i })}
                                    className="relative shrink-0 h-11 w-16 overflow-hidden rounded-lg border border-white/10 hover:border-white/30 transition-colors"
                                  >
                                    <img src={photo.src} alt="" className="h-full w-full object-cover" loading="lazy" />
                                    <span className={`absolute bottom-0.5 left-0.5 rounded px-1 text-[9px] font-bold leading-4 ${photo.photo_type === 'after' ? 'bg-emerald-500/80 text-white' : 'bg-blue-500/80 text-white'}`}>
                                      {photo.photo_type === 'after' ? 'A' : 'B'}
                                    </span>
                                  </button>
                                ))}
                                {(photosByBooking[b.id] ?? []).length > 6 && (
                                  <button
                                    onClick={() => openPhotosGated(b)}
                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-xs text-slate-500 hover:bg-white/10"
                                  >
                                    +{(photosByBooking[b.id] ?? []).length - 6}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                        </Fragment>
                      ))
                    }
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden space-y-2">
                {loading
                  ? Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="animate-pulse rounded-2xl border border-white/10 bg-dark-surface p-4 space-y-3">
                      <div className="flex justify-between">
                        <div className="h-3 w-28 rounded-full bg-white/5" />
                        <div className="h-5 w-16 rounded-full bg-white/5" />
                      </div>
                      <div className="h-2.5 w-40 rounded-full bg-white/5" />
                      <div className="flex justify-between">
                        <div className="h-2.5 w-24 rounded-full bg-white/5" />
                        <div className="h-4 w-12 rounded-full bg-white/5" />
                      </div>
                    </div>
                  ))
                  : sorted.map(b => (
                    <div key={b.id} className="rounded-2xl border border-white/10 bg-dark-surface p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-xs font-bold text-slate-300">
                            {initials(b.client)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">{b.client}</p>
                            <p className="text-xs text-slate-500">
                              <ServiceCell booking={b} services={services} />
                            </p>
                            {b.assignedEmployeeIds?.length > 0 && (
                              <div className="mt-1">
                                <EmployeeChip booking={b} employees={employees} />
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-semibold text-white">${b.price}</p>
                          {b.tip > 0 && <p className="text-xs text-emerald-400">+${b.tip} tip</p>}
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                        <CalendarDays size={11} />
                        <span>{formatDate(b.date)}, {formatTime(b.time)}</span>
                      </div>
                      {b.job_started_at && !b.job_ended_at && (
                        <div className="mt-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-mono font-medium text-emerald-400">
                            <Timer size={9} />
                            <LiveTimer startedAt={b.job_started_at} />
                          </span>
                        </div>
                      )}
                      {((b.job_started_at && b.job_ended_at) || (!b.job_started_at && b.job_duration_minutes > 0)) && (
                        <div className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
                          <Clock size={10} />
                          <span>{formatDuration(b.job_duration_minutes)}</span>
                        </div>
                      )}
                      <div className="mt-3 flex items-center justify-between">
                        <StatusBadge status={b.status} onClick={() => cycleStatus(b.id)} />
                        <button
                          onClick={() => setMobileActionsBooking(b)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-white/10 hover:text-white transition-colors"
                          title="Actions"
                        >
                          <MoreHorizontal size={18} />
                        </button>
                      </div>

                      {/* Inline photo strip (mobile) */}
                      {(photosByBooking[b.id] ?? []).length > 0 && (
                        <div className="mt-3 flex gap-1.5 overflow-x-auto border-t border-white/5 pt-3">
                          {(photosByBooking[b.id] ?? []).slice(0, 5).map((photo, i) => (
                            <button
                              key={photo.id}
                              onClick={() => setLightbox({ photos: photosByBooking[b.id], index: i })}
                              className="relative shrink-0 h-14 w-20 overflow-hidden rounded-lg border border-white/10"
                            >
                              <img src={photo.src} alt="" className="h-full w-full object-cover" loading="lazy" />
                              <span className={`absolute bottom-0.5 left-0.5 rounded px-1 text-[9px] font-bold leading-4 ${photo.photo_type === 'after' ? 'bg-emerald-500/80 text-white' : 'bg-blue-500/80 text-white'}`}>
                                {photo.photo_type === 'after' ? 'After' : 'Before'}
                              </span>
                            </button>
                          ))}
                          {(photosByBooking[b.id] ?? []).length > 5 && (
                            <button
                              onClick={() => openPhotosGated(b)}
                              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-xs text-slate-500"
                            >
                              +{(photosByBooking[b.id] ?? []).length - 5}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                }
              </div>
            </>
          ) : fetchError ? null : (
            <EmptyState query={query} onNew={openNewBookingForm} />
          )
        )}

        {/* Calendar view */}
        {view === 'calendar' && <WeekCalendar bookings={bookings} />}
      </div>

      <BookingSlideOver
        open={formOpen || editingBooking != null}
        onClose={() => { setFormOpen(false); setEditingBooking(null) }}
        onSave={handleSave}
        clients={clients}
        services={services}
        employees={employees}
        booking={editingBooking}
        blockedRanges={blockedRanges}
      />
      <JobPhotosModal booking={photosBooking} onClose={() => setPhotosBooking(null)} onPhotosChange={handlePhotosChange} />
      <ConditionReportModal
        booking={conditionReportBooking}
        onClose={() => setConditionReportBooking(null)}
        onReportSubmitted={(id) => setConditionReportIds(prev => new Set([...prev, id]))}
        onReportDeleted={(id) => setConditionReportIds(prev => { const s = new Set(prev); s.delete(id); return s })}
        onPhotosChange={handleConditionPhotosChange}
      />
      {lightbox && (
        <PhotoLightbox
          photos={lightbox.photos}
          index={lightbox.index}
          onClose={() => setLightbox(null)}
          onNavigate={i => setLightbox(l => ({ ...l, index: i }))}
        />
      )}

      <CompleteWithTipModal
        booking={completingBooking}
        services={services}
        onConfirm={async (tip) => { const bk = completingBooking; setCompletingBooking(null); await markComplete(bk.id, tip) }}
        onCancel={() => setCompletingBooking(null)}
      />
      <TimerManageModal
        booking={timerManageBooking}
        services={services}
        onSave={async (id, startIso, endIso, mins) => { setTimerManageBooking(null); await editTimer(id, startIso, endIso, mins) }}
        onReset={resetTimer}
        onClose={() => setTimerManageBooking(null)}
      />
      <ManualDurationModal
        booking={manualDurationBooking}
        services={services}
        onSave={async (id, mins) => { setManualDurationBooking(null); await logManualDuration(id, mins) }}
        onReset={resetTimer}
        onClose={() => setManualDurationBooking(null)}
      />
      <BookingActionsSheet
        booking={mobileActionsBooking}
        services={services}
        conditionReportIds={conditionReportIds}
        invoicing={invoicing}
        emailInvoicing={emailInvoicing}
        onClose={() => setMobileActionsBooking(null)}
        onStartJob={startJob}
        onEndJob={endJob}
        onOpenTimerManage={setTimerManageBooking}
        onOpenManualDuration={setManualDurationBooking}
        onOpenEdit={setEditingBooking}
        onOpenCondition={openConditionReportGated}
        onOpenPhotos={openPhotosGated}
        onOpenComplete={setCompletingBooking}
        onInvoice={handleInvoice}
        onSendInvoice={sendInvoiceEmailGated}
        onDeleteBooking={deleteBooking}
        onResetTimer={resetTimer}
      />
      <UpgradeModal reason={upgradeReason} onClose={() => setUpgradeReason(null)} />

      {/* Toast notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 items-center pointer-events-none">
          {toasts.map(t => (
            <div
              key={t.id}
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-md animate-fade-in-up whitespace-nowrap ${
                t.type === 'error'
                  ? 'border-red-500/20 bg-[#0f1117] text-red-300'
                  : 'border-emerald-500/20 bg-[#0f1117] text-emerald-300'
              }`}
            >
              {t.type === 'error'
                ? <AlertTriangle size={14} className="shrink-0 text-red-400" />
                : <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
              }
              {t.message}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function ServiceCell({ booking, services }) {
  const vs = booking.vehicles_services
  if (vs?.length > 1) {
    const first = resolveServiceName(vs[0].service_id, services)
    const extra = vs.length - 1
    return (
      <span>
        {first}
        <span className="ml-1.5 text-slate-500">+{extra} more</span>
      </span>
    )
  }
  if (vs?.length === 1) return <span>{resolveServiceName(vs[0].service_id, services)}</span>
  return <span>{resolveServiceName(booking.serviceId, services)}</span>
}

function EmployeeChip({ booking, employees }) {
  const ids = booking.assignedEmployeeIds
  if (!ids?.length) return null
  const names = ids.map(id => employees.find(e => e.id === id)?.name?.split(' ')[0] ?? '?').filter(Boolean)
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-teal-500/20 bg-teal-500/5 px-2 py-0.5 text-[10px] font-medium text-teal-400">
      <UserCheck size={9} />
      {names.slice(0, 2).join(', ')}{names.length > 2 ? ` +${names.length - 2}` : ''}
    </span>
  )
}

function ViewBtn({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
        active ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'
      }`}
    >
      {children}
    </button>
  )
}

function FetchError({ onRetry }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-red-500/20 bg-red-500/5 px-5 py-4">
      <div className="flex items-center gap-3">
        <AlertTriangle size={15} className="shrink-0 text-red-400" />
        <p className="text-sm text-red-300">Something went wrong loading your bookings.</p>
      </div>
      <button
        onClick={onRetry}
        className="flex shrink-0 items-center gap-1.5 ml-4 text-xs font-medium text-red-400 hover:text-red-300 transition-colors"
      >
        <RefreshCw size={12} />
        Try again
      </button>
    </div>
  )
}

function EmptyState({ query, onNew }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-dark-surface py-20 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
        <CalendarDays size={24} className="text-slate-500" />
      </div>
      <p className="mt-4 text-sm font-medium text-slate-300">
        {query ? 'No bookings match your search.' : 'No bookings yet.'}
      </p>
      <p className="mt-1 text-xs text-slate-500">
        {query ? 'Try a different search term.' : 'Schedule your first job to get started.'}
      </p>
      {!query && (
        <button
          onClick={onNew}
          className="mt-5 flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20"
        >
          <Plus size={14} />
          Schedule your first job
        </button>
      )}
    </div>
  )
}
