import { useState, useMemo } from 'react'
import { UserCheck, Search, Plus, Mail, Phone, Trash2, AlertTriangle, RefreshCw, DollarSign, Clock, ChevronDown, ChevronUp, Calendar } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import EmployeeSlideOver from '../components/employees/EmployeeSlideOver'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

async function fetchEmployees(userId) {
  const { data, error } = await supabase
    .from('employees')
    .select('*')
    .eq('user_id', userId)
    .order('name')
  if (error) throw new Error('Employees fetch failed')
  return data ?? []
}

async function fetchPayData(userId) {
  const { data, error } = await supabase
    .from('booking_employees')
    .select(`
      employee_id, hours_worked,
      employees(id, name, pay_type, pay_rate),
      bookings(id, date, price, clients(name))
    `)
    .eq('user_id', userId)
  if (error) {
    console.error('[PaySummary] fetch failed:', error)
    throw new Error(error.message ?? 'Pay data fetch failed')
  }
  return (data ?? []).filter(r => r.employees && r.bookings)
}

// ─── Period helpers ────────────────────────────────────────────────────────────
function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function getPeriodRange(period, customStart, customEnd) {
  const now = new Date()
  if (period === 'this_week') {
    const mon = new Date(now)
    mon.setDate(now.getDate() - ((now.getDay() + 6) % 7))
    const sun = new Date(mon); sun.setDate(mon.getDate() + 6)
    return [isoDate(mon), isoDate(sun)]          // Mon → Sun (full week)
  }
  if (period === 'last_week') {
    const mon = new Date(now)
    mon.setDate(now.getDate() - ((now.getDay() + 6) % 7) - 7)
    const sun = new Date(mon); sun.setDate(mon.getDate() + 6)
    return [isoDate(mon), isoDate(sun)]
  }
  if (period === 'this_month') {
    const first = new Date(now.getFullYear(), now.getMonth(), 1)
    const last  = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    return [isoDate(first), isoDate(last)]       // 1st → last day (full month)
  }
  if (period === 'last_month') {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const last  = new Date(now.getFullYear(), now.getMonth(), 0)
    return [isoDate(first), isoDate(last)]
  }
  if (period === 'last_30') {
    const d = new Date(now); d.setDate(now.getDate() - 30)
    return [isoDate(d), isoDate(now)]            // rolling 30-day window
  }
  return [customStart, customEnd]
}

function fmtDate(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function calcPay(row) {
  const emp = row.employees
  const bk  = row.bookings
  if (emp.pay_type === 'hourly') return (row.hours_worked ?? 0) * (emp.pay_rate ?? 0)
  return ((bk?.price ?? 0) * (emp.pay_rate ?? 0)) / 100
}

// ─── Pay Summary components ───────────────────────────────────────────────────
function EmployeePayCard({ empData }) {
  const [open, setOpen] = useState(false)
  const { emp, rows } = empData
  const totalPay   = rows.reduce((s, r) => s + calcPay(r), 0)
  const totalHours = emp.pay_type === 'hourly'
    ? rows.reduce((s, r) => s + (r.hours_worked ?? 0), 0)
    : null
  const missingHours = emp.pay_type === 'hourly' && rows.some(r => !r.hours_worked)

  return (
    <div className="rounded-card border border-line bg-surface overflow-hidden">
      {/* Summary row */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-4 px-5 py-4 hover:bg-canvas transition-colors"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white shadow">
          {emp.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0 text-left">
          <p className="text-sm font-semibold text-ink truncate">{emp.name}</p>
          <p className="text-xs text-muted">
            {emp.pay_type === 'hourly'
              ? `$${emp.pay_rate}/hr · ${rows.length} job${rows.length !== 1 ? 's' : ''}`
              : `${emp.pay_rate}% commission · ${rows.length} job${rows.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        <div className="shrink-0 text-right mr-2">
          {totalHours != null && (
            <p className="text-xs text-muted mb-0.5">
              <span className="font-medium text-ink">{totalHours.toFixed(1)}h</span>
              {missingHours && <span className="ml-1 text-warn">*</span>}
            </p>
          )}
          <p className="text-base font-bold text-accent">${totalPay.toFixed(2)}</p>
        </div>
        {open ? <ChevronUp size={14} className="shrink-0 text-muted" /> : <ChevronDown size={14} className="shrink-0 text-muted" />}
      </button>

      {/* Job breakdown */}
      {open && (
        <div className="border-t border-line">
          {rows.map((row, i) => {
            const bk  = row.bookings
            const pay = calcPay(row)
            return (
              <div key={i} className="flex items-center gap-3 px-5 py-3 border-b border-line last:border-0">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-ink">{bk.clients?.name ?? '—'}</p>
                  <p className="text-xs text-muted">{fmtDate(bk.date)}</p>
                </div>
                {emp.pay_type === 'hourly' ? (
                  <span className="text-xs text-muted shrink-0">
                    {row.hours_worked != null
                      ? <span className="text-ink-2">{row.hours_worked}h</span>
                      : <span className="text-warn">no hours</span>}
                  </span>
                ) : (
                  <span className="text-xs text-muted shrink-0">${(bk.price ?? 0).toFixed(0)}</span>
                )}
                <span className="text-xs font-semibold text-ink w-14 text-right shrink-0">${pay.toFixed(2)}</span>
              </div>
            )
          })}
          {missingHours && (
            <p className="px-5 py-2 text-xs text-warn">
              * Some jobs have no hours logged — those contribute $0 to hourly pay.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function initials(name = '') {
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
}

// ─── Employee card ─────────────────────────────────────────────────────────────
function EmployeeCard({ employee, onEdit, onDelete, onToggleActive }) {
  const payLabel = employee.pay_type === 'hourly'
    ? `$${employee.pay_rate}/hr`
    : `${employee.pay_rate}% commission`

  return (
    <div
      onClick={() => onEdit(employee)}
      className="group relative flex cursor-pointer flex-col rounded-card border border-line bg-surface p-5 transition-all hover:border-ink/20 hover:bg-canvas hover:shadow-xl"
    >
      {/* Delete button */}
      <button
        onClick={e => { e.stopPropagation(); onDelete(employee.id) }}
        title="Delete employee"
        className="invisible group-hover:visible absolute top-3 right-3 rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-bad transition-colors"
      >
        <Trash2 size={14} />
      </button>

      {/* Header row */}
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">
          {initials(employee.name)}
        </div>
        <div className="flex-1 min-w-0 pr-6">
          <p className="font-semibold text-ink truncate group-hover:text-accent transition-colors">
            {employee.name}
          </p>
          <p className="text-xs text-muted">{employee.role || 'No title set'}</p>
        </div>
      </div>

      {/* Contact */}
      <div className="mt-3.5 space-y-1.5">
        {employee.phone && (
          <div className="flex items-center gap-2 text-xs text-ink-2">
            <Phone size={11} className="shrink-0 text-muted" />
            <span>{employee.phone}</span>
          </div>
        )}
        {employee.email && (
          <div className="flex items-center gap-2 text-xs text-ink-2 truncate">
            <Mail size={11} className="shrink-0 text-muted" />
            <span className="truncate">{employee.email}</span>
          </div>
        )}
        {!employee.phone && !employee.email && (
          <p className="text-xs text-muted italic">No contact info</p>
        )}
      </div>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3.5">
        <span className="text-xs font-semibold text-ink">{payLabel}</span>
        <button
          onClick={e => { e.stopPropagation(); onToggleActive(employee) }}
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
            employee.active
              ? 'bg-green-50 text-ok hover:bg-green-100'
              : 'bg-canvas text-muted hover:bg-ink/5'
          }`}
        >
          {employee.active ? 'Active' : 'Inactive'}
        </button>
      </div>
    </div>
  )
}

// ─── Skeleton ──────────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="rounded-card border border-line bg-surface p-5 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-full bg-canvas" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-28 rounded-full bg-canvas" />
          <div className="h-3 w-16 rounded-full bg-canvas" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-32 rounded-full bg-canvas" />
        <div className="h-3 w-24 rounded-full bg-canvas" />
      </div>
      <div className="mt-4 border-t border-line pt-3.5 flex justify-between">
        <div className="h-3 w-16 rounded-full bg-canvas" />
        <div className="h-4 w-12 rounded-full bg-canvas" />
      </div>
    </div>
  )
}

// ─── Page ──────────────────────────────────────────────────────────────────────
export default function Employees() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState('team') // 'team' | 'pay'

  const { data: employees = [], isLoading: loading, isError: fetchError, refetch } = useQuery({
    queryKey: ['employees', user?.id],
    queryFn:  () => fetchEmployees(user.id),
    enabled:  !!user,
  })

  // Pay summary state
  const [period,      setPeriod]      = useState('this_month')
  const [customStart, setCustomStart] = useState('')
  const [customEnd,   setCustomEnd]   = useState('')

  const { data: payRows = [], isLoading: payLoading, isError: payError, refetch: payRefetch } = useQuery({
    queryKey: ['pay-summary', user?.id],
    queryFn:  () => fetchPayData(user.id),
    enabled:  !!user && activeTab === 'pay',
    staleTime: 30_000,
  })

  const paySummary = useMemo(() => {
    const [start, end] = getPeriodRange(period, customStart, customEnd)
    if (!start || !end) return { grouped: [], totalPay: 0 }
    const inRange = payRows.filter(r => r.bookings?.date >= start && r.bookings?.date <= end)
    const map = {}
    for (const row of inRange) {
      const emp = row.employees
      if (!map[emp.id]) map[emp.id] = { emp, rows: [] }
      map[emp.id].rows.push(row)
    }
    const grouped   = Object.values(map).sort((a, b) => a.emp.name.localeCompare(b.emp.name))
    const totalPay  = grouped.reduce((s, g) => s + g.rows.reduce((ss, r) => ss + calcPay(r), 0), 0)
    return { grouped, totalPay }
  }, [payRows, period, customStart, customEnd])

  const [formOpen,         setFormOpen]         = useState(false)
  const [editingEmployee,  setEditingEmployee]  = useState(null)
  const [query,            setQuery]            = useState('')
  const [showInactive,     setShowInactive]     = useState(false)

  const setEmployees = (updater) => queryClient.setQueryData(
    ['employees', user.id],
    prev => (typeof updater === 'function' ? updater(prev ?? []) : updater),
  )

  const filtered = (showInactive ? employees : employees.filter(e => e.active))
    .filter(e => !query.trim() || (e.name ?? '').toLowerCase().includes(query.toLowerCase()))

  const saveEmployee = async (data) => {
    if (data.id) {
      const { error } = await supabase
        .from('employees')
        .update({ name: data.name, phone: data.phone, email: data.email, role: data.role, pay_type: data.pay_type, pay_rate: data.pay_rate, active: data.active })
        .eq('id', data.id)
        .eq('user_id', user.id)
      if (error) { console.error('[Employees] update failed:', error); return }
      setEmployees(prev => prev.map(e => e.id === data.id ? { ...e, ...data } : e))
      setEditingEmployee(null)
    } else {
      const { data: row, error } = await supabase
        .from('employees')
        .insert({ user_id: user.id, name: data.name, phone: data.phone, email: data.email, role: data.role, pay_type: data.pay_type, pay_rate: data.pay_rate, active: data.active })
        .select()
        .single()
      if (error || !row) { console.error('[Employees] insert failed:', error); return }
      setEmployees(prev => [...prev, row].sort((a, b) => a.name.localeCompare(b.name)))
      setFormOpen(false)
    }
  }

  const deleteEmployee = async (id) => {
    setEmployees(prev => prev.filter(e => e.id !== id))
    const { error } = await supabase.from('employees').delete().eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Employees] delete failed:', error)
      queryClient.invalidateQueries({ queryKey: ['employees', user.id] })
    }
  }

  const toggleActive = async (employee) => {
    const next = !employee.active
    setEmployees(prev => prev.map(e => e.id === employee.id ? { ...e, active: next } : e))
    await supabase.from('employees').update({ active: next }).eq('id', employee.id).eq('user_id', user.id)
  }

  const activeCount   = employees.filter(e => e.active).length
  const inactiveCount = employees.filter(e => !e.active).length

  return (
    <>
      <div className="space-y-5">
        {fetchError && (
          <div className="flex items-center justify-between rounded-card border border-red-200 bg-red-50 px-5 py-4">
            <div className="flex items-center gap-3">
              <AlertTriangle size={15} className="shrink-0 text-bad" />
              <p className="text-sm text-bad">Failed to load employees.</p>
            </div>
            <button onClick={refetch} className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs text-bad hover:bg-red-50 transition-colors">
              <RefreshCw size={12} />Retry
            </button>
          </div>
        )}

        {/* Tab bar */}
        <div className="flex items-center gap-1 rounded-xl border border-line bg-canvas p-1 w-fit">
          {[
            { id: 'team', label: 'Team',        icon: UserCheck  },
            { id: 'pay',  label: 'Pay Summary', icon: DollarSign },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                activeTab === id
                  ? 'bg-ink/5 text-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>

        {/* ── PAY SUMMARY TAB ───────────────────────────────────────────────── */}
        {activeTab === 'pay' && (
          <div className="space-y-5">
            {/* Period selector */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2">
                <Calendar size={13} className="text-muted" />
                <select
                  value={period}
                  onChange={e => setPeriod(e.target.value)}
                  className="bg-transparent text-sm text-ink outline-none"
                >
                  <option value="this_week"   className="bg-surface">This Week</option>
                  <option value="last_week"   className="bg-surface">Last Week</option>
                  <option value="this_month"  className="bg-surface">This Month</option>
                  <option value="last_month"  className="bg-surface">Last Month</option>
                  <option value="last_30"     className="bg-surface">Last 30 Days</option>
                  <option value="custom"      className="bg-surface">Custom Range</option>
                </select>
              </div>
              {period === 'custom' && (
                <>
                  <input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)}
                    className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent" />
                  <span className="text-muted">→</span>
                  <input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)}
                    min={customStart}
                    className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent" />
                </>
              )}
              {period !== 'custom' && (
                <span className="text-xs text-muted">
                  {(() => { const [s, e] = getPeriodRange(period, '', ''); return `${fmtDate(s)} – ${fmtDate(e)}` })()}
                </span>
              )}
            </div>

            {payError && (
              <div className="rounded-card border border-red-200 bg-red-50 px-5 py-4 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <AlertTriangle size={15} className="shrink-0 text-bad" />
                    <p className="text-sm text-bad">Failed to load pay data.</p>
                  </div>
                  <button onClick={payRefetch} className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs text-bad hover:bg-red-50 transition-colors">
                    <RefreshCw size={12} />Retry
                  </button>
                </div>
                <p className="text-xs text-bad pl-6">
                  If you haven't yet, run <code className="font-mono">patch_phase2_hours.sql</code> in Supabase SQL Editor to add the hours_worked column.
                </p>
              </div>
            )}

            {payLoading && (
              <div className="space-y-3">
                {[1, 2].map(i => (
                  <div key={i} className="h-16 animate-pulse rounded-card border border-line bg-surface" />
                ))}
              </div>
            )}

            {!payLoading && !payError && paySummary.grouped.length === 0 && (
              <div className="flex flex-col items-center justify-center rounded-card border border-line bg-surface py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-canvas">
                  <DollarSign size={20} className="text-muted" />
                </div>
                <p className="mt-4 text-sm font-medium text-ink">No pay data for this period.</p>
                <p className="mt-1 text-xs text-muted">Assign employees to bookings and log their hours to see pay here.</p>
              </div>
            )}

            {!payLoading && paySummary.grouped.length > 0 && (
              <>
                {/* Total pay banner */}
                <div className="flex items-center justify-between rounded-card border border-accent/40 bg-accent-tint px-5 py-4">
                  <div className="flex items-center gap-2 text-sm text-accent">
                    <DollarSign size={14} />
                    <span>Total pay owed — {paySummary.grouped.length} employee{paySummary.grouped.length !== 1 ? 's' : ''}</span>
                  </div>
                  <span className="text-xl font-bold text-accent">${paySummary.totalPay.toFixed(2)}</span>
                </div>

                {/* Per-employee cards */}
                <div className="space-y-3">
                  {paySummary.grouped.map(g => (
                    <EmployeePayCard key={g.emp.id} empData={g} />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* ── TEAM TAB ─────────────────────────────────────────────────────── */}
        {activeTab === 'team' && (
        <div className="space-y-5">

        {/* Toolbar */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search employees…"
              className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder-muted outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
            />
          </div>
          {inactiveCount > 0 && (
            <button
              onClick={() => setShowInactive(v => !v)}
              className={`shrink-0 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
                showInactive
                  ? 'border-accent bg-accent-tint text-accent'
                  : 'border-line bg-canvas text-ink-2 hover:bg-ink/5'
              }`}
            >
              {showInactive ? 'Hiding inactive' : `Show inactive (${inactiveCount})`}
            </button>
          )}
          <button
            onClick={() => setFormOpen(true)}
            className="flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover transition-all"
          >
            <Plus size={15} />
            <span className="hidden sm:inline">Add Employee</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>

        {/* Summary row */}
        {!loading && employees.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="font-medium text-accent">{activeCount}</span> active
            {inactiveCount > 0 && <><span>·</span><span>{inactiveCount} inactive</span></>}
          </div>
        )}

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map(e => (
              <EmployeeCard
                key={e.id}
                employee={e}
                onEdit={emp => setEditingEmployee(emp)}
                onDelete={deleteEmployee}
                onToggleActive={toggleActive}
              />
            ))}
          </div>
        ) : !fetchError ? (
          <div className="flex flex-col items-center justify-center rounded-card border border-line bg-surface py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-card border border-line bg-canvas">
              <UserCheck size={24} className="text-muted" />
            </div>
            <p className="mt-4 text-sm font-medium text-ink">
              {query ? 'No employees match your search.' : 'No employees yet.'}
            </p>
            <p className="mt-1 text-xs text-muted">
              {query ? 'Try a different name.' : 'Add your first team member to get started.'}
            </p>
            {!query && (
              <button
                onClick={() => setFormOpen(true)}
                className="mt-5 flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover transition-all"
              >
                <Plus size={14} />
                Add your first employee
              </button>
            )}
          </div>
        ) : null}
        </div>
        )}

      </div>

      <EmployeeSlideOver
        open={formOpen || editingEmployee != null}
        onClose={() => { setFormOpen(false); setEditingEmployee(null) }}
        onSave={saveEmployee}
        employee={editingEmployee}
      />
    </>
  )
}
