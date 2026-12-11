// A detailer's brand color replaces the accent on their booking page.
// White text sits on the accent (buttons, checked boxes), so a color is only
// used when white on it passes WCAG AA (4.5:1).

const HEX = /^#[0-9a-f]{6}$/i

const toRgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const mix = (rgb, to, amount) => rgb.map(c => Math.round(c + (to - c) * amount))

export function contrastWithWhite(hex) {
  const [r, g, b] = toRgb(hex).map(c => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05)
}

export const isUsableBrandColor = (hex) => typeof hex === 'string' && HEX.test(hex) && contrastWithWhite(hex) >= 4.5

// CSS variables for a style prop, or undefined to keep the default accent.
export function brandStyle(hex) {
  if (!isUsableBrandColor(hex)) return undefined
  const rgb = toRgb(hex)
  return {
    '--accent':       rgb.join(' '),
    '--accent-hover': mix(rgb, 0, 0.15).join(' '),
    '--accent-tint':  mix(rgb, 255, 0.92).join(' '),
  }
}

export const BRAND_PRESETS = ['#2563EB', '#0F766E', '#15803D', '#B91C1C', '#C2410C', '#7C3AED', '#111827']
