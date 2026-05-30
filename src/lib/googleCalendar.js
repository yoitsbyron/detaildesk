const CALENDAR_API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'

// ── Local token cache (scoped per user) ──────────────────────────────────────

export function getStoredToken(userId) {
  try {
    const raw = localStorage.getItem(`gcal_${userId}`)
    if (!raw) return null
    const token = JSON.parse(raw)
    // Treat as expired if less than 2 minutes remain
    if (!token.expires_at || token.expires_at < Date.now() + 2 * 60 * 1000) return null
    return token
  } catch {
    return null
  }
}

export function storeToken(userId, tokenData) {
  try {
    localStorage.setItem(`gcal_${userId}`, JSON.stringify(tokenData))
  } catch {
    // localStorage unavailable — silent fail
  }
}

export function clearToken(userId) {
  try {
    localStorage.removeItem(`gcal_${userId}`)
  } catch {
    // silent fail
  }
}

// ── Calendar API ──────────────────────────────────────────────────────────────

/**
 * Creates a Google Calendar event for a booking.
 * @param {Object} opts
 * @param {string} opts.accessToken
 * @param {{ date: string, time: string, notes?: string }} opts.booking  date="YYYY-MM-DD", time="HH:MM"
 * @param {string} opts.clientName
 * @param {string} opts.serviceName
 * @param {string} [opts.address]
 */
export async function createCalendarEvent({ accessToken, booking, clientName, serviceName, address }) {
  const [y, m, d] = booking.date.split('-').map(Number)
  const [h, min]  = booking.time.split(':').map(Number)

  const start = new Date(y, m - 1, d, h, min)
  const end   = new Date(start.getTime() + 2 * 60 * 60 * 1000) // default 2-hour block

  const descParts = [`Service: ${serviceName}`]
  if (booking.notes) descParts.push(`Notes: ${booking.notes}`)

  const event = {
    summary:     `${serviceName} — ${clientName}`,
    description: descParts.join('\n'),
    start:       { dateTime: start.toISOString() },
    end:         { dateTime: end.toISOString() },
  }
  if (address) event.location = address

  const res = await fetch(CALENDAR_API, {
    method:  'POST',
    headers: {
      Authorization:  `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(event),
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error?.message ?? `Google Calendar API error ${res.status}`)
  }

  return res.json()
}
