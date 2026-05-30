const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function fmtDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })
}

function fmtTime(t: string) {
  const [h, m] = t.split(':').map(Number)
  const period  = h < 12 ? 'AM' : 'PM'
  const display = h === 0 ? 12 : h > 12 ? h - 12 : h
  return `${display}:${String(m).padStart(2, '0')} ${period}`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return new Response('Unauthorized', { status: 401 })

    // Direct fetch to auth API — avoids GoTrueClient which triggers Deno.core.runMicrotasks error
    const userRes = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
      headers: { 'Authorization': authHeader, 'apikey': Deno.env.get('SUPABASE_ANON_KEY')! },
    })
    if (!userRes.ok) return new Response('Unauthorized', { status: 401 })
    const { id: userId } = await userRes.json()
    if (!userId) return new Response('Unauthorized', { status: 401 })

    const { booking, client, vehicle, profile, userEmail } = await req.json()

    if (!client?.email) {
      return new Response(
        JSON.stringify({ error: 'Client has no email address on file.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const invoiceNumber = booking.id.slice(-8).toUpperCase()
    const businessName  = profile?.business_name || profile?.full_name || 'DetailDesk Business'
    const detailerName  = profile?.full_name || ''
    const formattedDate = fmtDate(booking.date)
    const formattedTime = fmtTime(booking.time)

    const serviceStr = booking.service || booking.serviceId || '—'
    const vehicleInfo = vehicle
      ? [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(' ')
      : null

    const html = `<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f1f5f9; margin: 0; padding: 32px 16px;">
  <div style="max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">

    <!-- Header -->
    <div style="background: #0f1117; padding: 28px 32px;">
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td>
            <p style="margin: 0 0 4px; font-size: 11px; font-weight: 700; color: rgba(255,255,255,0.4); letter-spacing: 0.1em; text-transform: uppercase;">Invoice</p>
            <p style="margin: 0; font-size: 21px; font-weight: 700; color: #ffffff;">${businessName}</p>
          </td>
          <td style="text-align: right; vertical-align: top;">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 600; color: rgba(255,255,255,0.5);">#${invoiceNumber}</p>
            <p style="margin: 0; font-size: 12px; color: rgba(255,255,255,0.35);">${formattedDate}</p>
          </td>
        </tr>
      </table>
    </div>

    <!-- From / Bill To -->
    <table style="width: 100%; border-collapse: collapse; border-bottom: 1px solid #e5e7eb;">
      <tr>
        <td style="padding: 20px 32px; vertical-align: top; width: 50%; border-right: 1px solid #e5e7eb;">
          <p style="margin: 0 0 8px; font-size: 11px; font-weight: 600; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.06em;">From</p>
          <p style="margin: 0 0 3px; font-size: 14px; font-weight: 600; color: #111827;">${businessName}</p>
          ${detailerName && detailerName !== userEmail ? `<p style="margin: 0 0 2px; font-size: 13px; color: #6b7280;">${detailerName}</p>` : ''}
          <p style="margin: 0 0 2px; font-size: 13px; color: #6b7280;">${userEmail}</p>
          ${profile?.phone ? `<p style="margin: 0; font-size: 13px; color: #6b7280;">${profile.phone}</p>` : ''}
        </td>
        <td style="padding: 20px 32px; vertical-align: top;">
          <p style="margin: 0 0 8px; font-size: 11px; font-weight: 600; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.06em;">Bill To</p>
          <p style="margin: 0 0 3px; font-size: 14px; font-weight: 600; color: #111827;">${client.name}</p>
          ${client.email ? `<p style="margin: 0 0 2px; font-size: 13px; color: #6b7280;">${client.email}</p>` : ''}
          ${client.phone ? `<p style="margin: 0; font-size: 13px; color: #6b7280;">${client.phone}</p>` : ''}
        </td>
      </tr>
    </table>

    <!-- Service table -->
    <div style="padding: 24px 32px 0;">
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb; border-radius: 10px; overflow: hidden;">
        <thead>
          <tr style="background: #f8fafc;">
            <th style="padding: 10px 16px; text-align: left; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em;">Service</th>
            <th style="padding: 10px 16px; text-align: left; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em;">Date &amp; Time</th>
            <th style="padding: 10px 16px; text-align: right; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em;">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr style="border-top: 1px solid #e5e7eb;">
            <td style="padding: 14px 16px; font-size: 14px; color: #111827; font-weight: 500;">${serviceStr}</td>
            <td style="padding: 14px 16px; font-size: 13px; color: #6b7280; line-height: 1.5;">${formattedDate}<br>${formattedTime}</td>
            <td style="padding: 14px 16px; text-align: right; font-size: 14px; color: #111827; font-weight: 600;">$${booking.price}</td>
          </tr>
        </tbody>
      </table>
    </div>

    ${vehicleInfo ? `
    <div style="padding: 12px 32px 0;">
      <div style="background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 16px;">
        <p style="margin: 0 0 3px; font-size: 11px; font-weight: 600; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.06em;">Vehicle</p>
        <p style="margin: 0; font-size: 14px; color: #374151;">${vehicleInfo}${vehicle.license_plate ? ` &middot; <span style="font-family: monospace; font-size: 13px;">${vehicle.license_plate}</span>` : ''}</p>
      </div>
    </div>` : ''}

    ${booking.notes ? `
    <div style="padding: 12px 32px 0;">
      <div style="background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 16px;">
        <p style="margin: 0 0 3px; font-size: 11px; font-weight: 600; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.06em;">Notes</p>
        <p style="margin: 0; font-size: 13px; color: #374151; font-style: italic;">${booking.notes}</p>
      </div>
    </div>` : ''}

    <!-- Total box -->
    <div style="padding: 20px 32px;">
      <table style="width: 100%; border-collapse: collapse; background: #0f1117; border-radius: 10px; overflow: hidden;">
        <tr>
          <td style="padding: 18px 20px; font-size: 12px; font-weight: 700; color: rgba(255,255,255,0.5); text-transform: uppercase; letter-spacing: 0.08em;">Total Due</td>
          <td style="padding: 18px 20px; text-align: right; font-size: 26px; font-weight: 700; color: #ffffff;">$${booking.price}</td>
        </tr>
      </table>
    </div>

    <!-- Thank you -->
    <div style="margin: 0 32px 28px; padding: 16px 20px; border-left: 3px solid #1d4ed8; background: #eff6ff; border-radius: 0 10px 10px 0;">
      <p style="margin: 0 0 4px; font-size: 14px; font-weight: 600; color: #1e40af;">Thank you for your business!</p>
      <p style="margin: 0; font-size: 13px; color: #3b82f6; line-height: 1.5;">We appreciate you choosing ${businessName}. We look forward to serving you again.</p>
    </div>

    <div style="padding: 16px 32px; background: #f8fafc; border-top: 1px solid #e5e7eb; text-align: center;">
      <p style="margin: 0; font-size: 12px; color: #9ca3af;">Generated by DetailDesk &middot; detaildesk.io</p>
    </div>

  </div>
</body>
</html>`

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${Deno.env.get('RESEND_API_KEY')}`,
      },
      body: JSON.stringify({
        from:    'DetailDesk <noreply@detaildesk.io>',
        to:      [client.email],
        subject: `Invoice from ${businessName} — $${booking.price}`,
        html,
      }),
    })

    if (!resendRes.ok) {
      const detail = await resendRes.text()
      console.error('Resend error:', detail)
      return new Response(
        JSON.stringify({ error: 'Email send failed', detail }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    return new Response(
      JSON.stringify({ ok: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (err) {
    console.error('send-invoice error:', err)
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
