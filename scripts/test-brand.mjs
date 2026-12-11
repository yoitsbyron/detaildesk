// Run with: node scripts/test-brand.mjs
import assert from 'node:assert/strict'
import { contrastWithWhite, isUsableBrandColor, brandStyle, BRAND_PRESETS } from '../src/lib/brand.js'

assert.ok(Math.abs(contrastWithWhite('#000000') - 21) < 0.01)
assert.ok(Math.abs(contrastWithWhite('#ffffff') - 1) < 0.01)
for (const c of BRAND_PRESETS) assert.ok(isUsableBrandColor(c), c + ' should pass')
for (const bad of ['#FACC15', '#ffffff', 'red', '#12345', '', null, undefined, '#2563EB; color:red']) {
  assert.equal(brandStyle(bad), undefined, String(bad))
}
assert.deepEqual(brandStyle('#2563EB'), { '--accent': '37 99 235', '--accent-hover': '31 84 200', '--accent-tint': '238 243 253' })
console.log('ok  brand colors')
