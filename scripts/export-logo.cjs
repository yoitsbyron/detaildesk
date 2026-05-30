// Renders detaildesk-icon.png (2000×2000) and detaildesk-logo.png (2000×600)
// Run locally only — not part of the Vercel build.
// Before first run: npm install --no-save @napi-rs/canvas @napi-rs/canvas-darwin-arm64

const { createCanvas, Path2D } = require('@napi-rs/canvas')
const fs   = require('fs')
const path = require('path')

const ROOT   = path.join(__dirname, '..')
const NAVY   = '#0f1117'
const BLUE_0 = '#3b82f6'
const BLUE_1 = '#4f46e5'

// Lucide Sparkles icon — exact paths from lucide-react@0.441.0
const SPARKLE_PATHS = [
  'M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z',
  'M20 3v4',
  'M22 5h-4',
  'M4 17v2',
  'M5 18H3',
]

// Universal rounded rect (avoids roundRect() browser-compat issues)
function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y,     x + w, y + r,     r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x,     y + h, x,     y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x,     y,     x + r, y,         r)
  ctx.closePath()
}

// Blue gradient rounded rect
function fillBox(ctx, x, y, w, h, r) {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h)
  grad.addColorStop(0, BLUE_0)
  grad.addColorStop(1, BLUE_1)
  ctx.fillStyle = grad
  roundedRect(ctx, x, y, w, h, r)
  ctx.fill()
}

// Sparkles icon
// x,y  = top-left of the 24-unit Lucide coordinate space
// iconPx = desired rendered pixel size of that 24-unit space
function drawSparkles(ctx, x, y, iconPx) {
  const scale = iconPx / 24
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.strokeStyle  = 'white'
  ctx.lineWidth    = 1.6   // in 24-unit coords → appears as 1.6*scale screen px
  ctx.lineCap      = 'round'
  ctx.lineJoin     = 'round'
  for (const d of SPARKLE_PATHS) {
    ctx.stroke(new Path2D(d))
  }
  ctx.restore()
}

// ── Icon  2000 × 2000 ────────────────────────────────────────────────────────
// SVG viewBox is 72×72: 8px padding, 56×56 icon box, sparkles 30×30 at (21,21)

function renderIcon() {
  const SIZE = 2000
  const K    = SIZE / 72        // px per viewBox unit

  const canvas = createCanvas(SIZE, SIZE)
  const ctx    = canvas.getContext('2d')

  ctx.fillStyle = NAVY
  ctx.fillRect(0, 0, SIZE, SIZE)

  fillBox(ctx, 8*K, 8*K, 56*K, 56*K, 13*K)
  drawSparkles(ctx, 21*K, 21*K, 30*K)

  return canvas
}

// ── Logo  2000 × 600 ─────────────────────────────────────────────────────────
// SVG viewBox is 208×72: same icon layout, text at (76,36) font-size=22

function renderLogo() {
  const W = 2000, H = 600
  const K = H / 72              // scale to fit height; viewBox was 208×72

  const canvas = createCanvas(W, H)
  const ctx    = canvas.getContext('2d')

  ctx.fillStyle = NAVY
  ctx.fillRect(0, 0, W, H)

  // Icon box
  fillBox(ctx, 8*K, 8*K, 56*K, 56*K, 13*K)
  drawSparkles(ctx, 21*K, 21*K, 30*K)

  // Wordmark
  const fontSize = Math.round(22 * K)
  ctx.font         = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Helvetica, Arial, sans-serif`
  ctx.fillStyle    = 'white'
  ctx.textBaseline = 'middle'
  ctx.fillText('DetailDesk', 76*K, 36*K)

  return canvas
}

// ── Export ───────────────────────────────────────────────────────────────────

const icon = renderIcon()
fs.writeFileSync(path.join(ROOT, 'detaildesk-icon.png'), icon.toBuffer('image/png'))
console.log('✓  detaildesk-icon.png  2000×2000')

const logo = renderLogo()
fs.writeFileSync(path.join(ROOT, 'detaildesk-logo.png'), logo.toBuffer('image/png'))
console.log('✓  detaildesk-logo.png  2000×600')
