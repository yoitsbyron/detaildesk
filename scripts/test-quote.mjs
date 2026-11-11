// Run with: node scripts/test-quote.mjs
import assert from 'node:assert/strict'
import { calcQuote, resolveQuoteSettings, QUOTES_OFF, DEFAULT_QUOTE_SETTINGS, formatMoney, SIZE_OPTIONS, CONDITION_OPTIONS } from '../supabase/functions/_shared/quote.js'
const D = resolveQuoteSettings(null)
const full = { id: 'a', name: 'Full Detail', price: 250 }, pet = { id: 'b', name: 'Pet Hair', price: 50 }
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok  ' + name) }

t('defaults resolve from null/junk', () => {
  assert.deepEqual(D, DEFAULT_QUOTE_SETTINGS)
  for (const junk of [undefined, 'x', 5, [], { size_surcharges: 'no', condition_pct: [] }]) assert.deepEqual(resolveQuoteSettings(junk), DEFAULT_QUOTE_SETTINGS)
})
t('sedan + light = flat price, no line items', () => {
  const q = calcQuote({ services: [full], sizeId: 'sedan', conditionId: 'light', settings: D })
  assert.equal(q.ok, true); assert.equal(q.total, 250); assert.deepEqual(q.lineItems, [])
})
t('SUV + heavy on $300 of services', () => {
  const q = calcQuote({ services: [full, pet], sizeId: 'suv', conditionId: 'heavy', settings: D })
  assert.equal(q.servicesTotal, 300); assert.equal(q.sizeSurcharge, 30); assert.equal(q.conditionSurcharge, 75); assert.equal(q.total, 405)
  assert.deepEqual(q.lineItems, [{ name: 'Vehicle size: SUV / Crossover', price: 30 }, { name: 'Condition: Heavy (+25%)', price: 75 }])
})
t('line items + services always add up to total', () => {
  for (const s of SIZE_OPTIONS) for (const c of CONDITION_OPTIONS) for (const price of [0, 19.99, 60, 149.95, 333.33]) {
    const q = calcQuote({ services: [{ id: 'x', price }], sizeId: s.id, conditionId: c.id, settings: D })
    const sum = Math.round((q.servicesTotal + q.lineItems.reduce((a, i) => a + i.price, 0)) * 100) / 100
    assert.equal(sum, q.total, `${s.id}/${c.id}/${price}`)
    assert.ok(Math.abs(q.total * 100 - Math.round(q.total * 100)) < 1e-6, 'total has at most 2 decimals')
  }
})
t('cent rounding', () => {
  const q = calcQuote({ services: [{ id: 'x', price: 33.33 }], sizeId: 'sedan', conditionId: 'moderate', settings: D })
  assert.equal(q.conditionSurcharge, 3.33); assert.equal(q.total, 36.66)
})
t('missing or bogus size/condition is rejected when enabled', () => {
  assert.equal(calcQuote({ services: [full], sizeId: '', conditionId: 'light', settings: D }).error, 'vehicle_size_required')
  assert.equal(calcQuote({ services: [full], sizeId: 'limo', conditionId: 'light', settings: D }).error, 'vehicle_size_required')
  assert.equal(calcQuote({ services: [full], sizeId: 'suv', conditionId: null, settings: D }).error, 'condition_required')
  assert.equal(calcQuote({ services: [full], sizeId: '__proto__', conditionId: 'constructor', settings: D }).ok, false)
})
t('disabled = flat pricing, size/condition ignored', () => {
  for (const settings of [QUOTES_OFF, null, undefined, { ...D, enabled: false }]) {
    const q = calcQuote({ services: [full, pet], sizeId: 'van', conditionId: 'heavy', settings })
    assert.equal(q.ok, true); assert.equal(q.enabled, false); assert.equal(q.total, 300); assert.deepEqual(q.lineItems, [])
  }
})
t('custom settings, partial settings, clamping', () => {
  const s = resolveQuoteSettings({ enabled: true, size_surcharges: { suv: '45.5', van: -10, truck: 'abc', sedan: 99999999 }, condition_pct: { heavy: 40, moderate: '', light: 1000 } })
  assert.equal(s.size_surcharges.suv, 45.5); assert.equal(s.size_surcharges.van, 40); assert.equal(s.size_surcharges.truck, 25); assert.equal(s.size_surcharges.sedan, 10000)
  assert.equal(s.condition_pct.heavy, 40); assert.equal(s.condition_pct.moderate, 10); assert.equal(s.condition_pct.light, 300)
  assert.equal(resolveQuoteSettings({ enabled: false }).enabled, false)
  assert.equal(resolveQuoteSettings({ enabled: 'yes' }).enabled, true)
  const zero = resolveQuoteSettings({ size_surcharges: { suv: 0 }, condition_pct: { heavy: 0 } })
  assert.equal(zero.size_surcharges.suv, 0); assert.equal(zero.condition_pct.heavy, 0)
})
t('no services: no size surcharge, total 0; bad prices count as 0', () => {
  assert.equal(calcQuote({ services: [], sizeId: 'van', conditionId: 'heavy', settings: D }).total, 0)
  assert.equal(calcQuote({ services: [{ id: 'x', price: 'abc' }, { id: 'y' }, null], sizeId: 'sedan', conditionId: 'light', settings: D }).total, 0)
})
t('formatMoney', () => { assert.equal(formatMoney(405), '$405'); assert.equal(formatMoney(36.66), '$36.66'); assert.equal(formatMoney(36.6), '$36.60'); assert.equal(formatMoney(undefined), '$0') })
console.log(`\n${n} tests passed`)
