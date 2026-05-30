import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Link2, Users, FileCheck2, FileDown, Camera, ClipboardList,
  Star, Timer, Receipt, Package, Upload, Car,
  Sparkles, Check, ArrowRight, ChevronDown,
} from 'lucide-react'

// ── Data ──────────────────────────────────────────────────────────────────────

const FEATURES = [
  {
    icon: Link2, color: 'blue',
    title: 'Smart Online Booking',
    desc: 'Share your booking link. Clients pick their service, date, and time based on your real availability — no back-and-forth.',
  },
  {
    icon: Users, color: 'violet',
    title: 'Client & Vehicle History',
    desc: 'Every client, every vehicle, every job in one place. See full service history before you pull up to a driveway.',
  },
  {
    icon: FileCheck2, color: 'emerald',
    title: 'Shareable Estimates',
    desc: 'Send estimate links clients can approve with one tap. Status updates automatically — no chasing down replies.',
  },
  {
    icon: FileDown, color: 'teal',
    title: 'PDF Invoices',
    desc: 'Download or email professional invoices with your business name, itemized services, tips, and job duration.',
  },
  {
    icon: Camera, color: 'amber',
    title: 'Before & After Photos',
    desc: 'Capture every transformation. Build a portfolio of your work and protect yourself from damage disputes.',
  },
  {
    icon: ClipboardList, color: 'rose',
    title: 'Condition Reports',
    desc: 'Document pre-existing damage panel by panel before every detail. Choose vehicle type, mark panels, add notes.',
  },
  {
    icon: Star, color: 'cyan',
    title: 'Auto Review Requests',
    desc: 'Prompt clients for reviews automatically after each job. More 5-star reviews with zero extra effort.',
  },
  {
    icon: Timer, color: 'orange',
    title: 'Job Timer & Tip Tracking',
    desc: 'Start a live timer when the job begins, stop it when you\'re done. Log tips and see them reflected in your earnings.',
  },
  {
    icon: Receipt, color: 'red',
    title: 'Expense Tracking',
    desc: 'Log supplies, fuel, and other costs. Net profit is calculated automatically against your monthly revenue.',
  },
  {
    icon: Package, color: 'lime',
    title: 'Inventory Management',
    desc: 'Track your supplies by quantity and unit. Get low-stock alerts on your dashboard before you run out mid-job.',
  },
  {
    icon: Upload, color: 'sky',
    title: 'CSV Client Import',
    desc: 'Already have a client list? Import it in seconds. Your existing data moves in cleanly — no re-entry needed.',
  },
  {
    icon: Car, color: 'purple',
    title: 'Multi-Vehicle Bookings',
    desc: 'Book multiple vehicles under one appointment with individual pricing per vehicle. Perfect for fleet or household jobs.',
  },
]

const PRICING_ITEMS = [
  'Unlimited bookings & clients',
  'Smart online booking link',
  'Client & vehicle history',
  'CSV client import',
  'Shareable estimate approval links',
  'PDF invoices — download or email',
  'Before & after photos',
  'Panel-by-panel condition reports',
  'Job timer & tip tracking',
  'Expense tracking & net profit',
  'Inventory & low stock alerts',
  'Multi-vehicle bookings',
  'Auto review requests',
  'Email reminders',
]

const MOCK_BOOKINGS = [
  { initials: 'RM', name: 'Ryan M.',  service: 'Full Detail',      time: '9:00 AM',  status: 'confirmed', color: 'from-blue-500 to-indigo-500' },
  { initials: 'SK', name: 'Sarah K.', service: 'Interior Only',    time: '12:30 PM', status: 'confirmed', color: 'from-violet-500 to-purple-500' },
  { initials: 'MD', name: 'Mike D.',  service: 'Paint Correction', time: '3:00 PM',  status: 'pending',   color: 'from-emerald-500 to-teal-500' },
]

const ICON_C = {
  blue:    'bg-blue-500/10 text-blue-400 border-blue-500/20',
  violet:  'bg-violet-500/10 text-violet-400 border-violet-500/20',
  emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  teal:    'bg-teal-500/10 text-teal-400 border-teal-500/20',
  amber:   'bg-amber-500/10 text-amber-400 border-amber-500/20',
  rose:    'bg-rose-500/10 text-rose-400 border-rose-500/20',
  cyan:    'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  orange:  'bg-orange-500/10 text-orange-400 border-orange-500/20',
  red:     'bg-red-500/10 text-red-400 border-red-500/20',
  lime:    'bg-lime-500/10 text-lime-400 border-lime-500/20',
  sky:     'bg-sky-500/10 text-sky-400 border-sky-500/20',
  purple:  'bg-purple-500/10 text-purple-400 border-purple-500/20',
}

// ── Scroll reveal ─────────────────────────────────────────────────────────────

function useReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.style.opacity = '1'
          e.target.style.transform = 'translateY(0) scale(1)'
          io.unobserve(e.target)
        }
      }),
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
    )
    document.querySelectorAll('[data-reveal]').forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [])
}

const reveal = (delay = 0) => ({
  'data-reveal': true,
  style: {
    opacity: 0,
    transform: 'translateY(28px) scale(0.99)',
    transition: `opacity 0.6s cubic-bezier(0.16,1,0.3,1) ${delay}s, transform 0.6s cubic-bezier(0.16,1,0.3,1) ${delay}s`,
  },
})

// ── Sub-components ────────────────────────────────────────────────────────────

function AppMockup() {
  return (
    <div className="relative select-none">
      <div className="pointer-events-none absolute -inset-6 rounded-3xl bg-blue-600/10 blur-3xl" />

      {/* Main card */}
      <div className="relative rounded-2xl border border-white/10 bg-[#161929]/90 p-5 shadow-2xl backdrop-blur-xl">
        <div className="mb-4 flex items-center justify-between">
          <span className="text-[13px] font-semibold text-white">Today's Schedule</span>
          <span className="text-[11px] text-slate-500">3 jobs</span>
        </div>

        {/* Stats */}
        <div className="mb-4 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-blue-500/10 p-3">
            <p className="mb-0.5 text-[10px] font-medium text-blue-400">Today's Revenue</p>
            <p className="text-lg font-bold text-white">$485</p>
          </div>
          <div className="rounded-xl bg-emerald-500/10 p-3">
            <p className="mb-0.5 text-[10px] font-medium text-emerald-400">This Month</p>
            <p className="text-lg font-bold text-white">$4,820</p>
          </div>
        </div>

        {/* Booking rows */}
        <div className="space-y-2">
          {MOCK_BOOKINGS.map((b) => (
            <div key={b.name} className="flex items-center gap-3 rounded-xl bg-white/[0.035] p-3">
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${b.color} text-[11px] font-bold text-white`}>
                {b.initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-white">{b.name}</p>
                <p className="truncate text-[11px] text-slate-500">{b.service}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[11px] text-slate-400">{b.time}</p>
                <span className={`text-[10px] font-semibold ${b.status === 'confirmed' ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {b.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Floating notification — bottom-left */}
      <div className="absolute -bottom-5 -left-5 flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#161929] p-3 shadow-xl">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/10">
          <Star size={13} className="fill-amber-400 text-amber-400" />
        </div>
        <div>
          <p className="text-[10px] text-slate-500">New Review</p>
          <p className="text-[12px] font-semibold text-white">★★★★★ "Amazing detail!"</p>
        </div>
      </div>

      {/* Floating notification — top-right */}
      <div className="absolute -right-5 -top-5 flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#161929] p-3 shadow-xl">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10">
          <Check size={13} className="text-emerald-400" strokeWidth={2.5} />
        </div>
        <div>
          <p className="text-[10px] text-slate-500">New Booking</p>
          <p className="text-[12px] font-semibold text-white">Full Detail · Tue 2pm</p>
        </div>
      </div>
    </div>
  )
}

// ── Main ─────────────────────────────────────────────────────────────────────

export default function Landing() {
  useReveal()

  const scrollToFeatures = () =>
    document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#090b12] text-white">

      {/* ── Nav ── */}
      <nav className="fixed left-0 right-0 top-0 z-50 border-b border-white/[0.05] bg-[#090b12]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-500/30">
              <Sparkles size={15} className="text-white" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-white">DetailDesk</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-3 py-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-white"
            >
              Sign In
            </Link>
            <Link
              to="/signup"
              className="rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-1.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition-all hover:from-blue-500 hover:to-indigo-500 hover:-translate-y-px"
            >
              Start Free Trial
            </Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="relative flex min-h-screen items-center pt-20">
        {/* Ambient background */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute left-1/4 top-1/4 h-[700px] w-[700px] -translate-x-1/2 -translate-y-1/4 rounded-full bg-blue-600/8 blur-[140px]" />
          <div className="absolute right-1/4 top-1/2 h-[500px] w-[500px] rounded-full bg-indigo-600/6 blur-[100px]" />
          <div className="absolute bottom-1/4 left-1/3 h-[400px] w-[400px] rounded-full bg-violet-600/5 blur-[90px]" />
        </div>
        {/* Dot grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.12) 1px, transparent 1px)',
            backgroundSize: '30px 30px',
          }}
        />
        {/* Vignette */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#090b12]" />

        <div className="relative mx-auto w-full max-w-6xl px-6 py-16">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">

            {/* Left — copy */}
            <div>
              {/* Badge */}
              <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-blue-500/25 bg-blue-500/8 px-4 py-1.5 text-sm font-medium text-blue-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-400" />
                Built for mobile detailers
              </div>

              {/* Headline */}
              <h1 className="mb-6 text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
                <span className="text-white">Run Your Detailing</span>
                <br />
                <span className="text-white">Business </span>
                <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-violet-400 bg-clip-text text-transparent">
                  Like a Pro
                </span>
              </h1>

              {/* Subheadline */}
              <p className="mb-9 text-lg leading-relaxed text-slate-400 sm:text-xl">
                Smart scheduling, client management, estimates, invoices, condition reports, and more —{' '}
                <span className="text-slate-300">built by a detailer who got tired of juggling tools.</span>
              </p>

              {/* CTAs */}
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/signup"
                  className="group flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-7 py-3.5 text-base font-semibold text-white shadow-xl shadow-blue-500/25 transition-all hover:-translate-y-0.5 hover:from-blue-500 hover:to-indigo-500 hover:shadow-blue-500/40"
                >
                  Start Free Trial
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
                <button
                  onClick={scrollToFeatures}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-7 py-3.5 text-base font-medium text-slate-300 backdrop-blur-sm transition-all hover:bg-white/10 hover:text-white"
                >
                  See How It Works
                  <ChevronDown size={16} />
                </button>
              </div>

              <p className="mt-6 text-sm text-slate-600">
                14-day free trial · No credit card required · Cancel anytime
              </p>
            </div>

            {/* Right — app mockup */}
            <div className="hidden lg:block">
              <AppMockup />
            </div>
          </div>
        </div>

        {/* Scroll cue */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce opacity-25">
          <ChevronDown size={22} className="text-slate-400" />
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" className="relative py-28">
        <div className="mx-auto max-w-6xl px-6">

          <div className="mb-16 text-center" {...reveal()}>
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-blue-400">
              Features
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Everything your detailing business needs
            </h2>
            <p className="mt-4 text-lg text-slate-500">
              Stop juggling apps. DetailDesk handles it all in one clean dashboard.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <div
                key={f.title}
                {...reveal(i * 0.06)}
                className="group rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 backdrop-blur-sm transition-all duration-300 hover:border-white/[0.1] hover:bg-white/[0.04]"
              >
                <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border ${ICON_C[f.color]}`}>
                  <f.icon size={20} />
                </div>
                <h3 className="mb-2 text-[15px] font-semibold text-white">{f.title}</h3>
                <p className="text-sm leading-relaxed text-slate-500">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Social Proof ── */}
      <section className="relative overflow-hidden py-24">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-1/2 h-[500px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-600/5 blur-[100px]" />
        </div>

        <div className="relative mx-auto max-w-3xl px-6">
          <div
            {...reveal()}
            className="rounded-3xl border border-white/[0.07] bg-white/[0.02] p-10 text-center backdrop-blur-sm"
          >
            <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-500/15 to-indigo-500/15">
              <Sparkles size={24} className="text-blue-400" />
            </div>

            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-blue-400">
              Built by a real detailer
            </p>

            <h2 className="mb-6 text-2xl font-bold text-white sm:text-3xl">
              Made for the grind, not the spreadsheet
            </h2>

            <p className="mx-auto max-w-xl text-base leading-relaxed text-slate-400">
              DetailDesk was built by someone who runs a mobile detailing business and got tired of
              juggling texts, spreadsheets, and sticky notes. Every feature was designed around real
              detailing workflows — so you spend less time on admin and more time behind the buffer.
            </p>

            <div className="mt-8 flex items-center justify-center gap-1">
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={16} className="fill-amber-400 text-amber-400" />
              ))}
              <span className="ml-2.5 text-sm text-slate-500">Designed from real field experience</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="pricing" className="py-28">
        <div className="mx-auto max-w-6xl px-6">

          <div className="mb-16 text-center" {...reveal()}>
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-blue-400">
              Pricing
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Simple, transparent pricing
            </h2>
            <p className="mt-4 text-lg text-slate-500">
              One plan. Everything included. No surprises.
            </p>
          </div>

          <div {...reveal(0.1)} className="relative mx-auto max-w-md">
            {/* Outer glow */}
            <div className="pointer-events-none absolute -inset-px rounded-3xl bg-gradient-to-b from-blue-500/20 via-indigo-500/10 to-transparent blur-sm" />

            <div className="relative overflow-hidden rounded-3xl border border-blue-500/20 bg-[#0f1520] p-8 shadow-2xl shadow-blue-500/10">
              {/* Inner shimmer line */}
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-500/40 to-transparent" />

              <div className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-300">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                Most Popular
              </div>

              <h3 className="mb-1 text-xl font-bold text-white">DetailDesk Pro</h3>
              <p className="mb-6 text-sm text-slate-500">Everything you need to run your business</p>

              <div className="mb-8 flex items-baseline gap-1">
                <span className="text-5xl font-extrabold tracking-tight text-white">$29</span>
                <span className="text-lg text-slate-500">/month</span>
              </div>

              <Link
                to="/signup"
                className="mb-8 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-500/20 transition-all hover:from-blue-500 hover:to-indigo-500 hover:shadow-blue-500/30"
              >
                Start Free Trial
                <ArrowRight size={16} />
              </Link>

              <div className="mb-6 border-t border-white/[0.06]" />

              <ul className="space-y-3.5">
                {PRICING_ITEMS.map(item => (
                  <li key={item} className="flex items-center gap-3">
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/10">
                      <Check size={11} className="text-blue-400" strokeWidth={2.5} />
                    </div>
                    <span className="text-sm text-slate-300">{item}</span>
                  </li>
                ))}
              </ul>

              <p className="mt-7 text-center text-xs text-slate-600">
                14-day free trial · No credit card required
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA Banner ── */}
      <section className="py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div {...reveal()} className="relative overflow-hidden rounded-3xl px-10 py-16 text-center shadow-2xl shadow-blue-500/15">
            {/* Gradient fill */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700" />
            {/* Dot overlay */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.15]"
              style={{
                backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.2) 1px, transparent 1px)',
                backgroundSize: '22px 22px',
              }}
            />
            {/* Top shimmer */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />

            <div className="relative">
              <h2 className="mb-4 text-3xl font-bold text-white sm:text-4xl">
                Ready to level up your business?
              </h2>
              <p className="mb-8 text-lg text-blue-100/80">
                Join detailers who run their operation with DetailDesk.
              </p>
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-8 py-3.5 text-base font-semibold text-blue-700 shadow-xl transition-all hover:-translate-y-0.5 hover:bg-blue-50 hover:shadow-2xl"
              >
                Get Started Free
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-white/[0.05] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 px-6 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600">
              <Sparkles size={13} className="text-white" />
            </div>
            <span className="text-sm font-semibold text-slate-400">DetailDesk</span>
          </div>

          <p className="text-sm text-slate-600">
            © {new Date().getFullYear()} DetailDesk. All rights reserved.
          </p>

          <div className="flex gap-5">
            <a href="#" className="text-sm text-slate-600 transition-colors hover:text-slate-400">Privacy</a>
            <a href="#" className="text-sm text-slate-600 transition-colors hover:text-slate-400">Terms</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
