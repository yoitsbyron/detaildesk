import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { Check, CheckCircle2, SearchX } from 'lucide-react'
import { supabase } from '../lib/supabase'
import AvailabilityCalendar from '../components/booking/AvailabilityCalendar'
import { calcQuote, resolveQuoteSettings, QUOTES_OFF, SIZE_OPTIONS, CONDITION_OPTIONS, formatMoney } from '../lib/quote'
import { Wordmark, Button, Card, Input } from '../components/ui'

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

  const businessName = profile?.business_name || profile?.full_name || 'Book a service'
  const initials = businessName.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
  const showTotal = selected.length > 0 && (!quotesOn || quote.ok)

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{initials}</span>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight">{businessName}</h1>
            <p className="text-sm text-ink-2">Book online and see your price now.</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl space-y-4 px-4 pb-36 pt-5">
        <FormSection title="Service" subtitle="Pick everything you want done">
          <div className="space-y-2">
            {services.map(s => {
              const on = selected.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(s.id)}
                  className={`flex w-full items-center gap-3 rounded-field border px-3.5 py-3 text-left transition-colors ${
                    on ? 'border-accent bg-accent-tint' : 'border-line bg-surface hover:border-ink/20'
                  }`}
                >
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? 'border-accent bg-accent text-white' : 'border-line'}`}>
                    {on && <Check size={13} strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1 font-medium">{s.name}</span>
                  <span className="tabular shrink-0 font-medium">{formatMoney(s.price)}</span>
                </button>
              )
            })}
            {services.length === 0 && (
              <p className="py-2 text-sm text-muted">{businessName} hasn’t added services yet.</p>
            )}
          </div>
        </FormSection>

        {quotesOn && (
          <FormSection title="Your vehicle" subtitle="Two quick questions so the price is right">
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Size</legend>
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
                      className={`rounded-field border px-3.5 py-3 text-left transition-colors ${
                        on ? 'border-accent bg-accent-tint' : 'border-line bg-surface hover:border-ink/20'
                      }`}
                    >
                      <span className="block font-medium">{o.label}</span>
                      <span className="tabular mt-0.5 block text-sm text-muted">{extra > 0 ? `+${formatMoney(extra)}` : 'Base price'}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-medium">Condition</legend>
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
                      className={`flex w-full items-center justify-between gap-4 rounded-field border px-3.5 py-3 text-left transition-colors ${
                        on ? 'border-accent bg-accent-tint' : 'border-line bg-surface hover:border-ink/20'
                      }`}
                    >
                      <span>
                        <span className="block font-medium">{o.label}</span>
                        <span className="mt-0.5 block text-sm text-muted">{o.hint}</span>
                      </span>
                      <span className="tabular shrink-0 text-sm text-ink-2">{pct > 0 ? `+${pct}%` : 'No extra'}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
          </FormSection>
        )}

        {quotesOn && selected.length > 0 && (
          <FormSection title="Your price">
            {quote.ok ? (
              <>
                <div className="space-y-1.5">
                  <QuoteLine
                    label={`${selected.length} service${selected.length > 1 ? 's' : ''}`}
                    value={formatMoney(quote.servicesTotal)}
                  />
                  {quote.lineItems.map(item => (
                    <QuoteLine key={item.name} label={item.name} value={`+${formatMoney(item.price)}`} />
                  ))}
                </div>
                <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
                  <span className="font-medium">Total</span>
                  <span className="tabular text-2xl font-bold tracking-tight">{formatMoney(total)}</span>
                </div>
                <p className="mt-2 text-sm text-muted">
                  Based on your answers. {businessName} confirms the final price before starting.
                </p>
              </>
            ) : (
              <p className="text-ink-2">
                Choose your vehicle {quote.error === 'vehicle_size_required' ? 'size' : 'condition'} above to see your price.
              </p>
            )}
          </FormSection>
        )}

        <FormSection title="When" subtitle="Pick an open day and time">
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

        <FormSection title="Your info" subtitle="So we can confirm your booking">
          <div className="space-y-3">
            <Input label="Full name" name="name" autoComplete="name" required value={form.name} onChange={e => set('name', e.target.value)} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Phone" name="phone" type="tel" autoComplete="tel" hint="For your text confirmation" value={form.phone} onChange={e => set('phone', e.target.value)} />
              <Input label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={e => set('email', e.target.value)} />
            </div>
          </div>
        </FormSection>

        <FormSection title="Your vehicle details" subtitle="Optional, helps us come prepared">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Make" name="make" placeholder="Toyota" value={form.make} onChange={e => set('make', e.target.value)} />
            <Input label="Model" name="model" placeholder="RAV4" value={form.model} onChange={e => set('model', e.target.value)} />
            <Input label="Year" name="year" type="number" inputMode="numeric" min="1980" max="2030" value={form.year} onChange={e => set('year', e.target.value)} />
            <Input label="Color" name="color" value={form.color} onChange={e => set('color', e.target.value)} />
          </div>
        </FormSection>

        <FormSection title="Notes" subtitle="Optional">
          <label htmlFor="notes" className="sr-only">Notes</label>
          <textarea
            id="notes"
            placeholder="Focus on the interior, key is under the mat…"
            value={form.notes}
            onChange={e => set('notes', e.target.value)}
            rows={3}
            className="w-full resize-none rounded-field border border-line bg-surface px-3 py-2.5 text-base placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
        </FormSection>

        <p className="pt-2 text-center text-sm text-muted">
          <a href="/" className="underline-offset-2 hover:text-ink hover:underline">Powered by DetailDesk</a>
        </p>
      </main>

      {/* The price is the hook, so it never scrolls away. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgba(17,24,39,0.3)]">
        <div className="mx-auto max-w-xl px-4 py-3">
          {formError && (
            <p role="alert" className="mb-2 rounded-field border border-red-200 bg-red-50 px-3 py-2 text-sm text-bad">{formError}</p>
          )}
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted">{showTotal ? 'Your price' : selected.length ? 'Answer the vehicle questions' : 'Pick a service'}</p>
              {showTotal && <p aria-live="polite" className="tabular text-2xl font-bold tracking-tight">{formatMoney(total)}</p>}
            </div>
            <Button size="lg" onClick={handleSubmit} disabled={!canSubmit}>
              {submitting ? 'Sending…' : 'Request booking'}
            </Button>
          </div>
          {!canSubmit && !submitting && selected.length > 0 && (
            <p className="mt-1.5 text-sm text-muted">
              {!quote.ok ? 'Choose your vehicle size and condition.' : !form.date || !form.time ? 'Pick a day and time.' : !form.name.trim() ? 'Add your name.' : null}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function FormSection({ title, subtitle, children }) {
  return (
    <Card as="section" className="p-5">
      <div className="mb-4">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {children}
    </Card>
  )
}

function QuoteLine({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-ink-2">{label}</span>
      <span className="tabular shrink-0">{value}</span>
    </div>
  )
}

function PageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas">
      <Wordmark className="text-ink" size={36} />
    </div>
  )
}

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas px-4 text-center text-ink">
      <SearchX size={32} className="text-muted" aria-hidden="true" />
      <h1 className="text-xl font-bold">Booking page not found</h1>
      <p className="max-w-xs text-ink-2">
        This link may be wrong, or the detailer hasn’t set up their booking page yet.
      </p>
    </div>
  )
}

function SuccessScreen({ firstName, businessName, total }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 text-ink">
      <Card className="w-full max-w-sm p-6 text-center">
        <CheckCircle2 size={40} className="mx-auto text-ok" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">
          Booking requested{firstName ? `, ${firstName}` : ''}
        </h1>
        <p className="mt-2 text-ink-2">
          {businessName || 'The detailer'} will review your request and get in touch to confirm.
        </p>
        {typeof total === 'number' && total > 0 && (
          <div className="mt-5 flex items-baseline justify-between border-t border-line pt-4">
            <span className="text-ink-2">Quoted total</span>
            <span className="tabular text-xl font-bold">{formatMoney(total)}</span>
          </div>
        )}
      </Card>
      <a href="/" className="mt-6 text-sm text-muted hover:text-ink">Powered by DetailDesk</a>
    </div>
  )
}
