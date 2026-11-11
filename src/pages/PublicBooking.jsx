import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { Check, CheckCircle2, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabase'
import AvailabilityCalendar from '../components/booking/AvailabilityCalendar'
import { calcQuote, resolveQuoteSettings, QUOTES_OFF, SIZE_OPTIONS, CONDITION_OPTIONS, formatMoney } from '../lib/quote'

const inputCls =
  'w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-blue-500/60 focus:bg-white/[0.07] focus:ring-1 focus:ring-blue-500/30'

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function PublicBooking() {
  const { slug } = useParams()
  const [profile,          setProfile]          = useState(null)
  const [services,         setServices]         = useState([])
  const [existingBookings, setExistingBookings] = useState([])
  const [pageState,        setPageState]        = useState('loading') // loading | ready | notfound | success
  const [submitting,       setSubmitting]       = useState(false)
  const [formError,        setFormError]        = useState(null)

  const [selected,        setSelected]        = useState([])
  const [blockedRanges,   setBlockedRanges]   = useState([])
  const [quoteSettings,   setQuoteSettings]   = useState(QUOTES_OFF)
  const [sizeId,          setSizeId]          = useState('')
  const [conditionId,     setConditionId]     = useState('')
  const [bookedTotal,     setBookedTotal]     = useState(null)
  const [form, setForm] = useState({
    name: '', phone: '', email: '',
    make: '', model: '', year: '', color: '',
    date: '', time: '',
    notes: '',
  })

  useEffect(() => {
    // public_profiles is a view that exposes only the columns a customer needs.
    // The profiles table itself is readable by its owner only.
    supabase
      .from('public_profiles')
      .select('id, business_name, full_name, working_days, working_hours, buffer_minutes, booking_window_days')
      .eq('slug', slug)
      .maybeSingle()
      .then(async ({ data: profileData, error }) => {
        if (error) console.error('[PublicBooking] profile fetch failed:', error)
        if (!profileData) { setPageState('notfound'); return }

        const windowDays = profileData.booking_window_days ?? 30
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const maxDate = new Date(today)
        maxDate.setDate(maxDate.getDate() + windowDays)
        const todayStr  = today.toISOString().split('T')[0]
        const maxStr    = maxDate.toISOString().split('T')[0]

        const [{ data: svcData }, { data: bkData }, { data: overrideData }, { data: quoteRow, error: quoteErr }] = await Promise.all([
          supabase
            .from('services')
            .select('id, name, price')
            .eq('user_id', profileData.id)
            .eq('enabled', true)
            .eq('is_addon', false)
            .order('created_at'),
          supabase
            .from('bookings')
            .select('date, time')
            .eq('user_id', profileData.id)
            .in('status', ['confirmed', 'pending'])
            .gte('date', todayStr)
            .lte('date', maxStr),
          supabase
            .from('availability_overrides')
            .select('date_start, date_end')
            .eq('user_id', profileData.id)
            .gte('date_end', todayStr),
          // Read on its own so the page still loads (with flat pricing) if the
          // quote_settings column has not been added to the database yet.
          supabase
            .from('public_profiles')
            .select('quote_settings')
            .eq('id', profileData.id)
            .maybeSingle(),
        ])

        setProfile(profileData)
        setServices(svcData ?? [])
        setExistingBookings(bkData ?? [])
        setBlockedRanges(overrideData ?? [])
        setQuoteSettings(quoteErr ? QUOTES_OFF : resolveQuoteSettings(quoteRow?.quote_settings))
        setPageState('ready')
      })
  }, [slug])

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  const toggle = (id) =>
    setSelected(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id])

  const quotesOn = quoteSettings.enabled
  const quote = calcQuote({
    services:    selected.map(id => services.find(s => s.id === id)).filter(Boolean),
    sizeId,
    conditionId,
    settings:    quoteSettings,
  })
  const total = quote.total

  const canSubmit = selected.length > 0 && quote.ok && form.name.trim() && form.date && form.time && !submitting

  const handleSubmit = async () => {
    setFormError(null)
    setSubmitting(true)

    try {
      const serviceLabels = selected.map(id => services.find(s => s.id === id)?.name ?? id)

      const { data, error } = await supabase.functions.invoke('public-booking', {
        body: {
          slug,
          name:          form.name.trim(),
          email:         form.email.trim()  || null,
          phone:         form.phone.trim()  || null,
          make:          form.make.trim()   || null,
          model:         form.model.trim()  || null,
          year:          form.year          || null,
          color:         form.color.trim()  || null,
          serviceIds:    selected,
          serviceLabels,
          vehicleSize:   quotesOn ? sizeId      : null,
          condition:     quotesOn ? conditionId : null,
          date:          form.date,
          time:          form.time,
          notes:         form.notes.trim()  || null,
          price:         total,
        },
      })

      if (error) {
        console.error('[PublicBooking] edge function error:', error)
        // The function explains fixable problems (e.g. a service was removed).
        let message = 'Something went wrong. Please try again.'
        try {
          const body = await error.context?.json?.()
          if (body?.error && error.context?.status === 400) message = body.error
        } catch { /* keep the generic message */ }
        setFormError(message)
        setSubmitting(false)
        return
      }

      // The server works out the final price; show that one.
      setBookedTotal(typeof data?.total === 'number' ? data.total : total)
      setPageState('success')
    } catch (err) {
      console.error('[PublicBooking] unexpected error:', err)
      setFormError('Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  if (pageState === 'loading') return <PageLoader />
  if (pageState === 'notfound') return <NotFound />
  if (pageState === 'success') return (
    <SuccessScreen
      firstName={form.name.split(' ')[0]}
      businessName={profile?.business_name}
      total={bookedTotal}
    />
  )

  const businessName = profile?.business_name || 'Book a Service'

  return (
    <div className="min-h-screen bg-[#0f1117]">

      {/* Top bar */}
      <header className="sticky top-0 z-10 border-b border-white/5 bg-[#090c14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 shadow-md shadow-blue-500/30">
              <Sparkles size={13} className="text-white" />
            </div>
            <span className="text-sm font-bold text-white">{businessName}</span>
          </div>
          <span className="text-xs text-slate-600">Powered by DetailDesk</span>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-xl space-y-3.5 px-4 py-6 pb-16">

        {/* Hero */}
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-blue-500/10 to-indigo-500/5 p-6">
          <p className="text-xl font-bold text-white">Request a Booking</p>
          <p className="mt-1 text-sm text-slate-400">
            Fill out the form below and {businessName} will confirm your appointment.
          </p>
        </div>

        {/* ── Services ─────────────────────────────────────────────────────── */}
        <FormSection title="Services" subtitle="Select everything you need">
          <div className="space-y-2">
            {services.map(s => {
              const on = selected.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggle(s.id)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-left transition-all ${
                    on
                      ? 'border-blue-500/50 bg-blue-500/10 shadow-sm shadow-blue-500/10'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all ${
                      on ? 'border-blue-500 bg-blue-500' : 'border-white/20'
                    }`}>
                      {on && <Check size={12} strokeWidth={3} className="text-white" />}
                    </span>
                    <p className="text-sm font-medium text-white">{s.name}</p>
                  </div>
                  <span className={`ml-4 shrink-0 text-sm font-semibold ${on ? 'text-blue-400' : 'text-slate-400'}`}>
                    ${s.price}
                  </span>
                </button>
              )
            })}
            {services.length === 0 && (
              <p className="text-xs text-slate-500 py-2">No services available yet.</p>
            )}
          </div>

          {!quotesOn && selected.length > 0 && (
            <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <span className="text-sm text-slate-400">
                {selected.length} service{selected.length > 1 ? 's' : ''} selected
              </span>
              <span className="text-base font-bold text-white">{formatMoney(total)}</span>
            </div>
          )}
        </FormSection>

        {/* ── Instant quote: size + condition ──────────────────────────────── */}
        {quotesOn && (
          <FormSection title="Vehicle Size & Condition" subtitle="Two quick questions so we can price it right">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Size</p>
            <div className="grid grid-cols-2 gap-2">
              {SIZE_OPTIONS.map(o => {
                const on    = sizeId === o.id
                const extra = quoteSettings.size_surcharges[o.id] ?? 0
                return (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSizeId(o.id)}
                    className={`rounded-xl border px-3.5 py-3 text-left transition-all ${
                      on
                        ? 'border-blue-500/50 bg-blue-500/10 shadow-sm shadow-blue-500/10'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]'
                    }`}
                  >
                    <p className="text-sm font-medium text-white">{o.label}</p>
                    <p className={`mt-0.5 text-xs ${on ? 'text-blue-400' : 'text-slate-500'}`}>
                      {extra > 0 ? `+${formatMoney(extra)}` : 'No extra charge'}
                    </p>
                  </button>
                )
              })}
            </div>

            <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-slate-500">Condition</p>
            <div className="space-y-2">
              {CONDITION_OPTIONS.map(o => {
                const on  = conditionId === o.id
                const pct = quoteSettings.condition_pct[o.id] ?? 0
                return (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setConditionId(o.id)}
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-all ${
                      on
                        ? 'border-blue-500/50 bg-blue-500/10 shadow-sm shadow-blue-500/10'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-medium text-white">{o.label}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{o.hint}</p>
                    </div>
                    <span className={`ml-4 shrink-0 text-sm font-semibold ${on ? 'text-blue-400' : 'text-slate-400'}`}>
                      {pct > 0 ? `+${pct}%` : 'Base price'}
                    </span>
                  </button>
                )
              })}
            </div>
          </FormSection>
        )}

        {/* ── Instant quote: price breakdown ───────────────────────────────── */}
        {quotesOn && selected.length > 0 && (
          <div className="rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-500/10 to-indigo-500/5 p-5">
            <h2 className="text-sm font-semibold text-white">Your Quote</h2>
            {quote.ok ? (
              <>
                <div className="mt-3 space-y-1.5 text-sm">
                  <QuoteLine
                    label={`${selected.length} service${selected.length > 1 ? 's' : ''}`}
                    value={formatMoney(quote.servicesTotal)}
                  />
                  {quote.lineItems.map(item => (
                    <QuoteLine key={item.name} label={item.name} value={`+${formatMoney(item.price)}`} />
                  ))}
                </div>
                <div className="mt-3 flex items-baseline justify-between border-t border-white/10 pt-3">
                  <span className="text-sm text-slate-300">Total</span>
                  <span className="text-2xl font-bold text-white">{formatMoney(total)}</span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Based on your answers. {profile?.business_name || 'Your detailer'} confirms the final price before starting.
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-400">
                Choose your vehicle {quote.error === 'vehicle_size_required' ? 'size' : 'condition'} above to see your price.
              </p>
            )}
          </div>
        )}

        {/* ── Customer Info ─────────────────────────────────────────────────── */}
        <FormSection title="Your Info" subtitle="So we can reach you to confirm">
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Full name *"
              value={form.name}
              onChange={e => set('name', e.target.value)}
              className={inputCls}
            />
            <div className="grid grid-cols-2 gap-3">
              <input type="tel"   placeholder="Phone"  value={form.phone} onChange={e => set('phone',  e.target.value)} className={inputCls} />
              <input type="email" placeholder="Email"  value={form.email} onChange={e => set('email',  e.target.value)} className={inputCls} />
            </div>
          </div>
        </FormSection>

        {/* ── Vehicle ───────────────────────────────────────────────────────── */}
        <FormSection title="Vehicle" subtitle="Optional — helps us prepare">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <input type="text"   placeholder="Make (e.g. Toyota)" value={form.make}  onChange={e => set('make',  e.target.value)} className={inputCls} />
              <input type="text"   placeholder="Model (e.g. Camry)" value={form.model} onChange={e => set('model', e.target.value)} className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="number" placeholder="Year"  value={form.year}  onChange={e => set('year',  e.target.value)} min="1980" max="2030" className={inputCls} />
              <input type="text"   placeholder="Color" value={form.color} onChange={e => set('color', e.target.value)} className={inputCls} />
            </div>
          </div>
        </FormSection>

        {/* ── Date & Time ───────────────────────────────────────────────────── */}
        <FormSection title="When" subtitle="Select an available date and time">
          <AvailabilityCalendar
            workingHours={profile?.working_hours}
            workingDays={profile?.working_days}
            bufferMinutes={profile?.buffer_minutes        ?? 30}
            bookingWindowDays={profile?.booking_window_days ?? 30}
            existingBookings={existingBookings}
            blockedRanges={blockedRanges}
            selectedDate={form.date}
            selectedTime={form.time}
            onDateChange={(date) => { set('date', date); set('time', '') }}
            onTimeChange={(time) => set('time', time)}
          />
        </FormSection>

        {/* ── Notes ────────────────────────────────────────────────────────── */}
        <FormSection title="Additional Notes" subtitle="Anything we should know? (optional)">
          <textarea
            placeholder="e.g. please focus on the interior, key under the mat…"
            value={form.notes}
            onChange={e => set('notes', e.target.value)}
            rows={3}
            className={`${inputCls} resize-none`}
          />
        </FormSection>

        {/* ── Submit ───────────────────────────────────────────────────────── */}
        {formError && (
          <p className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {formError}
          </p>
        )}

        <button
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3.5 text-sm font-semibold text-white shadow-xl shadow-blue-500/20 transition-all hover:from-blue-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting
            ? 'Sending request…'
            : quotesOn && quote.ok && selected.length > 0
              ? `Request Booking · ${formatMoney(total)}`
              : 'Request Booking'}
        </button>

        <p className="text-center text-xs text-slate-600">
          Your request will be reviewed by {businessName} and confirmed by phone or email.
        </p>
      </main>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function FormSection({ title, subtitle, children }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#1a1d2e] p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

function QuoteLine({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-slate-400">{label}</span>
      <span className="shrink-0 font-medium text-slate-200">{value}</span>
    </div>
  )
}

function PageLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0f1117]">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-xl shadow-blue-500/30">
        <Sparkles size={20} className="text-white" />
      </div>
      <div className="h-1 w-28 overflow-hidden rounded-full bg-white/5">
        <div className="h-full animate-[shimmer_1.2s_ease-in-out_infinite] rounded-full bg-blue-500" />
      </div>
    </div>
  )
}

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0f1117] px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-3xl">
        🔍
      </div>
      <p className="text-lg font-semibold text-white">Booking page not found</p>
      <p className="max-w-xs text-sm text-slate-500">
        This link may be incorrect or the detailer hasn't set up their booking page yet.
      </p>
    </div>
  )
}

function SuccessScreen({ firstName, businessName, total }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#0f1117] px-4 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10">
        <CheckCircle2 size={36} className="text-emerald-400" />
      </div>
      <div>
        <p className="text-2xl font-bold text-white">
          Booking Requested{firstName ? `, ${firstName}!` : '!'}
        </p>
        <p className="mx-auto mt-2 max-w-sm text-sm text-slate-400">
          {businessName || 'The detailer'} will review your request and be in touch to confirm your appointment.
        </p>
        {typeof total === 'number' && total > 0 && (
          <p className="mt-3 text-sm text-slate-300">
            Quoted total: <span className="font-semibold text-white">{formatMoney(total)}</span>
          </p>
        )}
      </div>
      <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2">
        <div className="flex h-5 w-5 items-center justify-center rounded-md bg-gradient-to-br from-blue-500 to-indigo-600">
          <Sparkles size={10} className="text-white" />
        </div>
        <span className="text-xs text-slate-500">Powered by DetailDesk</span>
      </div>
    </div>
  )
}
