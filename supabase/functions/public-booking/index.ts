import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno'

const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const {
      slug,
      name, email, phone,
      make, model, year, color,
      serviceIds, // string[] — selected service IDs
      date, time, notes, price,
    } = await req.json()

    if (!slug || !name?.trim() || !serviceIds?.length || !date || !time) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    // Service-role client — bypasses RLS for all inserts
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    // 1. Resolve detailer by slug
    const { data: profile, error: profileErr } = await admin
      .from('profiles')
      .select('id, business_name, full_name')
      .eq('slug', slug)
      .maybeSingle()

    if (profileErr || !profile) {
      return new Response(
        JSON.stringify({ error: 'Detailer not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const detailerId   = profile.id
    const businessName = profile.business_name || profile.full_name || 'your detailer'

    // 2. Insert client
    const { data: client, error: clientErr } = await admin
      .from('clients')
      .insert({
        user_id: detailerId,
        name:    name.trim(),
        email:   email?.trim()  || null,
        phone:   phone?.trim()  || null,
      })
      .select('id')
      .single()

    if (clientErr) {
      console.error('client insert failed:', clientErr)
      return new Response(
        JSON.stringify({ error: 'Failed to save customer info' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    // 3. Insert vehicle (optional — skip if no fields provided)
    let vehicleId: string | null = null
    const hasVehicle = make?.trim() || model?.trim() || year || color?.trim()
    if (hasVehicle) {
      const { data: vehicle, error: vehicleErr } = await admin
        .from('vehicles')
        .insert({
          client_id: client.id,
          make:      make?.trim()           || null,
          model:     model?.trim()          || null,
          year:      year ? parseInt(year, 10) : null,
          color:     color?.trim()          || null,
        })
        .select('id')
        .single()

      if (vehicleErr) console.error('vehicle insert failed (non-fatal):', vehicleErr)
      else vehicleId = vehicle.id
    }

    // 4. Insert booking
    // Resolve service display names from DB so the notification email never shows raw UUIDs
    console.log('[public-booking] serviceIds received:', JSON.stringify(serviceIds))
    const { data: svcRows, error: svcErr } = await admin
      .from('services')
      .select('id, name, price')
      .in('id', serviceIds)
    console.log('[public-booking] service lookup result:', JSON.stringify(svcRows), 'error:', svcErr)

    const idToName:  Record<string, string> = Object.fromEntries((svcRows ?? []).map((s: any) => [s.id, s.name]))
    const idToPrice: Record<string, number> = Object.fromEntries((svcRows ?? []).map((s: any) => [s.id, s.price ?? 0]))

    const resolvedServiceNames = (serviceIds as string[]).map(id => idToName[id] ?? id)
    console.log('[public-booking] resolvedServiceNames:', JSON.stringify(resolvedServiceNames))

    // Build vehicles_services JSONB — all services associated with the single vehicle (if any)
    const vehicleLabel = [make?.trim(), model?.trim(), year ? String(year) : ''].filter(Boolean).join(' ')
    const vehiclesServicesData = (serviceIds as string[]).map(id => ({
      vehicle_id:    vehicleId,
      vehicle_label: vehicleLabel,
      service_id:    id,
      price:         idToPrice[id] ?? 0,
    }))

    const { data: booking, error: bookingErr } = await admin
      .from('bookings')
      .insert({
        user_id:          detailerId,
        client_id:        client.id,
        vehicle_id:       vehicleId,
        service:          serviceIds[0] ?? null,
        vehicles_services: vehiclesServicesData,
        date,
        time,
        status:           'pending',
        price:            price ?? 0,
        notes:            notes?.trim() || null,
      })
      .select('id')
      .single()

    if (bookingErr) {
      console.error('booking insert failed:', bookingErr)
      return new Response(
        JSON.stringify({ error: 'Failed to save booking' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const fnBase  = `${Deno.env.get('SUPABASE_URL')}/functions/v1`
    const fnAuth  = `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`

    const notificationPayload = {
      detailerId,
      customerName:  name.trim(),
      customerPhone: phone?.trim()  || null,
      customerEmail: email?.trim()  || null,
      services:      resolvedServiceNames,
      date,
      time,
      price: price ?? 0,
      notes: notes?.trim() || null,
    }
    console.log('[public-booking] sending notification payload:', JSON.stringify(notificationPayload))

    // 5a. Notify the detailer by email (fire-and-forget)
    fetch(`${fnBase}/send-booking-notification`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': fnAuth },
      body: JSON.stringify(notificationPayload),
    }).catch(err => console.error('notification dispatch failed:', err))

    // 5b. Send confirmation SMS to the customer (fire-and-forget)
    if (phone?.trim()) {
      const fmtDate = (iso: string) => {
        const [y, m, d] = iso.split('-').map(Number)
        return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
      }
      const fmtTime = (t: string) => {
        const [h, m] = t.slice(0, 5).split(':').map(Number)
        const period  = h < 12 ? 'AM' : 'PM'
        const display = h === 0 ? 12 : h > 12 ? h - 12 : h
        return `${display}:${String(m).padStart(2, '0')} ${period}`
      }
      const first   = name.trim().split(' ')[0]
      const message = `Hi ${first}, your booking with ${businessName} is confirmed for ${fmtDate(date)} at ${fmtTime(time)}. See you then!`
      fetch(`${fnBase}/send-sms`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': fnAuth },
        body:    JSON.stringify({ to: phone.trim(), message }),
      }).catch(err => console.error('confirmation SMS failed:', err))
    }

    return new Response(
      JSON.stringify({ ok: true, bookingId: booking.id }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (err) {
    console.error('public-booking error:', err)
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
