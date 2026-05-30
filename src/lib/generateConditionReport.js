import { jsPDF } from 'jspdf'
import { resolveServiceName } from './resolveService'

const ISSUE_LABELS = {
  scratches:      'Scratches',
  dents:          'Dents',
  paintChips:     'Paint Chips',
  crackedGlass:   'Cracked Glass',
  interiorStains: 'Interior Stains',
  odors:          'Odors',
}

function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}


export function generateConditionReport({ report, booking, clientName, services = [], photos = [] }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const PW  = 210
  const M   = 20
  const CW  = PW - M * 2

  const NAVY  = [15,  23,  42]
  const BLUE  = [59,  130, 246]
  const GRAY  = [100, 116, 135]
  const LGRAY = [226, 232, 240]
  const SLATE = [241, 245, 249]
  const WHITE = [255, 255, 255]
  const TEXT  = [15,  23,  42]
  const DARK  = [30,  41,  59]

  const serviceName = resolveServiceName(booking.serviceId ?? booking.service, services)
  const reportDate  = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  const jobDate     = fmtDate(booking.date)

  let y = 0

  // ── Header bar ──────────────────────────────────────────────────────────────
  doc.setFillColor(...NAVY)
  doc.rect(0, 0, PW, 50, 'F')

  doc.setFillColor(...BLUE)
  doc.roundedRect(M, 14, 10, 10, 2, 2, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...WHITE)
  doc.text('DD', M + 5, 20.8, { align: 'center' })

  doc.setFontSize(17)
  doc.text('DetailDesk', M + 14, 21.5)

  doc.setFontSize(20)
  doc.text('CONDITION REPORT', PW - M, 23, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(148, 163, 184)
  doc.text(`Issued: ${reportDate}`, PW - M, 34, { align: 'right' })

  y = 62

  // ── Client / Job info ────────────────────────────────────────────────────────
  const COL2 = M + CW / 2 + 5

  doc.setFontSize(7.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...BLUE)
  doc.text('CLIENT',      M,    y)
  doc.text('JOB DETAILS', COL2, y)

  y += 5

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...TEXT)
  doc.text(clientName, M, y)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...GRAY)
  doc.text(serviceName, COL2, y)

  y += 5
  doc.text(jobDate, COL2, y)
  y += 12

  doc.setDrawColor(...LGRAY)
  doc.setLineWidth(0.3)
  doc.line(M, y, PW - M, y)
  y += 8

  // ── Damage Panels ─────────────────────────────────────────────────────────────
  const markers = report.damage_locations ?? []
  const isPanelFormat = markers.length > 0 && typeof markers[0] === 'object' && markers[0].panel != null
  const isLegacyZones = markers.length > 0 && typeof markers[0] === 'string'

  const vehicleTypeLabel = { sedan: 'Sedan', suv: 'SUV', truck: 'Truck', van: 'Van' }[report.issues?._vehicleType] ?? ''

  doc.setFontSize(7.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...BLUE)
  doc.text('DAMAGE PANELS', M, y)
  if (vehicleTypeLabel) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...GRAY)
    doc.text(vehicleTypeLabel, PW - M, y, { align: 'right' })
  }
  y += 5

  if (markers.length === 0) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9)
    doc.setTextColor(...GRAY)
    doc.text('No damage panels marked.', M, y)
    y += 12
  } else if (isPanelFormat) {
    const ROW_H = 10
    markers.forEach((m, i) => {
      const isAlt = i % 2 === 0
      if (isAlt) { doc.setFillColor(...SLATE); doc.rect(M, y, CW, ROW_H, 'F') }
      // Panel name
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(...DARK)
      doc.text(m.panel, M + 3, y + 6.5)
      // Note
      if (m.note) {
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(...GRAY)
        const noteX = M + 3 + doc.getTextWidth(m.panel) + 4
        doc.text(`— ${m.note}`, noteX, y + 6.5)
      }
      y += ROW_H
    })
    y += 6
  } else if (isLegacyZones) {
    const LEGACY_LABELS = {
      front_bumper: 'Front Bumper', hood: 'Hood', fender_fl: 'Front Left Fender',
      fender_fr: 'Front Right Fender', door_l: 'Driver Door', door_r: 'Passenger Door',
      roof: 'Roof', fender_rl: 'Rear Left Fender', fender_rr: 'Rear Right Fender',
      trunk: 'Trunk', rear_bumper: 'Rear Bumper',
    }
    const ROW_H = 9
    markers.forEach((zoneId, i) => {
      const isAlt = i % 2 === 0
      if (isAlt) { doc.setFillColor(...SLATE); doc.rect(M, y, CW, ROW_H, 'F') }
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.5)
      doc.setTextColor(...DARK)
      doc.text(LEGACY_LABELS[zoneId] ?? zoneId, M + 3, y + 6)
      y += ROW_H
    })
    y += 6
  } else {
    doc.setFillColor(...SLATE)
    doc.rect(M, y, CW, 12, 'F')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...DARK)
    doc.text(`${markers.length} damage area${markers.length !== 1 ? 's' : ''} marked`, M + 3, y + 7.5)
    y += 16
  }

  // ── Issues ───────────────────────────────────────────────────────────────────
  const issues       = report.issues ?? {}
  const activeIssues = Object.entries(issues).filter(([, v]) => v).map(([k]) => ISSUE_LABELS[k] ?? k)

  doc.setFontSize(7.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...BLUE)
  doc.text('ISSUES FOUND', M, y)
  y += 5

  if (activeIssues.length === 0) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9)
    doc.setTextColor(...GRAY)
    doc.text('No issues checked.', M, y)
    y += 12
  } else {
    const colW = (CW - 10) / 2
    activeIssues.forEach((label, i) => {
      const col = i % 2
      const row = Math.floor(i / 2)
      const cx  = col === 0 ? M : M + colW + 10
      const cy  = y + row * 10

      doc.setFillColor(245, 158, 11)
      doc.circle(cx + 2, cy + 2.5, 1.8, 'F')
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.setTextColor(...TEXT)
      doc.text(label, cx + 6, cy + 4.5)
    })
    y += Math.ceil(activeIssues.length / 2) * 10 + 5
  }

  // ── Notes ────────────────────────────────────────────────────────────────────
  if (report.notes) {
    doc.setDrawColor(...LGRAY)
    doc.setLineWidth(0.3)
    doc.line(M, y, PW - M, y)
    y += 8

    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...BLUE)
    doc.text('NOTES', M, y)
    y += 5

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...GRAY)
    const noteLines = doc.splitTextToSize(report.notes, CW)
    doc.text(noteLines, M, y)
    y += noteLines.length * 4.5 + 8
  }

  // ── Photo count ──────────────────────────────────────────────────────────────
  if (photos.length > 0) {
    doc.setDrawColor(...LGRAY)
    doc.setLineWidth(0.3)
    doc.line(M, y, PW - M, y)
    y += 8

    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...BLUE)
    doc.text('PHOTOS', M, y)
    y += 5

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...GRAY)
    doc.text(`${photos.length} condition photo${photos.length !== 1 ? 's' : ''} on file.`, M, y)
    y += 10
  }

  // ── Signature area ───────────────────────────────────────────────────────────
  y = Math.max(y + 10, 220)
  doc.setDrawColor(...LGRAY)
  doc.setLineWidth(0.3)
  doc.line(M, y, PW - M, y)
  y += 10

  const sigW = (CW - 10) / 2

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...GRAY)
  doc.text('Client Signature',     M,           y)
  doc.text('Technician Signature', M + sigW + 10, y)

  y += 14
  doc.setDrawColor(...LGRAY)
  doc.setLineWidth(0.4)
  doc.line(M,             y, M + sigW,    y)
  doc.line(M + sigW + 10, y, PW - M,      y)

  y += 4
  doc.setFontSize(7)
  doc.text(jobDate, M,             y)
  doc.text(jobDate, M + sigW + 10, y)

  // ── Footer ───────────────────────────────────────────────────────────────────
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(148, 163, 184)
  doc.text('Generated by DetailDesk', PW / 2, 285, { align: 'center' })

  doc.save(`ConditionReport-${booking.id.slice(-8).toUpperCase()}.pdf`)
}
