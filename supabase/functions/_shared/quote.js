// Instant-quote pricing. This one file is used by BOTH the browser
// (via src/lib/quote.js) and the public-booking edge function, so the price a
// customer sees and the price the server saves always come from the same math.
// Keep it plain JavaScript with no imports so it runs in Vite and in Deno.

export const SIZE_OPTIONS = [
  { id: 'sedan', label: 'Sedan / Coupe' },
  { id: 'suv',   label: 'SUV / Crossover' },
  { id: 'truck', label: 'Truck' },
  { id: 'van',   label: 'Van / 3-Row' },
]

export const CONDITION_OPTIONS = [
  { id: 'light',    label: 'Light',    hint: 'Regular upkeep, light dust and dirt' },
  { id: 'moderate', label: 'Moderate', hint: 'Visible dirt, crumbs or light stains' },
  { id: 'heavy',    label: 'Heavy',    hint: 'Pet hair, heavy stains, mud or sand' },
]

export const DEFAULT_QUOTE_SETTINGS = {
  enabled: true,
  size_surcharges: { sedan: 0, suv: 30, truck: 25, van: 40 }, // dollars, added once per booking
  condition_pct:   { light: 0, moderate: 10, heavy: 25 },     // percent of the services subtotal
}

const MAX_SURCHARGE = 10000
const MAX_PCT       = 300

function toMoney(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100
}

function clampNumber(value, fallback, max) {
  if (value === '' || value === null || value === undefined) return fallback
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return fallback
  return Math.min(n, max)
}

// Turns whatever is stored in profiles.quote_settings (null, partial, or junk)
// into a complete, safe settings object.
export function resolveQuoteSettings(raw) {
  const src   = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const sizes = src.size_surcharges && typeof src.size_surcharges === 'object' ? src.size_surcharges : {}
  const conds = src.condition_pct   && typeof src.condition_pct   === 'object' ? src.condition_pct   : {}

  const size_surcharges = {}
  for (const { id } of SIZE_OPTIONS) {
    size_surcharges[id] = toMoney(clampNumber(sizes[id], DEFAULT_QUOTE_SETTINGS.size_surcharges[id], MAX_SURCHARGE))
  }
  const condition_pct = {}
  for (const { id } of CONDITION_OPTIONS) {
    condition_pct[id] = toMoney(clampNumber(conds[id], DEFAULT_QUOTE_SETTINGS.condition_pct[id], MAX_PCT))
  }

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_QUOTE_SETTINGS.enabled,
    size_surcharges,
    condition_pct,
  }
}

// Settings used when instant quotes are off or not set up: flat service pricing.
export const QUOTES_OFF = { ...resolveQuoteSettings(null), enabled: false }

// services: [{ id, name, price }] already chosen by the customer.
// Returns { ok, error, enabled, servicesTotal, sizeSurcharge, conditionSurcharge,
//           total, sizeLabel, conditionLabel, lineItems }.
// lineItems are the extra charges in the { name, price } shape that
// bookings.custom_items already uses, so the rest of the app totals them as-is.
export function calcQuote({ services, sizeId, conditionId, settings }) {
  const cfg  = settings ?? QUOTES_OFF
  const list = Array.isArray(services) ? services : []
  const servicesTotal = toMoney(list.reduce((sum, s) => sum + (Number(s?.price) || 0), 0))

  const base = {
    ok: true, error: null, enabled: !!cfg.enabled,
    servicesTotal, sizeSurcharge: 0, conditionSurcharge: 0, total: servicesTotal,
    sizeLabel: null, conditionLabel: null, lineItems: [],
  }
  if (!cfg.enabled) return base

  const size      = SIZE_OPTIONS.find(o => o.id === sizeId)
  const condition = CONDITION_OPTIONS.find(o => o.id === conditionId)
  if (!size)      return { ...base, ok: false, error: 'vehicle_size_required' }
  if (!condition) return { ...base, ok: false, error: 'condition_required' }

  const pct                = Number(cfg.condition_pct?.[condition.id]) || 0
  const sizeSurcharge      = list.length ? toMoney(Number(cfg.size_surcharges?.[size.id]) || 0) : 0
  const conditionSurcharge = toMoney(servicesTotal * pct / 100)

  const lineItems = []
  if (sizeSurcharge > 0)      lineItems.push({ name: `Vehicle size: ${size.label}`, price: sizeSurcharge })
  if (conditionSurcharge > 0) lineItems.push({ name: `Condition: ${condition.label} (+${pct}%)`, price: conditionSurcharge })

  return {
    ...base,
    sizeSurcharge,
    conditionSurcharge,
    total: toMoney(servicesTotal + sizeSurcharge + conditionSurcharge),
    sizeLabel: size.label,
    conditionLabel: condition.label,
    lineItems,
  }
}

export function formatMoney(n) {
  const v = Number(n) || 0
  return '$' + (Number.isInteger(v) ? String(v) : v.toFixed(2))
}
