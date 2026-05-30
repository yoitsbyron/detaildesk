import { useState } from 'react'
import { Check, Zap } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

const FEATURES = [
  'Unlimited clients',
  'Unlimited bookings',
  'Unlimited estimates',
  'PDF invoices (download & email)',
  'Before & after photo uploads',
  'Vehicle condition reports',
  'Shareable estimate links',
  'Public booking link',
  'Smart scheduling calendar',
  'Auto review requests',
  'Job timer & tip tracking',
  'Expense tracking',
  'Inventory management',
  'CSV client import',
  'Email notifications',
]

export default function Pricing() {
  const { user } = useAuth()
  const navigate  = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)

  const handleUpgrade = async () => {
    if (!user) { navigate('/login'); return }
    setLoading(true)
    setError(null)

    const { data, error: fnError } = await supabase.functions.invoke('create-checkout-session')

    if (fnError || !data?.url) {
      console.error('checkout session error:', fnError)
      setError('Could not start checkout. Please try again.')
      setLoading(false)
      return
    }

    window.location.href = data.url
  }

  return (
    <div className="flex min-h-[calc(100vh-160px)] items-center justify-center py-12">
      <div className="w-full max-w-sm">

        <div className="mb-10 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-white">Upgrade to Pro</h1>
          <p className="mt-2 text-sm text-slate-400">
            Everything you need to run your detailing business.
          </p>
        </div>

        {/* Badge */}
        <div className="flex justify-center mb-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-1 text-xs font-semibold text-white shadow-lg shadow-blue-500/30">
            <Zap size={10} />
            Most Popular
          </span>
        </div>

        {/* Plan card */}
        <div className="relative overflow-hidden rounded-2xl border border-blue-500/30 bg-dark-surface shadow-2xl shadow-blue-500/10">
          {/* Glow backdrop */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-blue-500/5 to-indigo-600/5 rounded-2xl" />

          <div className="relative px-8 pt-6 pb-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">DetailDesk Pro</p>
            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-5xl font-bold text-white">$29</span>
              <span className="text-slate-500">/month</span>
            </div>

            <ul className="mt-8 space-y-3.5">
              {FEATURES.map(f => (
                <li key={f} className="flex items-center gap-3 text-sm text-slate-300">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/15 border border-blue-500/30">
                    <Check size={11} className="text-blue-400" strokeWidth={2.5} />
                  </div>
                  {f}
                </li>
              ))}
            </ul>

            <button
              onClick={handleUpgrade}
              disabled={loading}
              className="mt-8 w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-xl shadow-blue-500/25 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? 'Redirecting to Stripe…' : 'Subscribe — $29/month'}
            </button>

            {error && (
              <p className="mt-3 text-center text-xs text-red-400">{error}</p>
            )}

            <p className="mt-4 text-center text-xs text-slate-600">
              Secure checkout via Stripe · Cancel anytime
            </p>
          </div>
        </div>

        <div className="mt-6 text-center">
          <button
            onClick={() => navigate(-1)}
            className="text-xs text-slate-600 hover:text-slate-400 transition-colors"
          >
            ← Go back
          </button>
        </div>
      </div>
    </div>
  )
}
