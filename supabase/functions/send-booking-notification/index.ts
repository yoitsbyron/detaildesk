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
    const {
      detailerId,
      customerName,
      customerPhone,
      customerEmail,
      services,
      date,
      time,
      price,
      notes,
    } = await req.json()

    if (!detailerId || !customerName || !services || !date || !time) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const adminHeaders = { 'Authorization': `Bearer ${serviceKey}`, 'apikey': serviceKey }

    // Look up the detailer's email via Auth Admin API (no GoTrueClient — avoids runMicrotasks error)
    const userRes = await fetch(`${supabaseUrl}/auth/v1/admin/users/${detailerId}`, {
      headers: adminHeaders,
    })
    if (!userRes.ok) {
      console.error('Detailer lookup failed:', await userRes.text())
      return new Response(
        JSON.stringify({ error: 'Detailer not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }
    const detailerUser = await userRes.json()
    if (!detailerUser?.email) {
      return new Response(
        JSON.stringify({ error: 'Detailer has no email' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    // Fetch business name via PostgREST (no supabase-js client needed)
    const profileRes = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${detailerId}&select=business_name,full_name&limit=1`,
      { headers: { ...adminHeaders, 'Accept': 'application/json' } },
    )
    const profiles    = profileRes.ok ? await profileRes.json() : []
    const profileData = Array.isArray(profiles) ? profiles[0] : null

    const businessName = profileData?.business_name || profileData?.full_name || 'DetailDesk Business'
    const serviceList  = Array.isArray(services) ? services.join(', ') : services

    const html = `<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f1f5f9; margin: 0; padding: 32px 16px;">
  <div style="max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">

    <div style="background: linear-gradient(135deg, #1d4ed8 0%, #4f46e5 100%); padding: 32px;">
      <p style="margin: 0 0 6px; font-size: 11px; font-weight: 700; color: rgba(255,255,255,0.6); letter-spacing: 0.1em; text-transform: uppercase;">DetailDesk</p>
      <h1 style="margin: 0; font-size: 22px; font-weight: 700; color: #ffffff; line-height: 1.3;">New Booking Request</h1>
      <p style="margin: 6px 0 0; font-size: 14px; color: rgba(255,255,255,0.75);">via ${businessName}</p>
    </div>

    <div style="padding: 28px 32px;">
      <p style="margin: 0 0 24px; font-size: 15px; color: #374151;">
        You have a new booking request from <strong style="color: #111827;">${customerName}</strong>.
      </p>

      <table style="width: 100%; border-collapse: collapse; border-radius: 10px; overflow: hidden; border: 1px solid #e5e7eb;">
        <tr style="background: #f8fafc;">
          <td style="padding: 11px 16px; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em; width: 110px;">Customer</td>
          <td style="padding: 11px 16px; font-size: 14px; color: #111827; font-weight: 600;">${customerName}</td>
        </tr>
        ${customerPhone ? `
        <tr style="border-top: 1px solid #e5e7eb;">
          <td style="padding: 11px 16px; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em;">Phone</td>
          <td style="padding: 11px 16px; font-size: 14px; color: #374151;"><a href="tel:${customerPhone}" style="color: #1d4ed8; text-decoration: none;">${customerPhone}</a></td>
        </tr>` : ''}
        ${customerEmail ? `
        <tr style="border-top: 1px solid #e5e7eb; background: #f8fafc;">
          <td style="padding: 11px 16px; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em;">Email</td>
          <td style="padding: 11px 16px; font-size: 14px; color: #374151;"><a href="mailto:${customerEmail}" style="color: #1d4ed8; text-decoration: none;">${customerEmail}</a></td>
        </tr>` : ''}
        <tr style="border-top: 1px solid #e5e7eb;${!customerEmail ? ' background: #f8fafc;' : ''}">
          <td style="padding: 11px 16px; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em;">Service</td>
          <td style="padding: 11px 16px; font-size: 14px; color: #111827; font-weight: 500;">${serviceList}</td>
        </tr>
        <tr style="border-top: 1px solid #e5e7eb; background: #f8fafc;">
          <td style="padding: 11px 16px; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em;">Date</td>
          <td style="padding: 11px 16px; font-size: 14px; color: #374151;">${fmtDate(date)}</td>
        </tr>
        <tr style="border-top: 1px solid #e5e7eb;">
          <td style="padding: 11px 16px; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em;">Time</td>
          <td style="padding: 11px 16px; font-size: 14px; color: #374151;">${fmtTime(time)}</td>
        </tr>
        <tr style="border-top: 1px solid #e5e7eb; background: #f8fafc;">
          <td style="padding: 11px 16px; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em;">Total</td>
          <td style="padding: 11px 16px; font-size: 18px; color: #1d4ed8; font-weight: 700;">$${price}</td>
        </tr>
        ${notes ? `
        <tr style="border-top: 1px solid #e5e7eb;">
          <td style="padding: 11px 16px; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.06em;">Notes</td>
          <td style="padding: 11px 16px; font-size: 13px; color: #374151; font-style: italic;">${notes}</td>
        </tr>` : ''}
      </table>

      <div style="margin-top: 28px;">
        <a href="https://detaildesk.io/bookings"
          style="display: inline-block; background: linear-gradient(135deg, #1d4ed8, #4f46e5); color: #ffffff; font-size: 14px; font-weight: 600; padding: 13px 26px; border-radius: 9px; text-decoration: none;">
          View in Dashboard &rarr;
        </a>
      </div>
    </div>

    <div style="padding: 16px 32px; background: #f8fafc; border-top: 1px solid #e5e7eb; text-align: center;">
      <p style="margin: 0; font-size: 12px; color: #9ca3af;">Powered by DetailDesk &middot; detaildesk.io</p>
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
        to:      [detailerUser.email],
        subject: `New Booking Request from ${customerName}`,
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
    console.error('send-booking-notification error:', err)
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
