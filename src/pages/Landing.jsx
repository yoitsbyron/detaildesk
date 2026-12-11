import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, MapPin, Phone, Play } from 'lucide-react'
import { Wordmark, Button, Card, Chip } from '../components/ui'
import { calcQuote, resolveQuoteSettings, SIZE_OPTIONS, CONDITION_OPTIONS, formatMoney } from '../lib/quote'
import { FREE_LIMITS } from '../lib/planLimits'

// shortcut: founder photo slot is empty until Byron supplies one; drop the file in public/ and set the path.
const FOUNDER_PHOTO = null

// Example detailer for the live demo. Labeled "Example" on the page.
const DEMO_SERVICES = [
  { id: 'full', name: 'Full detail', note: 'Inside and out, about 4 hours', price: 190 },
  { id: 'int', name: 'Interior detail', note: 'Vacuum, shampoo, wipe-down', price: 120 },
  { id: 'ext', name: 'Wash and wax', note: 'Hand wash, clay, spray wax', price: 90 },
]
const DEMO_SETTINGS = resolveQuoteSettings(null) // the app's real default surcharges

const FREE_ITEMS = [
  `Up to ${FREE_LIMITS.clients} clients, ${FREE_LIMITS.bookings} bookings and ${FREE_LIMITS.estimates} estimates`,
  'Calendar and job scheduling',
  'Job timer and tip tracking',
  'PDF invoices',
  'Expenses and inventory',
  'Text reminders to customers before each job',
]
const PRO_ITEMS = [
  'Unlimited clients, bookings and estimates',
  'Your booking page with instant quotes',
  'A text confirmation when a customer books',
  'Estimates customers approve with one tap',
  'Condition reports and job photos',
  'Email invoices',
]
const EVERYTHING_ELSE = [
  'Expenses and net profit',
  'Inventory with low-stock alerts',
  'Employees and time off',
  'CSV client import',
  'Google review requests after the job',
  'Google Calendar sync',
  'Several vehicles in one booking',
  'Client and vehicle history',
]

function Segmented({ label, options, value, onChange, extra }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[13px] font-semibold text-ink">{label}</legend>
      <div className="grid grid-cols-2 gap-1.5">
        {options.map((o) => {
          const on = o.id === value
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.id)}
              className={`rounded-field border px-2.5 py-2 text-left text-[13px] leading-tight transition-colors ${
                on ? 'border-accent bg-accent-tint text-ink' : 'border-line bg-surface text-ink-2 hover:border-ink/20'
              }`}
            >
              <span className="block font-medium">{o.label}</span>
              <span className="tabular block text-[12px] text-muted">{extra(o.id)}</span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

// A working copy of the customer booking page's quote step, using the same math the server uses.
function BookingDemo() {
  const [picked, setPicked] = useState(['full'])
  const [sizeId, setSizeId] = useState('suv')
  const [conditionId, setConditionId] = useState('moderate')
  const services = DEMO_SERVICES.filter((s) => picked.includes(s.id))
  const quote = calcQuote({ services, sizeId, conditionId, settings: DEMO_SETTINGS })
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  return (
    <div className="mx-auto w-full max-w-[360px]">
      <p className="mb-3 text-center text-sm text-ink-2">
        <Chip className="mr-2">Example booking page</Chip>Tap to try it.
      </p>
      <div className="overflow-hidden rounded-[2.25rem] border-[10px] border-ink bg-surface shadow-[0_24px_48px_-12px_rgba(17,24,39,0.25)]">
        <div className="border-b border-line px-5 pb-4 pt-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">PS</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">Pine State Detailing</p>
              <p className="truncate text-[13px] text-muted">Augusta and Hallowell, ME</p>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-ink-2" aria-hidden="true">
              <Phone size={16} />
            </span>
          </div>
        </div>

        <div className="space-y-5 px-5 py-5">
          <fieldset>
            <legend className="mb-2 text-[13px] font-semibold text-ink">Service</legend>
            <div className="space-y-1.5">
              {DEMO_SERVICES.map((s) => {
                const on = picked.includes(s.id)
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(s.id)}
                    className={`flex w-full items-center gap-3 rounded-field border px-3 py-2.5 text-left transition-colors ${
                      on ? 'border-accent bg-accent-tint' : 'border-line hover:border-ink/20'
                    }`}
                  >
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? 'border-accent bg-accent text-white' : 'border-line bg-surface'}`}>
                      {on && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-medium text-ink">{s.name}</span>
                      <span className="block truncate text-[12px] text-muted">{s.note}</span>
                    </span>
                    <span className="tabular text-[14px] font-medium text-ink">{formatMoney(s.price)}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>

          <Segmented
            label="Vehicle"
            options={SIZE_OPTIONS}
            value={sizeId}
            onChange={setSizeId}
            extra={(id) => (DEMO_SETTINGS.size_surcharges[id] ? `+$${DEMO_SETTINGS.size_surcharges[id]}` : 'Base price')}
          />
          <Segmented
            label="Condition"
            options={CONDITION_OPTIONS.map((o) => ({ ...o, label: o.label }))}
            value={conditionId}
            onChange={setConditionId}
            extra={(id) => (DEMO_SETTINGS.condition_pct[id] ? `+${DEMO_SETTINGS.condition_pct[id]}%` : 'No extra')}
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line bg-canvas px-5 py-4">
          <div>
            <p className="text-[12px] text-muted">Your price</p>
            <p aria-live="polite" className="text-2xl font-bold tracking-tight text-ink">
              <span key={quote.total} className="tabular inline-block animate-fade-in-up motion-reduce:animate-none">{formatMoney(quote.total)}</span>
            </p>
          </div>
          <span className="rounded-card bg-accent px-4 py-2.5 text-[14px] font-semibold text-white" aria-hidden="true">
            Request booking
          </span>
        </div>
      </div>
    </div>
  )
}

function FeatureRow({ title, body, pro, children, flip }) {
  return (
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-16">
      <div className={flip ? 'md:order-2' : ''}>
        <h3 className="text-2xl font-bold tracking-tight text-ink">
          {title}
          {pro && <Chip className="ml-3 align-middle">Pro</Chip>}
        </h3>
        <p className="mt-3 max-w-md text-lg leading-relaxed text-ink-2">{body}</p>
      </div>
      <div className={flip ? 'md:order-1' : ''}>{children}</div>
    </div>
  )
}

function CarMarks() {
  const marks = [[17, 120], [60, 231], [60, 74]] // driver door, rear bumper, windshield
  const line = { fill: 'none', stroke: '#111827', strokeWidth: 1.5 }
  return (
    <svg viewBox="0 0 120 244" className="mx-auto my-4 h-56" role="img" aria-label="Top view of a car with three marked damage spots">
      {[[10, 44], [100, 44], [10, 176], [100, 176]].map(([x, y]) => (
        <rect key={`${x}${y}`} x={x - 6} y={y} width="12" height="30" rx="4" fill="#111827" />
      ))}
      <path d="M60 6 C34 6 20 14 18 34 L16 210 C17 228 32 236 60 236 C88 236 103 228 104 210 L102 34 C100 14 86 6 60 6 Z" fill="#F7F8FA" stroke="#111827" strokeWidth="2" />
      <path d="M17 84 L5 78 L7 90 Z M103 84 L115 78 L113 90 Z" fill="#111827" />
      <path d="M26 66 Q60 56 94 66 L88 94 Q60 88 32 94 Z" fill="#fff" {...line} />
      <rect x="32" y="96" width="56" height="72" rx="6" {...line} />
      <path d="M32 170 Q60 176 88 170 L92 192 Q60 200 28 192 Z" fill="#fff" {...line} />
      <path d="M36 22 Q60 16 84 22 M18 124 L102 124" {...line} strokeDasharray="3 3" />
      {marks.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="9" fill="rgb(var(--accent))" stroke="#fff" strokeWidth="2" />
          <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">{i + 1}</text>
        </g>
      ))}
    </svg>
  )
}

function Row({ label, value, strong }) {
  return (
    <div className="flex items-center justify-between border-t border-line py-2.5 text-[15px] first:border-0">
      <span className="text-ink-2">{label}</span>
      <span className={`tabular ${strong ? 'font-semibold text-ink' : 'text-ink'}`}>{value}</span>
    </div>
  )
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link to="/" aria-label="DetailDesk home"><Wordmark /></Link>
          <nav className="flex items-center gap-1 sm:gap-2">
            <a href="#pricing" className="hidden rounded-card px-3 py-2 text-sm font-medium text-ink-2 hover:text-ink sm:block">Pricing</a>
            <Button as={Link} to="/login" variant="ghost">Log in</Button>
            <Button as={Link} to="/signup" className="hidden sm:inline-flex">Get started</Button>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="border-b border-line bg-canvas">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1fr_400px] lg:gap-20 lg:py-12">
            <div>
              <h1 className="text-[2.75rem] font-bold leading-[1.04] tracking-[-0.03em] text-ink sm:text-6xl">
                Book more jobs while your hands are wet.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-2 sm:text-xl">
                A booking page and job tracker for mobile detailers: customers get a price for their car and book an open time, and you run the job from your phone.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button as={Link} to="/signup" size="lg" className="w-full sm:w-auto">
                  Set up your booking page <ArrowRight size={18} />
                </Button>
                <Button as="a" href="#pricing" size="lg" variant="secondary" className="w-full sm:w-auto">See pricing</Button>
              </div>
              <p className="mt-4 text-sm text-muted">Free to start. Your booking page is part of Pro, $29 a month.</p>
            </div>
            <BookingDemo />
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
          <h2 className="max-w-2xl text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Stop quoting in the DMs.
          </h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
            {[
              ['Add your services', 'Your prices, how much extra for an SUV or a truck, and how much for a car that’s rough inside.'],
              ['Share your link', 'Bio, texts, Google profile, the back of your business card. It works on any phone.'],
              ['Show up to booked jobs', 'Each booking lands on your calendar with the car, the address and the price already agreed.'],
            ].map(([t, b], i) => (
              <li key={t} className="border-t-2 border-ink pt-5">
                <h3 className="text-xl font-semibold text-ink"><span className="tabular mr-2 text-muted">{i + 1}</span>{t}</h3>
                <p className="mt-2 leading-relaxed text-ink-2">{b}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* What you see */}
        <section className="border-y border-line bg-canvas">
          <div className="mx-auto max-w-6xl space-y-20 px-5 py-20 sm:px-8 lg:space-y-28 lg:py-28">
            <h2 className="max-w-2xl text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Then run the job from your phone.
            </h2>

            <FeatureRow title="Today, first thing" body="Open the app and the next job is on top: the time, the car, the address with a map button, and a button to start the clock.">
              <Card className="p-6 shadow-[0_8px_24px_-12px_rgba(17,24,39,0.18)]">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-ink">Next job <Chip className="ml-2">Example</Chip></p>
                  <Chip tone="ok">Confirmed</Chip>
                </div>
                <p className="tabular mt-3 text-3xl font-bold tracking-tight text-ink">9:00 AM</p>
                <p className="mt-1 text-ink-2">Full detail · SUV / Crossover · Moderate</p>
                <p className="mt-1 flex items-center gap-1.5 text-ink-2"><MapPin size={15} /> 22 Example Rd, Hallowell</p>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <Button variant="secondary" tabIndex={-1} aria-hidden="true"><MapPin size={16} /> Map</Button>
                  <Button tabIndex={-1} aria-hidden="true"><Play size={16} /> Start timer</Button>
                </div>
              </Card>
            </FeatureRow>

            <FeatureRow flip pro title="Condition reports before you touch it" body="Walk around the car, tap where the damage is, add photos. If someone says you scratched their door, you have the report with their car on it.">
              <Card className="p-6 shadow-[0_8px_24px_-12px_rgba(17,24,39,0.18)]">
                <p className="flex items-center justify-between text-sm font-semibold text-ink">Condition report · 2021 Toyota RAV4 <Chip>Example</Chip></p>
                <CarMarks />
                <div className="mt-4">
                  <Row label="1. Driver door" value="Scratch" />
                  <Row label="2. Rear bumper" value="Paint chip" />
                  <Row label="3. Windshield" value="Crack" />
                  <Row label="Photos" value="6" strong />
                </div>
              </Card>
            </FeatureRow>

            <FeatureRow title="Timer, tip and invoice" body="Start the timer when you start, log the tip when they hand it over, and send the invoice before you pack up.">
              <Card className="p-6 shadow-[0_8px_24px_-12px_rgba(17,24,39,0.18)]">
                <p className="flex items-center justify-between text-sm font-semibold text-ink">Job summary <Chip>Example</Chip></p>
                <div className="mt-4">
                  <Row label="Time on job" value="3:52:10" />
                  <Row label="Full detail" value="$190.00" />
                  <Row label="Vehicle size: SUV / Crossover" value="$30.00" />
                  <Row label="Condition: Moderate (+10%)" value="$19.00" />
                  <Row label="Tip" value="$25.00" />
                  <Row label="Total" value="$264.00" strong />
                </div>
              </Card>
            </FeatureRow>
          </div>
        </section>

        {/* Founder */}
        <section className="bg-ink text-white">
          <div className={`mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 sm:px-8 lg:py-24 ${FOUNDER_PHOTO ? 'md:grid-cols-[320px_1fr]' : ''}`}>
            {FOUNDER_PHOTO && (
              <img src={FOUNDER_PHOTO} alt="Byron on a detailing job" className="aspect-[4/5] w-full rounded-card object-cover" />
            )}
            <div className="max-w-2xl">
              <p className="text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">
                “I ran a mobile detailing business in Augusta, Maine. I built this because I got tired of juggling texts,
                spreadsheets and sticky notes.”
              </p>
              <p className="mt-6 text-white/70">Byron, who made DetailDesk</p>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-20 sm:px-8 lg:py-28">
          <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Pricing</h2>
          <p className="mt-3 max-w-xl text-lg text-ink-2">Start free. Move to Pro when you want your booking page live.</p>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <Card className="p-7">
              <h3 className="text-lg font-semibold text-ink">Free</h3>
              <p className="mt-2 text-4xl font-bold tracking-tight text-ink">$0</p>
              <ul className="mt-6 space-y-3">
                {FREE_ITEMS.map((t) => (
                  <li key={t} className="flex gap-3 text-ink-2"><Check size={18} className="mt-0.5 shrink-0 text-ink" />{t}</li>
                ))}
              </ul>
              <Button as={Link} to="/signup" variant="secondary" size="lg" className="mt-8 w-full">Start free</Button>
            </Card>
            <Card className="border-ink p-7">
              <h3 className="text-lg font-semibold text-ink">Pro</h3>
              <p className="mt-2 text-4xl font-bold tracking-tight text-ink">$29<span className="text-lg font-medium text-muted"> / month</span></p>
              <ul className="mt-6 space-y-3">
                {PRO_ITEMS.map((t) => (
                  <li key={t} className="flex gap-3 text-ink-2"><Check size={18} className="mt-0.5 shrink-0 text-accent" />{t}</li>
                ))}
              </ul>
              <Button as={Link} to="/signup" size="lg" className="mt-8 w-full">Set up your booking page</Button>
            </Card>
          </div>
        </section>

        {/* Everything else */}
        <section className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-8 md:grid-cols-[1fr_2fr]">
            <h2 className="text-2xl font-bold tracking-tight text-ink">Also in the app</h2>
            <ul className="grid gap-x-10 gap-y-3 sm:grid-cols-2">
              {EVERYTHING_ELSE.map((t) => (
                <li key={t} className="border-b border-line pb-3 text-ink-2">{t}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* Close */}
        <section className="border-t border-line bg-canvas">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-16 sm:px-8 md:flex-row md:items-center">
            <h2 className="text-3xl font-bold tracking-tight text-ink">Set up your booking page tonight.</h2>
            <Button as={Link} to="/signup" size="lg">Get started <ArrowRight size={18} /></Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Wordmark size={22} className="text-ink" />
          <p>© {new Date().getFullYear()} DetailDesk. Made by a detailer in Maine.</p>
        </div>
      </footer>
    </div>
  )
}
