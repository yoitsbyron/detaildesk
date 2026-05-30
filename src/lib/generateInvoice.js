import { jsPDF } from 'jspdf'
import { SERVICES } from '../data/estimateData'
import { resolveServiceName } from './resolveService'

function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

function fmtTime(t) {
  const [h, mn] = t.split(':').map(Number)
  const period  = h < 12 ? 'AM' : 'PM'
  const display = h === 0 ? 12 : h > 12 ? h - 12 : h
  return `${display}:${String(mn).padStart(2, '0')} ${period}`
}

// ─── Main export ──────────────────────────────────────────────────────────────
export function generateInvoice({ booking, client, vehicle, vehiclesServices, profile, userEmail, services = [] }) {
  const doc   = new jsPDF({ unit: 'mm', format: 'a4' })
  const PW    = 210          // page width
  const M     = 20           // margin
  const CW    = PW - M * 2   // content width = 170 mm
  const COL2  = M + CW / 2 + 5

  const invoiceNum   = `INV-${booking.id.slice(-8).toUpperCase()}`
  const issuedDate   = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  const serviceName  = resolveServiceName(booking.serviceId ?? booking.service, services)
  const clientName   = client?.name || booking.client || '—'
  const firstName    = clientName.split(' ')[0]
  const businessName = profile?.business_name || 'Your Business'

  // RGB color palette
  const NAVY  = [15,  23,  42 ]
  const BLUE  = [59,  130, 246]
  const GRAY  = [100, 116, 135]
  const LGRAY = [226, 232, 240]
  const SLATE = [241, 245, 249]
  const WHITE = [255, 255, 255]
  const DARK  = [30,  41,  59 ]
  const TEXT  = [15,  23,  42 ]

  let y = 0

  // ── Header bar ──────────────────────────────────────────────────────────────
  doc.setFillColor(...NAVY)
  doc.rect(0, 0, PW, 50, 'F')

  // Logo mark
  doc.setFillColor(...BLUE)
  doc.roundedRect(M, 14, 10, 10, 2, 2, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...WHITE)
  doc.text('DD', M + 5, 20.8, { align: 'center' })

  // Brand name
  doc.setFontSize(17)
  doc.text('DetailDesk', M + 14, 21.5)

  // "INVOICE" — right side
  doc.setFontSize(26)
  doc.text('INVOICE', PW - M, 23, { align: 'right' })

  // Invoice number + date
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(148, 163, 184)
  doc.text(invoiceNum,            PW - M, 31, { align: 'right' })
  doc.text(`Issued: ${issuedDate}`, PW - M, 37, { align: 'right' })

  y = 62

  // ── From / Bill To ──────────────────────────────────────────────────────────
  // Section labels
  doc.setFontSize(7.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...BLUE)
  doc.text('FROM',    M,    y)
  doc.text('BILL TO', COL2, y)

  y += 5

  // Business name / Client name
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...TEXT)
  doc.text(businessName, M,    y)
  doc.text(clientName,   COL2, y)

  y += 5
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...GRAY)

  let fromY = y
  if (profile?.full_name) { doc.text(profile.full_name, M, fromY); fromY += 4.5 }
  if (userEmail)           { doc.text(userEmail,         M, fromY); fromY += 4.5 }
  if (profile?.phone)      { doc.text(profile.phone,     M, fromY); fromY += 4.5 }

  let toY = y
  if (client?.email) { doc.text(client.email, COL2, toY); toY += 4.5 }
  if (client?.phone) { doc.text(client.phone, COL2, toY); toY += 4.5 }

  y = Math.max(fromY, toY) + 10

  // Divider
  doc.setDrawColor(...LGRAY)
  doc.setLineWidth(0.3)
  doc.line(M, y, PW - M, y)
  y += 8

  // ── Service Details ─────────────────────────────────────────────────────────
  const customItems      = booking.custom_items ?? []
  const customItemsTotal = customItems.reduce((s, i) => s + (i.price || 0), 0)

  const vs = vehiclesServices?.length > 0 ? vehiclesServices : booking.vehicles_services
  let baseLineItems
  if (vs?.length > 0) {
    baseLineItems = vs.map((v, i) => {
      const svcName = resolveServiceName(v.service_id ?? v.serviceId, services)
      const label   = [v.vehicle_label, svcName].filter(Boolean).join(' — ')
      return { name: label, price: v.price, date: i === 0 ? fmtDate(booking.date) : '', time: i === 0 ? fmtTime(booking.time) : '' }
    })
  } else {
    const baseServicePrice = booking.price - customItemsTotal
    baseLineItems = [{ name: serviceName, price: baseServicePrice, date: fmtDate(booking.date), time: fmtTime(booking.time) }]
  }

  const lineItems = [
    ...baseLineItems,
    ...customItems.map(i => ({ name: i.name, price: i.price, date: '', time: '' })),
  ]

  doc.setFontSize(7.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...BLUE)
  doc.text('SERVICE DETAILS', M, y)
  y += 5

  // Table header
  const ROW_H = 10
  doc.setFillColor(...SLATE)
  doc.rect(M, y, CW, 8, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(...DARK)
  doc.text('ITEM',   M + 3,       y + 5.2)
  doc.text('DATE',   M + 80,      y + 5.2)
  doc.text('TIME',   M + 122,     y + 5.2)
  doc.text('AMOUNT', PW - M - 3,  y + 5.2, { align: 'right' })
  y += 8

  // Draw outer border rectangle (header + all rows)
  const tableBodyH = lineItems.length * ROW_H
  doc.setDrawColor(...LGRAY)
  doc.setLineWidth(0.25)
  doc.rect(M, y - 8, CW, 8 + tableBodyH, 'S')

  lineItems.forEach((item, idx) => {
    doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252)
    doc.rect(M, y, CW, ROW_H, 'F')
    doc.line(M, y, PW - M, y) // row divider

    doc.setFont('helvetica', idx === 0 ? 'normal' : 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...TEXT)
    const itemName = doc.splitTextToSize(item.name, 75)
    doc.text(itemName, M + 3, y + 6.5)
    doc.setTextColor(...GRAY)
    if (item.date) doc.text(item.date, M + 80,  y + 6.5)
    if (item.time) doc.text(item.time, M + 122, y + 6.5)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...TEXT)
    doc.text(`$${item.price}`, PW - M - 3, y + 6.5, { align: 'right' })

    y += ROW_H
  })

  y += 9

  // ── Vehicle(s) ──────────────────────────────────────────────────────────────
  const showVehicles = vs?.length > 0 ? vs.filter(v => v.vehicle_label) : (vehicle ? [vehicle] : [])
  if (showVehicles.length > 0) {
    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...BLUE)
    doc.text(showVehicles.length > 1 ? 'VEHICLES' : 'VEHICLE', M, y)
    y += 5

    for (const v of showVehicles) {
      const isVsItem = !!v.vehicle_label
      const vLabel   = isVsItem ? v.vehicle_label : [v.year, v.make, v.model].filter(Boolean).join(' ')
      const plate    = isVsItem ? null : v.license_plate
      const color    = isVsItem ? null : v.color

      doc.setFillColor(...SLATE)
      doc.setDrawColor(...LGRAY)
      doc.setLineWidth(0.25)
      doc.rect(M, y, CW, 11, 'FD')

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9.5)
      doc.setTextColor(...TEXT)
      doc.text(vLabel, M + 3, y + 7)

      if (color) {
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(...GRAY)
        doc.text(`· ${color}`, M + 3 + doc.getTextWidth(vLabel) + 1.5, y + 7)
      }
      if (plate) {
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(...TEXT)
        doc.text(plate.toUpperCase(), PW - M - 3, y + 7, { align: 'right' })
      }
      y += 12
    }
    y += 5
  }

  // ── Notes ───────────────────────────────────────────────────────────────────
  if (booking.notes) {
    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...BLUE)
    doc.text('NOTES', M, y)
    y += 5

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...GRAY)
    const lines = doc.splitTextToSize(booking.notes, CW)
    doc.text(lines, M, y)
    y += lines.length * 4.5 + 8
  }

  // Divider
  doc.setDrawColor(...LGRAY)
  doc.setLineWidth(0.3)
  doc.line(M, y, PW - M, y)
  y += 10

  // ── Total box ───────────────────────────────────────────────────────────────
  const tip    = booking.tip ?? 0
  const hasTip = tip > 0
  const total  = booking.price + tip

  const boxW = 70
  const boxX = PW - M - boxW
  const boxH = hasTip ? 36 : 20
  doc.setFillColor(...NAVY)
  doc.roundedRect(boxX, y - 4, boxW, boxH, 2.5, 2.5, 'F')

  if (hasTip) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(148, 163, 184)
    doc.text('Subtotal', boxX + 5, y + 4)
    doc.text(`$${booking.price}`, PW - M - 4, y + 4, { align: 'right' })

    doc.setTextColor(52, 211, 153)
    doc.text('Tip', boxX + 5, y + 11)
    doc.text(`+$${tip}`, PW - M - 4, y + 11, { align: 'right' })

    doc.setDrawColor(50, 60, 80)
    doc.setLineWidth(0.3)
    doc.line(boxX + 4, y + 14.5, PW - M - 4, y + 14.5)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(148, 163, 184)
    doc.text('TOTAL DUE', PW - M - 4, y + 20, { align: 'right' })
    doc.setFontSize(14)
    doc.setTextColor(...WHITE)
    doc.text(`$${total}`, PW - M - 4, y + 29, { align: 'right' })
  } else {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(148, 163, 184)
    doc.text('TOTAL DUE', PW - M - 4, y + 3, { align: 'right' })
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(18)
    doc.setTextColor(...WHITE)
    doc.text(`$${booking.price}`, PW - M - 4, y + 13, { align: 'right' })
  }

  y += hasTip ? 42 : 26

  // ── Job Duration ─────────────────────────────────────────────────────────────
  if (booking.job_duration_minutes) {
    const dh  = Math.floor(booking.job_duration_minutes / 60)
    const dm  = booking.job_duration_minutes % 60
    const dur = dh > 0 && dm > 0 ? `${dh}h ${dm}m` : dh > 0 ? `${dh}h` : `${dm}m`

    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...BLUE)
    doc.text('JOB DURATION', M, y)
    y += 5

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...GRAY)
    doc.text(dur, M, y)
    y += 12
  }

  // ── Thank-you card ──────────────────────────────────────────────────────────
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(...LGRAY)
  doc.setLineWidth(0.25)
  doc.roundedRect(M, y, CW, 28, 3, 3, 'FD')

  // Blue left accent bar
  doc.setFillColor(...BLUE)
  doc.rect(M, y, 3.5, 28, 'F')
  // square off the right edge of that bar so it meets the card edge cleanly
  doc.rect(M + 2, y, 1.5, 28, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...TEXT)
  doc.text(`Thank you, ${firstName}!`, M + 9, y + 11)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...GRAY)
  const thankMsg = `We appreciate your business at ${businessName}. See you next time!`
  doc.text(doc.splitTextToSize(thankMsg, CW - 12), M + 9, y + 18)

  y += 36

  // ── Footer ──────────────────────────────────────────────────────────────────
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(148, 163, 184)
  doc.text('Generated by DetailDesk', PW / 2, y, { align: 'center' })

  doc.save(`${invoiceNum}.pdf`)
}
