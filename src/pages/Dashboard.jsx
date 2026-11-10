import { useEffect, useState } from 'react'
import { DollarSign, CalendarDays, FileText, Users, TrendingUp, ArrowUpRight, Zap, X, AlertTriangle, RefreshCw } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useServices } from '../contexts/ServicesContext'
import { resolveServiceName } from '../lib/resolveService'

// ─── Helpers ──────────────────────────────────────────────────────────────────
function todayISO() { return new Date().toISOString().split('T')[0] }
function firstOfMonthISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}
function nextMonthISO() {
  const d = new Date()
  const y = d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear()
  const m = d.getMonth() === 11 ? 1 : d.getMonth() + 2
  return `${y}-${String(m).padStart(2, '0')}-01`
}

async function fetchDashboard(userId) {
  const today      = todayISO()
  const monthStart = firstOfMonthISO()
  const monthEnd   = nextMonthISO()
  const [clients, bookings, estimates, revenue, upcoming, expenses, inventory] = await Promise.all([
    supabase.from('clients').select('*', { count: 'exact', head: true }).eq('user_id', userId),
    supabase.from('bookings').select('*', { count: 'exact', head: true }).eq('user_id', userId).gte('date', today).neq('status', 'completed'),
    supabase.from('estimates').select('*', { count: 'exact', head: true }).eq('user_id', userId).in('status', ['draft', 'sent']),
    supabase.from('bookings').select('price, tip').eq('user_id', userId).in('status', ['completed', 'confirmed']).gte('date', monthStart).lt('date', monthEnd),
    supabase.from('bookings').select('*, clients(name)').eq('user_id', userId).gte('date', today).neq('status', 'completed').order('date').order('time').limit(5),
    supabase.from('expenses').select('amount').eq('user_id', userId).gte('date', monthStart).lt('date', monthEnd),
    supabase.from('inventory').select('quantity, low_stock_threshold').eq('user_id', userId).not('low_stock_threshold', 'is', null),
  ])
  if (clients.error || bookings.error || upcoming.error) throw new Error('Dashboard fetch failed')
  const revenueTotal    = (revenue.data ?? []).reduce((sum, r) => sum + (r.price || 0) + (r.tip || 0), 0)
  const expensesTotal   = (expenses.data ?? []).reduce((sum, e) => sum + (e.amount || 0), 0)
  const lowStockCount   = (inventory.data ?? []).filter(i => i.quantity <= i.low_stock_threshold).length
  return {
    counts: { clients: clients.count ?? 0, bookings: bookings.count ?? 0, estimates: estimates.count ?? 0, revenue: revenueTotal, expenses: expensesTotal },
    lowStockCount,
    jobs: (upcoming.data ?? []).map(b => ({
      ...b,
      client:    b.clients?.name ?? '—',
      serviceId: b.service,
      time:      b.time?.slice(0, 5) ?? b.time,
    })),
  }
}
function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
function formatTime(t) {
  const [h, m] = t.slice(0, 5).split(':').map(Number)
  const period = h < 12 ? 'AM' : 'PM'
  const display = h === 0 ? 12 : h > 12 ? h - 12 : h
  return `${display}:${String(m).padStart(2, '0')} ${period}`
}

const JOB_STATUS_STYLE = {
  confirmed: 'bg-emerald-400/10 text-emerald-400',
  pending:   'bg-amber-400/10   text-amber-400',
  completed: 'bg-slate-400/10   text-slate-400',
}
const JOB_STATUS_DOT = {
  confirmed: 'bg-emerald-400',
  pending:   'bg-amber-400',
  completed: 'bg-slate-400',
}

// ─── Count-up hook ────────────────────────────────────────────────────────────
function useCountUp(target, active, duration = 750) {
  const [val, setVal] = useState(0)
  useEffect(() => {
    if (!active) return
    if (target === 0) { setVal(0); return }
    let rafId
    const start = performance.now()
    const step = (now) => {
      const t = Math.min((now - start) / duration, 1)
      setVal(Math.round(target * (1 - Math.pow(1 - t, 3))))
      if (t < 1) rafId = requestAnimationFrame(step)
      else setVal(target)
    }
    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [target, active, duration])
  return val
}

// ─── Stat card ────────────────────────────────────────────────────────────────
function StatCard({ label, rawValue, prefix = '', suffix = '', sub, icon: Icon, gradient, shadow, active, textColor = 'text-white' }) {
  const count = useCountUp(Math.abs(rawValue), active)
  const isNeg = rawValue < 0
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-dark-surface p-5 shadow-xl">
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${gradient} opacity-[0.04] rounded-2xl`} />
      <div className="relative">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{label}</p>
            <p className={`mt-2 text-3xl font-bold tracking-tight ${textColor}`}>
              {isNeg ? '-' : ''}{prefix}{count.toLocaleString()}{suffix}
            </p>
          </div>
          <div className={`rounded-xl bg-gradient-to-br ${gradient} p-2.5 shadow-lg ${shadow}`}>
            <Icon size={18} className="text-white" />
          </div>
        </div>
        <p className="mt-3 flex items-center gap-1 text-xs text-slate-500">
          <ArrowUpRight size={11} />
          {sub}
        </p>
      </div>
    </div>
  )
}

// ─── Skeletons ────────────────────────────────────────────────────────────────
function SkeletonStatCard() {
  return (
    <div className="rounded-2xl border border-white/10 bg-dark-surface p-5 animate-pulse">
      <div className="flex items-start justify-between">
        <div>
          <div className="h-2.5 w-28 rounded-full bg-white/5" />
          <div className="mt-3 h-8 w-16 rounded-lg bg-white/5" />
        </div>
        <div className="h-10 w-10 rounded-xl bg-white/5" />
      </div>
      <div className="mt-4 h-2.5 w-20 rounded-full bg-white/5" />
    </div>
  )
}

function SkeletonRow() {
  return (
    <div className="flex items-center justify-between px-6 py-4 animate-pulse">
      <div className="flex items-center gap-4">
        <div className="h-9 w-9 rounded-full bg-white/5" />
        <div className="space-y-2">
          <div className="h-3 w-28 rounded-full bg-white/5" />
          <div className="h-2.5 w-36 rounded-full bg-white/5" />
        </div>
      </div>
      <div className="flex items-center gap-6">
        <div className="h-2.5 w-20 rounded-full bg-white/5" />
        <div className="h-5 w-20 rounded-full bg-white/5" />
        <div className="h-2.5 w-10 rounded-full bg-white/5" />
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user, plan, setPlan }         = useAuth()
  const { services }                    = useServices()
  const [searchParams, setSearchParams] = useSearchParams()
  const [upgradedBanner, setUpgradedBanner] = useState(false)

  const { data, isLoading: loading, isError: fetchError, refetch } = useQuery({
    queryKey: ['dashboard', user?.id],
    queryFn:  () => fetchDashboard(user.id),
    enabled:  !!user,
  })

  // Check for tomorrow's unreminded bookings once per session
  useEffect(() => {
    if (!user) return
    supabase.functions.invoke('send-booking-reminders')
      .catch(err => console.error('[Dashboard] reminder check failed:', err))
  }, [user?.id])
  const counts        = data?.counts       ?? { clients: 0, bookings: 0, estimates: 0, revenue: 0, expenses: 0 }
  const jobs          = data?.jobs         ?? []
  const lowStockCount = data?.lowStockCount ?? 0

  useEffect(() => {
    if (searchParams.get('success') === 'true') {
      setUpgradedBanner(true)
      setPlan('pro')
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const netProfit = counts.revenue - counts.expenses
  const statCards = [
    { label: 'Total Earnings',      rawValue: counts.revenue,   prefix: '$', sub: 'revenue + tips',    icon: DollarSign,  gradient: 'from-emerald-500 to-green-600',   shadow: 'shadow-emerald-500/25'  },
    { label: 'Upcoming Bookings',  rawValue: counts.bookings,  prefix: '',  sub: 'not yet completed', icon: CalendarDays, gradient: 'from-blue-500 to-blue-600',       shadow: 'shadow-blue-500/25'     },
    { label: 'Open Estimates',     rawValue: counts.estimates, prefix: '',  sub: 'draft or sent',     icon: FileText,    gradient: 'from-amber-500 to-orange-500',    shadow: 'shadow-amber-500/25'    },
    { label: 'Total Clients',      rawValue: counts.clients,   prefix: '',  sub: 'in your CRM',       icon: Users,       gradient: 'from-purple-500 to-violet-600',   shadow: 'shadow-purple-500/25'   },
    {
      label:     'Net Profit',
      rawValue:  netProfit,
      prefix:    '$',
      sub:       'revenue minus expenses',
      icon:      TrendingUp,
      gradient:  netProfit >= 0 ? 'from-teal-500 to-cyan-600'   : 'from-red-500 to-rose-600',
      shadow:    netProfit >= 0 ? 'shadow-teal-500/25'           : 'shadow-red-500/25',
      textColor: netProfit >= 0 ? 'text-teal-300'                : 'text-red-400',
    },
  ]

  return (
    <div className="space-y-6">

      {fetchError && (
        <FetchError onRetry={refetch} />
      )}

      {/* Upgrade success */}
      {upgradedBanner && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-500/20 bg-emerald-500/5 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Zap size={15} className="text-emerald-400" />
            <p className="text-sm font-medium text-emerald-300">
              You're now on <span className="font-bold">Pro</span> — enjoy unlimited access!
            </p>
          </div>
          <button onClick={() => setUpgradedBanner(false)} className="text-emerald-500/60 hover:text-emerald-400 transition-colors">
            <X size={15} />
          </button>
        </div>
      )}

      {/* Low stock warning */}
      {!loading && lowStockCount > 0 && (
        <div className="flex items-center justify-between rounded-2xl border border-orange-500/20 bg-orange-500/5 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <AlertTriangle size={15} className="shrink-0 text-orange-400" />
            <p className="text-sm text-orange-300">
              <span className="font-semibold">{lowStockCount} supply item{lowStockCount > 1 ? 's are' : ' is'} running low.</span>
            </p>
          </div>
          <Link
            to="/inventory"
            className="ml-4 shrink-0 text-xs font-medium text-orange-400 hover:text-orange-300 transition-colors"
          >
            View inventory →
          </Link>
        </div>
      )}

      {/* Free plan banner */}
      {!loading && plan === 'free' && !upgradedBanner && (
        <div className="flex items-center justify-between rounded-2xl border border-blue-500/20 bg-blue-500/5 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Zap size={15} className="text-blue-400" />
            <p className="text-sm text-blue-300">
              You're on the <span className="font-semibold">Free plan</span>. Upgrade for unlimited clients, bookings, and estimates.
            </p>
          </div>
          <Link
            to="/upgrade"
            className="ml-4 shrink-0 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20"
          >
            Upgrade — $29/mo
          </Link>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => <SkeletonStatCard key={i} />)
          : statCards.map(card => <StatCard key={card.label} {...card} active={!loading} />)
        }
      </div>

      {/* Upcoming jobs */}
      <div className="rounded-2xl border border-white/10 bg-dark-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/5 px-6 py-4">
          <h2 className="text-sm font-semibold text-white">Upcoming Jobs</h2>
          <Link to="/bookings" className="flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors">
            View all
            <ArrowUpRight size={12} />
          </Link>
        </div>
        <div className="divide-y divide-white/5">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} />)
          ) : jobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <CalendarDays size={32} className="text-white/10" />
              <p className="mt-3 text-sm text-slate-500">No upcoming jobs scheduled.</p>
              <Link to="/bookings" className="mt-3 text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors">
                Schedule a booking →
              </Link>
            </div>
          ) : (
            jobs.map(job => {
              const statusStyle = JOB_STATUS_STYLE[job.status] ?? 'bg-slate-400/10 text-slate-400'
              const dotColor    = JOB_STATUS_DOT[job.status]  ?? 'bg-slate-400'
              return (
                <div key={job.id} className="flex items-center justify-between px-4 md:px-6 py-4 hover:bg-white/[0.02] transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/20 to-indigo-500/20 border border-white/10 text-xs font-bold text-blue-300">
                      {(job.client ?? '—').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{job.client}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {resolveServiceName(job.serviceId, services)}
                        <span className="md:hidden"> · {formatDate(job.date)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 md:gap-6 shrink-0 ml-3">
                    <p className="hidden md:block text-xs text-slate-500 whitespace-nowrap">
                      {formatDate(job.date)}, {formatTime(job.time)}
                    </p>
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyle}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                      <span className="capitalize hidden sm:inline">{job.status}</span>
                    </span>
                    <p className="text-sm font-semibold text-white">${job.price}</p>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

function FetchError({ onRetry }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-red-500/20 bg-red-500/5 px-5 py-4">
      <div className="flex items-center gap-3">
        <AlertTriangle size={15} className="shrink-0 text-red-400" />
        <p className="text-sm text-red-300">Something went wrong loading your data.</p>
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
