import { useState, useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { User, Bell, CreditCard, Link as LinkIcon, ChevronRight, Check, Zap, Globe, Copy, CheckCheck, Star, Tag, Plus, Trash2, Pencil, Calendar, X as XIcon, RefreshCw, CalendarDays, CalendarOff, Calculator, Palette } from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { isProFeatureGated } from '../lib/planLimits'
import UpgradeModal from '../components/common/UpgradeModal'
import { getStoredToken, storeToken, clearToken } from '../lib/googleCalendar'
import { useServices } from '../contexts/ServicesContext'
import BookingPageBranding from '../components/settings/BookingPageBranding'
import { calcQuote, resolveQuoteSettings, SIZE_OPTIONS, CONDITION_OPTIONS, formatMoney } from '../lib/quote'

const NOTIF_DEFAULTS = {
  new_booking:       true,
  estimate_accepted: true,
  payment_received:  true,
}

const DAY_OPTIONS = [
  { key: 'mon', label: 'Mon' },
  { key: 'tue', label: 'Tue' },
  { key: 'wed', label: 'Wed' },
  { key: 'thu', label: 'Thu' },
  { key: 'fri', label: 'Fri' },
  { key: 'sat', label: 'Sat' },
  { key: 'sun', label: 'Sun' },
]

const DEFAULT_HOURS = { start: '08:00', end: '18:00' }

function buildHoursFromProfile(rawHours, rawDays) {
  if (!rawHours) {
    const days = rawDays ?? ['mon', 'tue', 'wed', 'thu', 'fri', 'sat']
    return Object.fromEntries(days.map(d => [d, { ...DEFAULT_HOURS }]))
  }
  if ('start' in rawHours) {
    const days = rawDays ?? ['mon', 'tue', 'wed', 'thu', 'fri', 'sat']
    return Object.fromEntries(days.map(d => [d, { start: rawHours.start, end: rawHours.end }]))
  }
  return rawHours
}

export default function Settings() {
  const { user, plan } = useAuth()
  const { services, addons, setServices, setAddons } = useServices()

  // ── Services & Pricing state ────────────────────────────────────────────────
  const [editId,    setEditId]    = useState(null)
  const [editPrice, setEditPrice] = useState('')
  const [toggling,  setToggling]  = useState(new Set())
  const [newSvc,    setNewSvc]    = useState({ name: '', price: '', is_addon: false })
  const [addingSvc, setAddingSvc] = useState(false)
  const [svcErr,    setSvcErr]    = useState(null)

  const [profile,     setProfile]     = useState({ full_name: '', business_name: '', phone: '', plan: '' })
  const [slug,        setSlug]        = useState('')
  const [notifs,      setNotifs]      = useState(NOTIF_DEFAULTS)
  const [saving,      setSaving]      = useState(false)
  const [saved,       setSaved]       = useState(false)
  const [saveErr,     setSaveErr]     = useState(null)
  const [savingSlug,   setSavingSlug]   = useState(false)
  const [slugSaved,    setSlugSaved]    = useState(false)
  const [slugErr,      setSlugErr]      = useState(null)
  const [copied,        setCopied]        = useState(false)
  const [upgradeReason, setUpgradeReason] = useState(null)
  const [reviewUrl,    setReviewUrl]    = useState('')
  const [savingReview, setSavingReview] = useState(false)
  const [reviewSaved,  setReviewSaved]  = useState(false)
  const [reviewErr,    setReviewErr]    = useState(null)

  const [gcalToken,      setGcalToken]      = useState(null)
  const [gcalConnecting, setGcalConnecting] = useState(false)
  const [gcalError,      setGcalError]      = useState(null)
  const [gisReady,       setGisReady]       = useState(false)

  const [schedule, setSchedule] = useState({
    working_hours: {
      mon: { ...DEFAULT_HOURS },
      tue: { ...DEFAULT_HOURS },
      wed: { ...DEFAULT_HOURS },
      thu: { ...DEFAULT_HOURS },
      fri: { ...DEFAULT_HOURS },
      sat: { ...DEFAULT_HOURS },
    },
    buffer_minutes:      30,
    booking_window_days: 30,
  })
  const [savingSchedule,  setSavingSchedule]  = useState(false)
  const [scheduleSaved,   setScheduleSaved]   = useState(false)
  const [scheduleErr,     setScheduleErr]     = useState(null)

  const [overrides,       setOverrides]       = useState([])
  const [newOverride,     setNewOverride]     = useState({ date_start: '', date_end: '', label: '' })
  const [savingOverride,  setSavingOverride]  = useState(false)
  const [overrideErr,     setOverrideErr]     = useState(null)

  // Instant quote pricing. Number fields are kept as strings while editing.
  const [quoteForm,   setQuoteForm]   = useState(null)
  const [savingQuote, setSavingQuote] = useState(false)
  const [quoteSaved,  setQuoteSaved]  = useState(false)
  const [quoteErr,    setQuoteErr]    = useState(null)

  // Load Google Identity Services script once
  useEffect(() => {
    if (document.querySelector('script[src="https://accounts.google.com/gsi/client"]')) {
      setGisReady(true)
      return
    }
    const script    = document.createElement('script')
    script.src      = 'https://accounts.google.com/gsi/client'
    script.async    = true
    script.onload   = () => setGisReady(true)
    document.head.appendChild(script)
  }, [])

  const queryClient  = useQueryClient()
  const initialised  = useRef(false)

  const { data: profileData, isLoading: loading } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, business_name, phone, plan, slug, google_review_url, google_calendar_token, working_days, working_hours, buffer_minutes, booking_window_days')
        .eq('id', user.id)
        .maybeSingle()
      if (error) throw error
      return data
    },
    enabled: !!user,
  })

  // Quote settings are fetched on their own so the rest of Settings still loads
  // if the quote_settings column has not been added to the database yet.
  const { data: quoteData, isError: quoteUnavailable } = useQuery({
    queryKey: ['quote-settings', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('quote_settings')
        .eq('id', user.id)
        .maybeSingle()
      if (error) throw error
      return { settings: resolveQuoteSettings(data?.quote_settings) }
    },
    enabled: !!user,
    retry: false,
  })

  const quoteInitialised = useRef(false)
  useEffect(() => {
    if (!quoteData || quoteInitialised.current) return
    quoteInitialised.current = true
    const { settings } = quoteData
    setQuoteForm({
      enabled:         settings.enabled,
      size_surcharges: Object.fromEntries(SIZE_OPTIONS.map(o => [o.id, String(settings.size_surcharges[o.id])])),
      condition_pct:   Object.fromEntries(CONDITION_OPTIONS.map(o => [o.id, String(settings.condition_pct[o.id])])),
    })
  }, [quoteData])

  // Initialise form fields from cached/fetched profile — once per mount only,
  // so background refetches don't overwrite in-progress edits.
  useEffect(() => {
    if (!profileData || initialised.current) return
    initialised.current = true
    setProfile({
      full_name:     profileData.full_name     ?? '',
      business_name: profileData.business_name ?? '',
      phone:         profileData.phone         ?? '',
      plan:          profileData.plan          ?? '',
    })
    setSlug(profileData.slug ?? '')
    setReviewUrl(profileData.google_review_url ?? '')
    if (profileData.google_calendar_token) {
      setGcalToken(profileData.google_calendar_token)
      storeToken(user.id, profileData.google_calendar_token)
    }
    setSchedule({
      working_hours:       buildHoursFromProfile(profileData.working_hours, profileData.working_days),
      buffer_minutes:      profileData.buffer_minutes      ?? 30,
      booking_window_days: profileData.booking_window_days ?? 30,
    })
  }, [profileData]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key, val) => setProfile(p => ({ ...p, [key]: val }))

  const toggleService = async (svc) => {
    const list    = svc.is_addon ? addons   : services
    const setList = svc.is_addon ? setAddons : setServices
    const next    = !svc.enabled
    setList(prev => prev.map(s => s.id === svc.id ? { ...s, enabled: next } : s))
    setToggling(t => new Set(t).add(svc.id))
    await supabase.from('services').update({ enabled: next }).eq('id', svc.id)
    setToggling(t => { const s = new Set(t); s.delete(svc.id); return s })
  }

  const startEditPrice = (svc) => { setEditId(svc.id); setEditPrice(String(svc.price)) }

  const savePrice = async (svc) => {
    const price = parseFloat(editPrice)
    if (isNaN(price) || price < 0) return
    const list    = svc.is_addon ? addons   : services
    const setList = svc.is_addon ? setAddons : setServices
    setList(prev => prev.map(s => s.id === svc.id ? { ...s, price } : s))
    setEditId(null)
    await supabase.from('services').update({ price }).eq('id', svc.id)
  }

  const deleteService = async (svc) => {
    const setList = svc.is_addon ? setAddons : setServices
    setList(prev => prev.filter(s => s.id !== svc.id))
    await supabase.from('services').delete().eq('id', svc.id)
  }

  const addService = async () => {
    setSvcErr(null)
    const name  = newSvc.name.trim()
    const price = parseFloat(newSvc.price)
    if (!name)       { setSvcErr('Name is required.'); return }
    if (isNaN(price) || price < 0) { setSvcErr('Enter a valid price.'); return }
    setAddingSvc(true)
    const { data, error } = await supabase
      .from('services')
      .insert({ user_id: user.id, name, price, enabled: true, is_addon: newSvc.is_addon, is_default: false })
      .select()
      .single()
    if (error) {
      setSvcErr('Failed to add service.')
    } else {
      if (data.is_addon) setAddons(prev => [...prev, data])
      else               setServices(prev => [...prev, data])
      setNewSvc({ name: '', price: '', is_addon: false })
    }
    setAddingSvc(false)
  }

  const handleSave = async () => {
    setSaving(true)
    setSaveErr(null)
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, full_name: profile.full_name, business_name: profile.business_name, phone: profile.phone })
    if (error) {
      console.error('[Settings] save failed:', error)
      setSaveErr('Save failed. Please try again.')
    } else {
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
      queryClient.invalidateQueries({ queryKey: ['profile', user.id] })
    }
    setSaving(false)
  }

  const handleSlugSave = async () => {
    const trimmed = slug.trim().toLowerCase()
    if (!trimmed) { setSlugErr('URL cannot be empty.'); return }
    if (!/^[a-z0-9-]+$/.test(trimmed)) {
      setSlugErr('Only lowercase letters, numbers, and hyphens are allowed.')
      return
    }
    setSavingSlug(true)
    setSlugErr(null)
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, slug: trimmed })
    if (error) {
      if (error.code === '23505') setSlugErr('That URL is already taken. Try another.')
      else setSlugErr('Save failed. Please try again.')
    } else {
      setSlug(trimmed)
      setSlugSaved(true)
      setTimeout(() => setSlugSaved(false), 2500)
      queryClient.invalidateQueries({ queryKey: ['profile', user.id] })
    }
    setSavingSlug(false)
  }

  const copyLink = () => {
    if (isProFeatureGated(plan, 'publicBookingLink')) { setUpgradeReason('publicBookingLink'); return }
    navigator.clipboard.writeText(`https://detaildesk.io/book/${slug}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleReviewSave = async () => {
    const trimmed = reviewUrl.trim()
    if (trimmed && !trimmed.startsWith('http')) {
      setReviewErr('Please enter a valid URL starting with https://')
      return
    }
    setSavingReview(true)
    setReviewErr(null)
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, google_review_url: trimmed || null })
    if (error) {
      setReviewErr('Save failed. Please try again.')
    } else {
      setReviewSaved(true)
      setTimeout(() => setReviewSaved(false), 2500)
      queryClient.invalidateQueries({ queryKey: ['profile', user.id] })
    }
    setSavingReview(false)
  }

  const setQuoteField = (group, id, value) => {
    setQuoteErr(null)
    setQuoteForm(f => ({ ...f, [group]: { ...f[group], [id]: value } }))
  }

  const handleQuoteSave = async () => {
    const fields = [
      ...SIZE_OPTIONS.map(o      => ({ label: o.label, value: quoteForm.size_surcharges[o.id] })),
      ...CONDITION_OPTIONS.map(o => ({ label: `${o.label} condition`, value: quoteForm.condition_pct[o.id] })),
    ]
    const bad = fields.find(f => f.value === '' || !Number.isFinite(Number(f.value)) || Number(f.value) < 0)
    if (bad) {
      setQuoteErr(`${bad.label}: enter 0 or a positive number.`)
      return
    }
    setSavingQuote(true)
    setQuoteErr(null)
    const settings = resolveQuoteSettings(quoteForm)
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, quote_settings: settings })
    if (error) {
      setQuoteErr('Save failed. Please try again.')
    } else {
      setQuoteSaved(true)
      setTimeout(() => setQuoteSaved(false), 2500)
      queryClient.invalidateQueries({ queryKey: ['quote-settings', user.id] })
    }
    setSavingQuote(false)
  }

  const handleScheduleSave = async () => {
    const activeDays = DAY_OPTIONS.filter(d => schedule.working_hours[d.key])
    if (activeDays.length === 0) {
      setScheduleErr('Select at least one working day.')
      return
    }
    for (const { key, label } of activeDays) {
      const h = schedule.working_hours[key]
      if (h.start >= h.end) {
        setScheduleErr(`${label}: end time must be after start time.`)
        return
      }
    }
    setSavingSchedule(true)
    setScheduleErr(null)
    const { error } = await supabase.from('profiles').upsert({
      id:                  user.id,
      working_days:        activeDays.map(d => d.key),
      working_hours:       schedule.working_hours,
      buffer_minutes:      schedule.buffer_minutes,
      booking_window_days: schedule.booking_window_days,
    })
    if (error) {
      setScheduleErr('Save failed. Please try again.')
    } else {
      setScheduleSaved(true)
      setTimeout(() => setScheduleSaved(false), 2500)
      queryClient.invalidateQueries({ queryKey: ['profile', user.id] })
    }
    setSavingSchedule(false)
  }

  // ── Availability overrides ────────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return
    supabase
      .from('availability_overrides')
      .select('id, date_start, date_end, label')
      .eq('user_id', user.id)
      .order('date_start')
      .then(({ data }) => setOverrides(data ?? []))
  }, [user])

  const addOverride = async () => {
    setOverrideErr(null)
    const { date_start, date_end, label } = newOverride
    if (!date_start) { setOverrideErr('Start date is required.'); return }
    const end = date_end || date_start
    if (end < date_start) { setOverrideErr('End date must be on or after start date.'); return }
    setSavingOverride(true)
    const { data, error } = await supabase
      .from('availability_overrides')
      .insert({ user_id: user.id, date_start, date_end: end, label: label.trim() || null })
      .select('id, date_start, date_end, label')
      .single()
    if (error) {
      setOverrideErr('Failed to save. Please try again.')
    } else {
      setOverrides(prev => [...prev, data].sort((a, b) => a.date_start.localeCompare(b.date_start)))
      setNewOverride({ date_start: '', date_end: '', label: '' })
    }
    setSavingOverride(false)
  }

  const deleteOverride = async (id) => {
    setOverrides(prev => prev.filter(o => o.id !== id))
    await supabase.from('availability_overrides').delete().eq('id', id).eq('user_id', user.id)
  }

  const connectGCal = () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
    if (!gisReady || !window.google) { setGcalError('Google auth is still loading. Try again.'); return }
    if (!clientId) { setGcalError('VITE_GOOGLE_CLIENT_ID is not set in your environment.'); return }
    setGcalConnecting(true)
    setGcalError(null)
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/calendar.events',
      callback: async (response) => {
        setGcalConnecting(false)
        if (response.error) {
          setGcalError(response.error_description ?? 'Authorization failed.')
          return
        }
        const tokenData = {
          access_token: response.access_token,
          expires_at:   Date.now() + parseInt(response.expires_in, 10) * 1000,
        }
        setGcalToken(tokenData)
        storeToken(user.id, tokenData)
        await supabase.from('profiles').update({ google_calendar_token: tokenData }).eq('id', user.id)
      },
    })
    client.requestAccessToken()
  }

  const disconnectGCal = async () => {
    if (gcalToken?.access_token) {
      window.google?.accounts.oauth2.revoke(gcalToken.access_token, () => {})
    }
    setGcalToken(null)
    clearToken(user.id)
    await supabase.from('profiles').update({ google_calendar_token: null }).eq('id', user.id)
  }

  const publicUrl = `detaildesk.io/book/${slug || '…'}`

  const gcalConnected = !!gcalToken && gcalToken.expires_at > Date.now()
  const gcalExpired   = !!gcalToken && gcalToken.expires_at <= Date.now()

  return (
    <div className="max-w-2xl space-y-5">

      {/* Account */}
      <Card icon={User} title="Account">
        <div className="divide-y divide-white/5 px-6">
          <FieldRow label="Email">
            <input
              type="email"
              value={user?.email ?? ''}
              disabled
              className="w-64 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-500 outline-none cursor-not-allowed"
            />
          </FieldRow>
          <FieldRow label="Full Name">
            <input
              type="text"
              value={profile.full_name}
              onChange={e => set('full_name', e.target.value)}
              placeholder="Your name"
              disabled={loading}
              className="w-64 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 disabled:opacity-40"
            />
          </FieldRow>
          <FieldRow label="Business Name">
            <input
              type="text"
              value={profile.business_name}
              onChange={e => set('business_name', e.target.value)}
              placeholder="Your detailing business"
              disabled={loading}
              className="w-64 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 disabled:opacity-40"
            />
          </FieldRow>
          <FieldRow label="Phone">
            <input
              type="tel"
              value={profile.phone}
              onChange={e => set('phone', e.target.value)}
              placeholder="(555) 000-1234"
              disabled={loading}
              className="w-64 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 disabled:opacity-40"
            />
          </FieldRow>
        </div>
        <div className="flex items-center gap-3 border-t border-white/5 px-6 py-3">
          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saved ? <><Check size={14} />Saved</> : saving ? 'Saving…' : 'Save Changes'}
          </button>
          {saveErr && <p className="text-xs text-red-400">{saveErr}</p>}
        </div>
      </Card>

      {/* Notifications */}
      <Card icon={Bell} title="Notifications">
        <div className="divide-y divide-white/5 px-6">
          {[
            { key: 'new_booking',       label: 'New booking email' },
            { key: 'estimate_accepted', label: 'Estimate accepted email' },
            { key: 'payment_received',  label: 'Payment received email' },
          ].map(({ key, label }) => (
            <div key={key} className="flex items-center justify-between py-4">
              <span className="text-sm text-slate-300">{label}</span>
              <button
                onClick={() => setNotifs(n => ({ ...n, [key]: !n[key] }))}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${notifs[key] ? 'bg-blue-600' : 'bg-white/10'}`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${notifs[key] ? 'translate-x-4' : 'translate-x-0.5'}`}
                />
              </button>
            </div>
          ))}
        </div>
      </Card>

      {/* Integrations */}
      <Card icon={LinkIcon} title="Integrations">
        <div className="divide-y divide-white/5">

          {/* Stripe — platform-managed, always connected */}
          <div className="flex items-center justify-between px-6 py-4">
            <div>
              <p className="text-sm font-medium text-white">Stripe</p>
              <p className="text-xs text-slate-500">Accept payments and send invoices</p>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-400">
              <Check size={11} />
              Connected
            </div>
          </div>

          {/* Google Calendar — OAuth */}
          <div className="px-6 py-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <Calendar size={13} className="shrink-0 text-slate-400" />
                  <p className="text-sm font-medium text-white">Google Calendar</p>
                </div>
                <p className="text-xs text-slate-500">
                  {gcalConnected
                    ? 'New bookings sync automatically to your Google Calendar'
                    : gcalExpired
                    ? 'Session expired — reconnect to resume syncing'
                    : 'Sync new bookings directly to your Google Calendar'}
                </p>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                {gcalConnected ? (
                  <>
                    <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-400">
                      <Check size={11} />
                      Connected
                    </div>
                    <button
                      onClick={disconnectGCal}
                      title="Disconnect Google Calendar"
                      className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-500 hover:border-red-500/20 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                    >
                      <XIcon size={13} />
                    </button>
                  </>
                ) : gcalExpired ? (
                  <button
                    onClick={connectGCal}
                    disabled={gcalConnecting}
                    className="flex items-center gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-400 hover:bg-amber-500/15 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw size={11} className={gcalConnecting ? 'animate-spin' : ''} />
                    {gcalConnecting ? 'Connecting…' : 'Reconnect'}
                  </button>
                ) : (
                  <button
                    onClick={connectGCal}
                    disabled={gcalConnecting}
                    className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50"
                  >
                    {gcalConnecting ? 'Connecting…' : <><span>Connect</span><ChevronRight size={12} /></>}
                  </button>
                )}
              </div>
            </div>

            {gcalError && (
              <p className="text-xs text-red-400">{gcalError}</p>
            )}
          </div>

        </div>
      </Card>

      {/* Schedule & Availability */}
      <Card icon={CalendarDays} title="Schedule & Availability">
        <div className="px-6 py-4 space-y-5">
          <p className="text-xs text-slate-500 leading-relaxed">
            Control when clients can book you. These settings power the smart calendar on your public booking page.
          </p>

          {/* Working days & per-day hours */}
          <div>
            <label className="mb-2 block text-xs font-medium text-slate-400">Working Days & Hours</label>

            {/* Day toggles */}
            <div className="flex gap-1.5 flex-wrap mb-4">
              {DAY_OPTIONS.map(({ key, label }) => {
                const active = !!schedule.working_hours[key]
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setSchedule(s => {
                        const next = { ...s.working_hours }
                        if (next[key]) {
                          const { [key]: _, ...rest } = next
                          return { ...s, working_hours: rest }
                        }
                        return { ...s, working_hours: { ...next, [key]: { ...DEFAULT_HOURS } } }
                      })
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                        : 'border border-white/10 bg-white/5 text-slate-500 hover:border-white/20 hover:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>

            {/* Per-day time rows — only active days, in canonical order */}
            {DAY_OPTIONS.every(d => !schedule.working_hours[d.key]) ? (
              <p className="text-xs text-slate-600 italic">No working days selected.</p>
            ) : (
              <div className="space-y-2">
                {DAY_OPTIONS.filter(d => schedule.working_hours[d.key]).map(({ key, label }) => (
                  <div key={key} className="flex items-center gap-2.5">
                    <span className="w-8 shrink-0 text-xs font-semibold text-slate-400">{label}</span>
                    <input
                      type="time"
                      value={schedule.working_hours[key].start}
                      onChange={e =>
                        setSchedule(s => ({
                          ...s,
                          working_hours: {
                            ...s.working_hours,
                            [key]: { ...s.working_hours[key], start: e.target.value },
                          },
                        }))
                      }
                      className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 [color-scheme:dark]"
                    />
                    <span className="text-xs text-slate-600">–</span>
                    <input
                      type="time"
                      value={schedule.working_hours[key].end}
                      onChange={e =>
                        setSchedule(s => ({
                          ...s,
                          working_hours: {
                            ...s.working_hours,
                            [key]: { ...s.working_hours[key], end: e.target.value },
                          },
                        }))
                      }
                      className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 [color-scheme:dark]"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Buffer + window row */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-400">Buffer Between Jobs</label>
              <select
                value={schedule.buffer_minutes}
                onChange={e => setSchedule(s => ({ ...s, buffer_minutes: parseInt(e.target.value, 10) }))}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 [color-scheme:dark]"
              >
                <option value={0}>No buffer</option>
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
                <option value={90}>1.5 hours</option>
                <option value={120}>2 hours</option>
              </select>
            </div>
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-400">Booking Window</label>
              <select
                value={schedule.booking_window_days}
                onChange={e => setSchedule(s => ({ ...s, booking_window_days: parseInt(e.target.value, 10) }))}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 [color-scheme:dark]"
              >
                <option value={7}>7 days out</option>
                <option value={14}>14 days out</option>
                <option value={21}>21 days out</option>
                <option value={30}>30 days out</option>
                <option value={60}>60 days out</option>
                <option value={90}>90 days out</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              onClick={handleScheduleSave}
              disabled={savingSchedule || loading}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {scheduleSaved ? <><Check size={14} />Saved</> : savingSchedule ? 'Saving…' : 'Save Schedule'}
            </button>
            {scheduleErr && <p className="text-xs text-red-400">{scheduleErr}</p>}
          </div>
        </div>
      </Card>

      {/* Time Off / Availability Overrides */}
      <Card icon={CalendarOff} title="Time Off / Availability Overrides">
        <div className="px-6 py-4 space-y-5">
          <p className="text-xs text-slate-500 leading-relaxed">
            Block out specific dates where no bookings can be made — vacations, holidays, or one-off closures. Blocked dates are hidden from both your internal booking form and your public booking page.
          </p>

          {/* Add new override */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-400">Start Date</label>
                <input
                  type="date"
                  value={newOverride.date_start}
                  onChange={e => setNewOverride(o => ({ ...o, date_start: e.target.value, date_end: o.date_end || e.target.value }))}
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 [color-scheme:dark]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-400">End Date <span className="text-slate-600">(same for single day)</span></label>
                <input
                  type="date"
                  value={newOverride.date_end}
                  min={newOverride.date_start}
                  onChange={e => setNewOverride(o => ({ ...o, date_end: e.target.value }))}
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 [color-scheme:dark]"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Label (optional — e.g. Vacation, Holiday)"
                value={newOverride.label}
                onChange={e => setNewOverride(o => ({ ...o, label: e.target.value }))}
                className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
              />
              <button
                onClick={addOverride}
                disabled={savingOverride || !newOverride.date_start}
                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus size={13} />
                {savingOverride ? 'Adding…' : 'Block'}
              </button>
            </div>
            {overrideErr && <p className="text-xs text-red-400">{overrideErr}</p>}
          </div>

          {/* Existing overrides list */}
          {overrides.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Blocked Dates</p>
              {overrides.map(o => {
                const start = new Date(o.date_start + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                const end   = new Date(o.date_end   + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                const range = o.date_start === o.date_end ? start : `${start} – ${end}`
                return (
                  <div key={o.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                    <div>
                      <p className="text-sm text-white">{range}</p>
                      {o.label && <p className="mt-0.5 text-xs text-slate-500">{o.label}</p>}
                    </div>
                    <button
                      onClick={() => deleteOverride(o.id)}
                      className="ml-3 shrink-0 rounded-lg p-1.5 text-slate-600 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                      title="Remove"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          {overrides.length === 0 && (
            <p className="text-xs text-slate-600 italic">No blocked dates yet.</p>
          )}
        </div>
      </Card>

      {/* Booking Link */}
      <Card icon={Globe} title="My Booking Link">
        <div className="px-6 py-4 space-y-4">
          <p className="text-xs text-slate-500 leading-relaxed">
            Share this link with customers so they can request bookings directly — no login needed.
          </p>

          {/* Slug input row */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Your URL slug</label>
            <div className="flex items-center gap-2">
              <div className="flex flex-1 items-center rounded-lg border border-white/10 bg-white/5 overflow-hidden focus-within:border-blue-500/60 focus-within:ring-1 focus-within:ring-blue-500/30">
                <span className="shrink-0 pl-3 text-xs text-slate-500 whitespace-nowrap">detaildesk.io/book/</span>
                <input
                  type="text"
                  value={slug}
                  onChange={e => { setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')); setSlugErr(null) }}
                  placeholder="your-name"
                  className="flex-1 min-w-0 bg-transparent py-2 pr-3 text-sm text-white placeholder-slate-600 outline-none"
                />
              </div>
              <button
                onClick={handleSlugSave}
                disabled={savingSlug || !slug.trim()}
                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {slugSaved ? <><CheckCheck size={13} />Saved</> : savingSlug ? 'Saving…' : 'Save'}
              </button>
            </div>
            {slugErr && <p className="mt-1.5 text-xs text-red-400">{slugErr}</p>}
          </div>

          {/* Live link + copy */}
          {slug && (
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
              <span className="truncate text-xs text-slate-400 font-mono">{publicUrl}</span>
              <button
                onClick={copyLink}
                className="ml-3 shrink-0 flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              >
                {copied ? <><CheckCheck size={12} className="text-emerald-400" />Copied!</> : <><Copy size={12} />Copy</>}
              </button>
            </div>
          )}
        </div>
      </Card>

      {/* Booking page branding */}
      <Card icon={Palette} title="Your Booking Page">
        <BookingPageBranding user={user} businessName={profile.business_name || profile.full_name} phone={profile.phone} slug={slug} />
      </Card>

      {/* Services & Pricing */}
      <Card icon={Tag} title="Services & Pricing">
        <div className="px-6 py-4 space-y-5">
          <p className="text-xs text-slate-500 leading-relaxed">
            Customize which services you offer and their prices. These appear on your booking page and in the estimate builder.
          </p>

          {/* Services list */}
          {[
            { label: 'Services', rows: services, isAddon: false },
            { label: 'Add-ons',  rows: addons,   isAddon: true  },
          ].map(({ label, rows }) => (
            <div key={label}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
              <div className="space-y-1.5">
                {rows.map(svc => (
                  <div key={svc.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
                    {/* Toggle */}
                    <button
                      onClick={() => toggleService(svc)}
                      disabled={toggling.has(svc.id)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${svc.enabled ? 'bg-blue-600' : 'bg-white/10'}`}
                    >
                      <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${svc.enabled ? 'translate-x-4' : 'translate-x-0.5'}`} />
                    </button>

                    {/* Name */}
                    <span className={`flex-1 min-w-0 text-sm truncate ${svc.enabled ? 'text-white' : 'text-slate-500'}`}>
                      {svc.name}
                      {svc.is_default && <span className="ml-1.5 text-xs text-slate-600">default</span>}
                    </span>

                    {/* Price */}
                    {editId === svc.id ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500">$</span>
                        <input
                          type="number"
                          value={editPrice}
                          onChange={e => setEditPrice(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') savePrice(svc); if (e.key === 'Escape') setEditId(null) }}
                          autoFocus
                          className="w-16 rounded-lg border border-blue-500/50 bg-white/5 px-2 py-1 text-xs text-white outline-none"
                        />
                        <button
                          onClick={() => savePrice(svc)}
                          className="rounded-lg p-1 text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                        >
                          <Check size={13} />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => startEditPrice(svc)}
                        className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                        title="Click to edit price"
                      >
                        ${svc.price}
                        <Pencil size={10} className="text-slate-600" />
                      </button>
                    )}

                    {/* Delete (custom only) */}
                    {!svc.is_default && (
                      <button
                        onClick={() => deleteService(svc)}
                        className="rounded-lg p-1 text-slate-600 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                        title="Delete service"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Add custom service */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Add Custom Service</p>
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSvc.name}
                  onChange={e => setNewSvc(s => ({ ...s, name: e.target.value }))}
                  placeholder="Service name"
                  className="flex-1 min-w-0 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
                />
                <div className="relative flex items-center">
                  <span className="pointer-events-none absolute left-3 text-xs text-slate-500">$</span>
                  <input
                    type="number"
                    value={newSvc.price}
                    onChange={e => setNewSvc(s => ({ ...s, price: e.target.value }))}
                    placeholder="0"
                    min="0"
                    className="w-20 rounded-lg border border-white/10 bg-white/5 pl-6 pr-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newSvc.is_addon}
                    onChange={e => setNewSvc(s => ({ ...s, is_addon: e.target.checked }))}
                    className="accent-blue-500"
                  />
                  Add as an add-on
                </label>
                <button
                  onClick={addService}
                  disabled={addingSvc || !newSvc.name.trim() || !newSvc.price}
                  className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus size={12} />
                  {addingSvc ? 'Adding…' : 'Add Service'}
                </button>
              </div>
              {svcErr && <p className="text-xs text-red-400">{svcErr}</p>}
            </div>
          </div>
        </div>
      </Card>

      {/* Instant Quote Pricing */}
      <Card icon={Calculator} title="Instant Quote Pricing">
        <div className="px-6 py-4 space-y-5">
          <p className="text-xs text-slate-500 leading-relaxed">
            Customers pick their vehicle size and condition on your booking page and see a price right away.
            Set how much each one adds to your service prices.
          </p>

          {quoteUnavailable ? (
            <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-3.5 py-2.5 text-xs text-amber-400">
              Instant quotes aren't set up on this account yet.
            </p>
          ) : !quoteForm ? (
            <p className="text-xs text-slate-500">Loading…</p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-300">Show instant quotes on my booking page</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={quoteForm.enabled}
                  aria-label="Show instant quotes on my booking page"
                  onClick={() => { setQuoteErr(null); setQuoteForm(f => ({ ...f, enabled: !f.enabled })) }}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${quoteForm.enabled ? 'bg-blue-600' : 'bg-white/10'}`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${quoteForm.enabled ? 'translate-x-4' : 'translate-x-0.5'}`}
                  />
                </button>
              </div>

              <div className={quoteForm.enabled ? '' : 'opacity-40'}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Vehicle size (added once per booking)</p>
                <div className="grid grid-cols-2 gap-2">
                  {SIZE_OPTIONS.map(o => (
                    <label key={o.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                      <span className="text-sm text-slate-300">{o.label}</span>
                      <span className="flex items-center gap-1 text-sm text-slate-500">
                        +$
                        <input
                          type="number"
                          min="0"
                          step="1"
                          inputMode="decimal"
                          value={quoteForm.size_surcharges[o.id]}
                          onChange={e => setQuoteField('size_surcharges', o.id, e.target.value)}
                          disabled={!quoteForm.enabled}
                          className="w-16 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-right text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
                        />
                      </span>
                    </label>
                  ))}
                </div>

                <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-slate-500">Condition (percent added to services)</p>
                <div className="space-y-2">
                  {CONDITION_OPTIONS.map(o => (
                    <label key={o.id} className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                      <span>
                        <span className="block text-sm text-slate-300">{o.label}</span>
                        <span className="block text-xs text-slate-500">{o.hint}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-sm text-slate-500">
                        +
                        <input
                          type="number"
                          min="0"
                          step="1"
                          inputMode="decimal"
                          value={quoteForm.condition_pct[o.id]}
                          onChange={e => setQuoteField('condition_pct', o.id, e.target.value)}
                          disabled={!quoteForm.enabled}
                          className="w-16 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-right text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
                        />
                        %
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {quoteForm.enabled && (() => {
                const example = calcQuote({
                  services:    [{ id: 'example', name: 'Example', price: 250 }],
                  sizeId:      'suv',
                  conditionId: 'heavy',
                  settings:    resolveQuoteSettings(quoteForm),
                })
                return (
                  <p className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-slate-400">
                    Example: a $250 service on an SUV in heavy condition quotes at{' '}
                    <span className="font-semibold text-white">{formatMoney(example.total)}</span>.
                  </p>
                )
              })()}

              <div className="flex items-center gap-3">
                <button
                  onClick={handleQuoteSave}
                  disabled={savingQuote}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {quoteSaved ? <><CheckCheck size={13} />Saved</> : savingQuote ? 'Saving…' : 'Save Quote Pricing'}
                </button>
                {quoteErr && <p className="text-xs text-red-400">{quoteErr}</p>}
              </div>
            </>
          )}
        </div>
      </Card>

      {/* Google Reviews */}
      <Card icon={Star} title="Google Reviews">
        <div className="px-6 py-4 space-y-4">
          <p className="text-xs text-slate-500 leading-relaxed">
            When you mark a booking as complete, DetailDesk will automatically email the client
            asking them to leave a Google review — but only if they have an email on file.
          </p>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Google Review URL</label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={reviewUrl}
                onChange={e => { setReviewUrl(e.target.value); setReviewErr(null) }}
                placeholder="https://g.page/r/xxx/review"
                disabled={loading}
                className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 disabled:opacity-40"
              />
              <button
                onClick={handleReviewSave}
                disabled={savingReview || loading}
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {reviewSaved ? <><CheckCheck size={13} />Saved</> : savingReview ? 'Saving…' : 'Save'}
              </button>
            </div>
            {reviewErr && <p className="mt-1.5 text-xs text-red-400">{reviewErr}</p>}
          </div>

          {reviewUrl && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2.5">
              <Star size={13} className="shrink-0 text-emerald-400" />
              <p className="text-xs text-emerald-400">
                Review requests will be sent automatically when you mark a booking as complete.
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* Subscription */}
      <Card icon={CreditCard} title="Subscription">
        <div className="px-6 py-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-white capitalize">
                {plan === 'pro' ? 'Pro Plan' : 'Free Plan'}
              </p>
              <p className="text-xs text-slate-500">
                {plan === 'pro' ? 'Unlimited clients, bookings, and estimates' : 'Limited to 5 clients, 10 bookings, and 5 estimates'}
              </p>
            </div>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
              plan === 'pro'
                ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                : 'border-amber-500/20 bg-amber-500/10 text-amber-400'
            }`}>
              {plan === 'pro' ? 'Pro' : 'Free'}
            </span>
          </div>
          {plan !== 'pro' && (
            <Link
              to="/upgrade"
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20"
            >
              <Zap size={14} />
              Upgrade to Pro — $29/mo
            </Link>
          )}
        </div>
      </Card>
      <UpgradeModal reason={upgradeReason} onClose={() => setUpgradeReason(null)} />
    </div>
  )
}

function Card({ icon: Icon, title, children }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-dark-surface overflow-hidden">
      <div className="flex items-center gap-2.5 border-b border-white/5 px-6 py-4">
        <Icon size={15} className="text-slate-500" />
        <h2 className="text-sm font-semibold text-white">{title}</h2>
      </div>
      {children}
    </div>
  )
}

function FieldRow({ label, children }) {
  return (
    <div className="flex items-center justify-between py-4">
      <label className="text-sm text-slate-400">{label}</label>
      {children}
    </div>
  )
}
