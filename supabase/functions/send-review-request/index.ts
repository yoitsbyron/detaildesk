const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

    const { clientEmail, clientPhone, clientFirstName, businessName, googleReviewUrl } = await req.json()

    if (!clientEmail || !googleReviewUrl) {
      return new Response(
        JSON.stringify({ error: 'clientEmail and googleReviewUrl are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const firstName = clientFirstName || 'there'
    const biz       = businessName    || 'your detailer'

    const html = `<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, sans-serif; background: #f1f5f9; margin: 0; padding: 32px 16px;">
  <div style="max-width: 480px; margin: 0 auto;">

    <!-- Card -->
    <div style="background: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.08);">

      <!-- Top accent -->
      <div style="height: 5px; background: linear-gradient(90deg, #1d4ed8, #4f46e5);"></div>

      <!-- Body -->
      <div style="padding: 40px 36px 36px; text-align: center;">

        <!-- Stars -->
        <p style="font-size: 36px; margin: 0 0 20px; letter-spacing: 2px;">&#11088;&#11088;&#11088;&#11088;&#11088;</p>

        <h1 style="font-size: 22px; font-weight: 700; color: #111827; margin: 0 0 12px; line-height: 1.3;">
          How was your experience?
        </h1>

        <p style="font-size: 15px; color: #4b5563; line-height: 1.65; margin: 0 0 32px;">
          Hi ${firstName},<br>
          Thank you for choosing <strong style="color: #111827;">${biz}</strong>!
          Your feedback means the world to us and helps other customers find quality detailing services.
        </p>

        <!-- CTA button -->
        <a href="${googleReviewUrl}"
          style="display: inline-block; background: #1a73e8; color: #ffffff; font-size: 15px; font-weight: 600; padding: 15px 36px; border-radius: 10px; text-decoration: none; letter-spacing: -0.01em; box-shadow: 0 4px 14px rgba(26,115,232,0.35);">
          &#11088;&nbsp; Leave a Review
        </a>

        <p style="font-size: 13px; color: #9ca3af; margin: 20px 0 0;">
          It only takes 30 seconds &mdash; and it means a lot!
        </p>

      </div>

    </div>

    <!-- Footer -->
    <p style="text-align: center; font-size: 12px; color: #9ca3af; margin: 20px 0 0;">
      ${biz} &middot; Powered by <a href="https://detaildesk.io" style="color: #6b7280; text-decoration: none;">DetailDesk</a>
    </p>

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
        to:      [clientEmail],
        subject: `How was your experience with ${biz}?`,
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

    // SMS review nudge (fire-and-forget)
    if (clientPhone) {
      const message = `Hi ${firstName}, thanks for choosing ${biz}! We'd love your feedback: ${googleReviewUrl}`
      fetch(
        `${Deno.env.get('SUPABASE_URL')}/functions/v1/send-sms`,
        {
          method:  'POST',
          headers: {
            'Content-Type':  'application/json',
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
          },
          body: JSON.stringify({ to: clientPhone, message }),
        },
      ).catch(err => console.error('review SMS failed:', err))
    }

    return new Response(
      JSON.stringify({ ok: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (err) {
    console.error('send-review-request error:', err)
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
