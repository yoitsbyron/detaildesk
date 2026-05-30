import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno'

const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function tomorrowISO(): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().split('T')[0]
}

function fmtTime(t: string): string {
  const [h, m] = t.slice(0, 5).split(':').map(Number)
  const period  = h < 12 ? 'AM' : 'PM'
  const display = h === 0 ? 12 : h > 12 ? h - 12 : h
  return `${display}:${String(m).padStart(2, '0')} ${period}`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    // Authenticate the calling detailer
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return new Response('Unauthorized', { status: 401 })

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return new Response('Unauthorized', { status: 401 })

    // Service-role client for reads + updates
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    // Fetch business name
    const { data: profile } = await admin
      .from('profiles')
      .select('business_name, full_name')
      .eq('id', user.id)
      .maybeSingle()
    const businessName = profile?.business_name || profile?.full_name || 'your detailer'

    // Find tomorrow's unreminded bookings with a client phone number
    const tomorrow = tomorrowISO()
    const { data: bookings, error: bkErr } = await admin
      .from('bookings')
      .select('id, time, clients(name, phone)')
      .eq('user_id', user.id)
      .eq('date', tomorrow)
      .eq('reminder_sent', false)
      .in('status', ['confirmed', 'pending'])

    if (bkErr) {
      console.error('bookings fetch failed:', bkErr)
      return new Response(
        JSON.stringify({ error: 'Failed to fetch bookings' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const smsUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/send-sms`
    const smsAuth = `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`
    let sent = 0

    for (const booking of (bookings ?? [])) {
      const client = booking.clients as { name: string; phone: string | null } | null
      const phone  = client?.phone
      const first  = (client?.name ?? 'there').split(' ')[0]

      // Mark reminder_sent first to prevent double-sends if the dashboard
      // is opened again before the SMS resolves
      await admin.from('bookings').update({ reminder_sent: true }).eq('id', booking.id)

      if (!phone) continue

      const message = `Hi ${first}, reminder: you have an appointment with ${businessName} tomorrow at ${fmtTime(booking.time)}. See you then!`
      fetch(smsUrl, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': smsAuth },
        body:    JSON.stringify({ to: phone, message }),
      }).catch(err => console.error(`SMS failed for booking ${booking.id}:`, err))

      sent++
    }

    return new Response(
      JSON.stringify({ ok: true, sent }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (err) {
    console.error('send-booking-reminders error:', err)
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
