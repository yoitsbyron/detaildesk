import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, FileText, SearchX } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { SERVICES, ADDONS } from '../data/estimateData'
import { Wordmark } from '../components/ui'
import { brandStyle } from '../lib/brand'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('T')[0].split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

function buildLineItems(estimate, allServices) {
  if (!estimate) return []
  const svcs = (estimate.services ?? []).map(id => {
    const match = allServices.find(s => s.id === id)
    return { name: match?.name ?? id, price: match?.price ?? 0 }
  })
  const customs = (estimate.custom_items ?? []).map(i => ({ name: i.name, price: i.price ?? 0 }))
  return [...svcs, ...customs]
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PublicEstimate() {
  const { token } = useParams()

  const [pageState,    setPageState]    = useState('loading')
  const [estimate,     setEstimate]     = useState(null)
  const [profile,      setProfile]      = useState(null)
  const [userServices, setUserServices] = useState([])
  const [approving,    setApproving]    = useState(false)
  const [approveError, setApproveError] = useState(null)

  useEffect(() => {
    async function load() {
      const { data: est, error } = await supabase
        .from('estimates')
        .select('*, clients(name, email, phone)')
        .eq('share_token', token)
        .maybeSingle()

      if (error || !est) { setPageState('notfound'); return }

      const [{ data: prof }, { data: svcs }] = await Promise.all([
        supabase.from('public_profiles').select('business_name, full_name, phone, brand_color').eq('id', est.user_id).maybeSingle(),
        supabase.from('services').select('id, name, price').eq('user_id', est.user_id),
      ])

      // Fire-and-forget: record first view
      supabase.rpc('record_estimate_view', { p_token: token })

      setEstimate(est)
      setProfile(prof)
      setUserServices(svcs ?? [])
      setPageState('ready')
    }
    load()
  }, [token])

  const allServices = [
    ...userServices,
    ...SERVICES.map(s => ({ id: s.id, name: s.label, price: s.price })),
    ...ADDONS.map(s  => ({ id: s.id, name: s.label, price: s.price })),
  ]

  const lineItems    = buildLineItems(estimate, allServices)
  const businessName = profile?.business_name || 'Your Detailer'
  const clientName   = estimate?.clients?.name || 'Client'
  const isAccepted   = estimate?.status === 'accepted'
  const estimateNum  = estimate ? `EST-${estimate.id.slice(-8).toUpperCase()}` : ''

  const handleApprove = async () => {
    setApproving(true)
    setApproveError(null)
    try {
      const { error } = await supabase
        .from('estimates')
        .update({ status: 'accepted', approved_at: new Date().toISOString() })
        .eq('share_token', token)
      if (error) {
        setApproveError('Something went wrong. Please try again.')
        return
      }
      setEstimate(e => ({ ...e, status: 'accepted', approved_at: new Date().toISOString() }))
      setPageState('success')
    } catch {
      setApproveError('Something went wrong. Please try again.')
    } finally {
      setApproving(false)
    }
  }

  if (pageState === 'loading') return <PageLoader />
  if (pageState === 'notfound') return <NotFound />
  if (pageState === 'success')  return <SuccessScreen clientName={clientName} businessName={businessName} />

  return (
    <div className="min-h-screen bg-canvas" style={brandStyle(profile?.brand_color)}>

      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-line bg-surface backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold text-ink">{businessName}</span>
          </div>
          <span className="text-xs text-muted">Powered by DetailDesk</span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 px-4 py-8 pb-24">

        {/* ── Estimate meta card ──────────────────────────────────────────── */}
        <div className="overflow-hidden rounded-card border border-line">
          {/* Navy header bar */}
          <div className="flex items-center justify-between bg-canvas px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent">
                <FileText size={16} className="text-white" />
              </div>
              <div>
                <p className="text-xs font-medium text-muted uppercase tracking-wider">Estimate</p>
                <p className="text-sm font-bold text-ink">{estimateNum}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted">Issued</p>
              <p className="text-sm font-medium text-ink">{fmtDate(estimate?.created_at)}</p>
            </div>
          </div>

          {/* FROM / BILL TO */}
          <div className="grid grid-cols-2 gap-6 bg-surface px-6 py-5">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-accent">From</p>
              <p className="text-sm font-bold text-ink">{businessName}</p>
              {profile?.full_name && <p className="mt-0.5 text-xs text-ink-2">{profile.full_name}</p>}
              {profile?.phone     && <p className="mt-0.5 text-xs text-ink-2">{profile.phone}</p>}
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-accent">Estimate For</p>
              <p className="text-sm font-bold text-ink">{clientName}</p>
              {estimate?.clients?.email && <p className="mt-0.5 text-xs text-ink-2">{estimate.clients.email}</p>}
              {estimate?.clients?.phone && <p className="mt-0.5 text-xs text-ink-2">{estimate.clients.phone}</p>}
            </div>
          </div>
        </div>

        {/* ── Line items ─────────────────────────────────────────────────── */}
        <div className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="border-b border-line px-6 py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">Services &amp; Items</p>
          </div>

          {/* Table header */}
          <div className="flex items-center justify-between bg-canvas px-6 py-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Description</span>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Amount</span>
          </div>

          {lineItems.length === 0 ? (
            <p className="px-6 py-8 text-sm text-muted text-center">No line items on this estimate.</p>
          ) : (
            <div className="divide-y divide-line">
              {lineItems.map((item, i) => (
                <div key={i} className="flex items-center justify-between px-6 py-3.5">
                  <span className="text-sm text-ink">{item.name}</span>
                  <span className="text-sm font-semibold text-ink">${item.price}</span>
                </div>
              ))}
            </div>
          )}

          {/* Total */}
          <div className="mx-4 my-4 flex items-center justify-between rounded-xl bg-canvas px-5 py-4">
            <span className="text-sm font-semibold text-ink-2 uppercase tracking-wider">Total</span>
            <span className="text-2xl font-bold text-ink">${estimate?.total ?? 0}</span>
          </div>
        </div>

        {/* ── Approve / Already approved ────────────────────────────────── */}
        {isAccepted ? (
          <div className="flex flex-col items-center gap-2 rounded-card border border-green-200 bg-green-50 px-6 py-5 text-center">
            <CheckCircle2 size={24} className="text-ok" />
            <p className="text-sm font-semibold text-ok">Estimate Approved</p>
            {estimate?.approved_at && (
              <p className="text-xs text-muted">Approved on {fmtDate(estimate.approved_at)}</p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {approveError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-bad text-center">
                {approveError}
              </p>
            )}
            <button
              onClick={handleApprove}
              disabled={approving}
              className="w-full rounded-card bg-accent py-4 text-base font-bold text-white transition-all hover:bg-accent-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {approving ? 'Approving…' : 'Approve Estimate'}
            </button>
            <p className="text-center text-xs text-muted">
              By approving, you confirm agreement to the services and pricing above.
            </p>
          </div>
        )}
      </main>

      {/* Footer */}
      <div className="pb-10 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2">
          <span className="text-xs text-muted">Powered by DetailDesk</span>
        </div>
      </div>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function PageLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
      <Wordmark className="text-ink" size={36} />
    </div>
  )
}

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas px-4 text-center">
      <SearchX size={32} className="text-muted" aria-hidden="true" />
      <p className="text-lg font-semibold text-ink">Estimate not found</p>
      <p className="max-w-xs text-sm text-muted">
        This link may have expired or the estimate no longer exists.
      </p>
    </div>
  )
}

function SuccessScreen({ clientName, businessName }) {
  const firstName = clientName?.split(' ')[0] ?? 'there'
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-canvas px-4 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-card border border-green-200 bg-green-50">
        <CheckCircle2 size={36} className="text-ok" />
      </div>
      <div>
        <p className="text-2xl font-bold text-ink">
          Estimate approved{firstName ? `, ${firstName}!` : '!'}
        </p>
        <p className="mx-auto mt-2 max-w-sm text-sm text-ink-2">
          We'll be in touch to schedule your appointment. Thank you for choosing{' '}
          <span className="text-ink font-medium">{businessName}</span>!
        </p>
      </div>
      <div className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2">
        <span className="text-xs text-muted">Powered by DetailDesk</span>
      </div>
    </div>
  )
}
