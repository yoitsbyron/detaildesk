import { useState } from 'react'
import { FileText, Plus, Search, Trash2, AlertTriangle, RefreshCw, Link2, Check, Eye } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import EstimateSlideOver from '../components/estimates/EstimateSlideOver'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { isCountLimitReached, isProFeatureGated } from '../lib/planLimits'
import UpgradeModal from '../components/common/UpgradeModal'
import { useServices } from '../contexts/ServicesContext'
import { resolveServiceName } from '../lib/resolveService'

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS_CYCLE = { draft: 'sent', sent: 'accepted', accepted: 'draft' }

const STATUS_CONFIG = {
  draft:    { dot: 'bg-slate-400',   text: 'text-slate-400',   bg: 'bg-slate-400/10',   label: 'Draft'    },
  sent:     { dot: 'bg-blue-400',    text: 'text-blue-400',    bg: 'bg-blue-400/10',    label: 'Sent'     },
  accepted: { dot: 'bg-emerald-400', text: 'text-emerald-400', bg: 'bg-emerald-400/10', label: 'Accepted' },
}

// ─── Query function ───────────────────────────────────────────────────────────
async function fetchEstimatesPage(userId) {
  const [estRes, clientsRes] = await Promise.all([
    supabase.from('estimates').select('*, clients(name)').eq('user_id', userId),
    supabase.from('clients').select('id, name').eq('user_id', userId).order('name'),
  ])
  if (estRes.error) throw new Error('Estimates fetch failed')
  const estimates = (estRes.data ?? []).slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  return {
    estimates: estimates.map(normalize),
    clients:   clientsRes.data ?? [],
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function normalize(row) {
  return {
    ...row,
    client:    row.clients?.name ?? '—',
    createdAt: new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  }
}

function ServicePills({ serviceIds, allServices }) {
  const labels   = serviceIds.map(id => resolveServiceName(id, allServices)).filter(l => l && l !== '—')
  const visible  = labels.slice(0, 2)
  const overflow = labels.length - 2
  return (
    <div className="flex flex-wrap items-center gap-1">
      {visible.map(l => (
        <span key={l} className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-slate-400">{l}</span>
      ))}
      {overflow > 0 && (
        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-slate-500">+{overflow} more</span>
      )}
    </div>
  )
}

function StatusBadge({ status, onClick }) {
  const s = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft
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

function initials(name) {
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
}

function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      <td className="px-6 py-4"><div className="h-3 w-16 rounded-full bg-white/5" /></td>
      <td className="px-6 py-4"><div className="flex items-center gap-2.5"><div className="h-7 w-7 rounded-full bg-white/5" /><div className="h-3 w-24 rounded-full bg-white/5" /></div></td>
      <td className="px-6 py-4"><div className="h-3 w-32 rounded-full bg-white/5" /></td>
      <td className="px-6 py-4"><div className="h-3 w-14 rounded-full bg-white/5" /></td>
      <td className="px-6 py-4"><div className="h-5 w-16 rounded-full bg-white/5" /></td>
      <td className="px-6 py-4 text-right"><div className="ml-auto h-3 w-10 rounded-full bg-white/5" /></td>
      <td className="pr-4" />
    </tr>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function Estimates() {
  const { user, plan } = useAuth()
  const { services, addons } = useServices()
  const queryClient = useQueryClient()

  const { data, isLoading: loading, isError: fetchError, refetch } = useQuery({
    queryKey: ['estimates-page', user?.id],
    queryFn:  () => fetchEstimatesPage(user.id),
    enabled:  !!user,
  })
  const estimates = data?.estimates ?? []
  const clients   = data?.clients   ?? []

  const [formOpen,      setFormOpen]      = useState(false)
  const [query,         setQuery]         = useState('')
  const [copiedId,      setCopiedId]      = useState(null)
  const [upgradeReason, setUpgradeReason] = useState(null)

  const openNewEstimateForm = () => {
    if (isCountLimitReached(plan, 'estimates', estimates.length)) {
      setUpgradeReason('estimates')
    } else {
      setFormOpen(true)
    }
  }

  const handleShareGated = (est) => {
    if (isProFeatureGated(plan, 'shareableEstimates')) { setUpgradeReason('shareableEstimates'); return }
    handleShare(est)
  }

  const setEstimates = (updater) => queryClient.setQueryData(
    ['estimates-page', user.id],
    prev => prev ? { ...prev, estimates: typeof updater === 'function' ? updater(prev.estimates) : updater } : prev,
  )

  const filtered = query.trim()
    ? estimates.filter(e => (e.client ?? '').toLowerCase().includes(query?.toLowerCase() ?? ''))
    : estimates

  const addEstimate = async (formData) => {
    const tempId     = `temp-${Date.now()}`
    const today      = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const optimistic = { id: tempId, ...formData, client: formData.client || '—', createdAt: today }
    setEstimates(prev => [optimistic, ...prev])

    const payload = {
      user_id:   user.id,
      client_id: formData.client_id || null,
      services:  formData.services,
      total:     formData.total,
      status:    formData.status ?? 'draft',
    }
    console.log('[Estimates] insert payload:', payload)

    const { data, error } = await supabase
      .from('estimates')
      .insert(payload)
      .select('*')
      .single()

    if (error) {
      console.error('[Estimates] insert failed:', error)
      setEstimates(prev => prev.filter(e => e.id !== tempId))
      return
    }
    // Merge the client name from formData since we're not joining clients here
    setEstimates(prev => prev.map(e => e.id === tempId ? normalize({ ...data, clients: { name: formData.client } }) : e))
    queryClient.invalidateQueries({ queryKey: ['dashboard', user.id] })
  }

  const deleteEstimate = async (id) => {
    setEstimates(prev => prev.filter(e => e.id !== id))
    const { error } = await supabase.from('estimates').delete().eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Estimates] delete failed:', error)
      queryClient.invalidateQueries({ queryKey: ['estimates-page', user.id] })
    }
    queryClient.invalidateQueries({ queryKey: ['dashboard', user.id] })
  }

  const handleShare = (est) => {
    const url = `${window.location.origin}/estimate/${est.share_token}`
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(est.id)
      setTimeout(() => setCopiedId(null), 2000)
    })
  }

  const cycleStatus = async (id) => {
    const est  = estimates.find(e => e.id === id)
    if (!est) return
    const next = STATUS_CYCLE[est.status]
    setEstimates(prev => prev.map(e => e.id === id ? { ...e, status: next } : e))
    const { error } = await supabase.from('estimates').update({ status: next }).eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Estimates] status update failed:', error)
      setEstimates(prev => prev.map(e => e.id === id ? { ...e, status: est.status } : e))
    }
  }

  const showTable = loading || (!fetchError && filtered.length > 0)

  return (
    <>
      <div className="space-y-5">
        {fetchError && (
          <FetchError onRetry={refetch} />
        )}
        {/* Toolbar */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search by client name..."
              className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
            />
          </div>
          <button
            onClick={openNewEstimateForm}
            className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20"
          >
            <Plus size={15} />
            <span className="hidden sm:inline">New Estimate</span>
            <span className="sm:hidden">New</span>
          </button>
        </div>

        {/* Table or empty */}
        {showTable ? (
          <>
            {/* Desktop table */}
            <div className="hidden md:block rounded-2xl border border-white/10 bg-dark-surface overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5 bg-white/[0.02]">
                    <Th>ID</Th>
                    <Th>Client</Th>
                    <Th>Services</Th>
                    <Th>Created</Th>
                    <Th>Status</Th>
                    <Th right>Total</Th>
                    <th className="w-20" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {loading
                    ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} />)
                    : filtered.map(e => (
                      <tr key={e.id} className="group hover:bg-white/[0.025] transition-colors">
                        <td className="px-6 py-4 font-mono text-xs text-slate-500">
                          {e.id.slice(0, 8)}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-xs font-bold text-slate-300">
                              {initials(e.client)}
                            </div>
                            <span className="font-medium text-white whitespace-nowrap">{e.client}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 max-w-[200px]">
                          <ServicePills serviceIds={e.services} allServices={[...services, ...addons]} />
                        </td>
                        <td className="px-6 py-4 text-slate-400 whitespace-nowrap">{e.createdAt}</td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1">
                            <StatusBadge status={e.status} onClick={() => cycleStatus(e.id)} />
                            {e.viewed_at && (
                              <span className="flex items-center gap-1 text-xs text-slate-600">
                                <Eye size={10} />
                                Viewed
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right font-semibold text-white">${e.total}</td>
                        <td className="pr-3">
                          <div className="invisible group-hover:visible flex items-center gap-0.5">
                            <button
                              onClick={() => handleShareGated(e)}
                              className="rounded-lg p-1.5 text-slate-600 hover:bg-blue-500/10 hover:text-blue-400 transition-colors"
                              title={copiedId === e.id ? 'Copied!' : 'Copy share link'}
                            >
                              {copiedId === e.id ? <Check size={14} className="text-blue-400" /> : <Link2 size={14} />}
                            </button>
                            <button
                              onClick={() => deleteEstimate(e.id)}
                              className="rounded-lg p-1.5 text-slate-600 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                              title="Delete estimate"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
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
                      <div className="h-2.5 w-20 rounded-full bg-white/5" />
                      <div className="h-4 w-12 rounded-full bg-white/5" />
                    </div>
                  </div>
                ))
                : filtered.map(e => (
                  <div key={e.id} className="rounded-2xl border border-white/10 bg-dark-surface p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-xs font-bold text-slate-300">
                          {initials(e.client)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">{e.client}</p>
                          <p className="text-xs text-slate-500">{e.createdAt}</p>
                        </div>
                      </div>
                      <p className="text-sm font-semibold text-white shrink-0">${e.total}</p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1">
                      <ServicePills serviceIds={e.services} allServices={[...services, ...addons]} />
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={e.status} onClick={() => cycleStatus(e.id)} />
                        {e.viewed_at && (
                          <span className="flex items-center gap-1 text-xs text-slate-600">
                            <Eye size={10} />
                            Viewed
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => handleShareGated(e)}
                          className="rounded-lg p-2 text-slate-600 hover:bg-blue-500/10 hover:text-blue-400 transition-colors"
                          title={copiedId === e.id ? 'Copied!' : 'Copy share link'}
                        >
                          {copiedId === e.id ? <Check size={14} className="text-blue-400" /> : <Link2 size={14} />}
                        </button>
                        <button
                          onClick={() => deleteEstimate(e.id)}
                          className="rounded-lg p-2 text-slate-600 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                          title="Delete estimate"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              }
            </div>
          </>
        ) : !fetchError ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-dark-surface py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
              <FileText size={24} className="text-slate-500" />
            </div>
            <p className="mt-4 text-sm font-medium text-slate-300">
              {query ? 'No estimates match your search.' : 'No estimates yet.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {query ? 'Try a different search term.' : 'Create a quote for your next job.'}
            </p>
            {!query && (
              <button
                onClick={openNewEstimateForm}
                className="mt-5 flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20"
              >
                <Plus size={14} />
                Create your first estimate
              </button>
            )}
          </div>
        ) : null}
      </div>

      <EstimateSlideOver
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSave={addEstimate}
        clients={clients}
        services={services}
        addons={addons}
      />
      <UpgradeModal reason={upgradeReason} onClose={() => setUpgradeReason(null)} />
    </>
  )
}

function Th({ children, right }) {
  return (
    <th className={`px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 ${right ? 'text-right' : 'text-left'}`}>
      {children}
    </th>
  )
}

function FetchError({ onRetry }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-red-500/20 bg-red-500/5 px-5 py-4">
      <div className="flex items-center gap-3">
        <AlertTriangle size={15} className="shrink-0 text-red-400" />
        <p className="text-sm text-red-300">Something went wrong loading your estimates.</p>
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
