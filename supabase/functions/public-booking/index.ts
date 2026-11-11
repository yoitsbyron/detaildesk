import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno'
import { calcQuote, resolveQuoteSettings, QUOTES_OFF } from '../_shared/quote.js'

const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const {
      slug,
      name, email, phone,
      make, model, year, color,
      serviceIds: rawServiceIds, // string[] — selected service IDs
      vehicleSize, condition,    // instant-quote answers (ids from _shared/quote.js)
      date, time, notes,
      // `price` may still be sent by the page, but it is ignored on purpose:
      // the total is always worked out here from the detailer's own prices.
    } = await req.json()

    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    const serviceIds: string[] = Array.isArray(rawServiceIds)
      ? [...new Set(rawServiceIds.filter((id: unknown) => typeof id === 'string' && UUID.test(id)))] as string[]
      : []

    if (!slug || !name?.trim() || !serviceIds.length || serviceIds.length > 25 || !date || !time) {
      return json({ error: 'Missing required fields' }, 400)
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
      return json({ error: 'Detailer not found' }, 404)
    }

    const detailerId   = profile.id
    const businessName = profile.business_name || profile.full_name || 'your detailer'

    // 1b. Instant-quote settings. Read separately so this function keeps working
    //     (with flat pricing) if the quote_settings column has not been added yet.
    let quoteSettings = QUOTES_OFF
    const { data: quoteRow, error: quoteErr } = await admin
      .from('profiles')
      .select('quote_settings')
      .eq('id', detailerId)
      .maybeSingle()
    if (quoteErr) console.error('[public-booking] quote_settings unavailable, using flat pricing:', quoteErr.message)
    else quoteSettings = resolveQuoteSettings(quoteRow?.quote_settings)

    // 1c. Look up the chosen services. They must belong to this detailer and be
    //     enabled; prices come from the database, never from the request.
    const { data: svcRows, error: svcErr } = await admin
      .from('services')
      .select('id, name, price')
      .eq('user_id', detailerId)
      .eq('enabled', true)
      .in('id', serviceIds)

    if (svcErr) {
      console.error('service lookup failed:', svcErr)
      return json({ error: 'Failed to load services' }, 500)
    }
    if ((svcRows ?? []).length !== serviceIds.length) {
      return json({ error: 'One or more selected services are no longer available. Please refresh and try again.' }, 400)
    }

    const idToName:  Record<string, string> = Object.fromEntries((svcRows ?? []).map((s: any) => [s.id, s.name]))
    const idToPrice: Record<string, number> = Object.fromEntries((svcRows ?? []).map((s: any) => [s.id, Number(s.price) || 0]))
    const resolvedServiceNames = serviceIds.map(id => idToName[id] ?? id)

    // 1d. Work out the price.
    const quote = calcQuote({
      services:    serviceIds.map(id => ({ id, name: idToName[id], price: idToPrice[id] })),
      sizeId:      vehicleSize,
      conditionId: condition,
      settings:    quoteSettings,
    })
    if (!quote.ok) {
      const message = quote.error === 'vehicle_size_required'
        ? 'Please choose your vehicle size.'
        : 'Please choose the condition of your vehicle.'
      return json({ error: message }, 400)
    }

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
      return json({ error: 'Failed to save customer info' }, 500)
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
    // Build vehicles_services JSONB — all services associated with the single vehicle (if any)
    const vehicleLabel = [make?.trim(), model?.trim(), year ? String(year) : ''].filter(Boolean).join(' ')
    const vehiclesServicesData = serviceIds.map(id => ({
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
        price:            quote.total,
        // Size and condition charges are saved as line items, so the booking
        // editor and invoices show them and the totals add up.
        custom_items:     quote.lineItems,
        notes:            notes?.trim() || null,
      })
      .select('id')
      .single()

    if (bookingErr) {
      console.error('booking insert failed:', bookingErr)
      return json({ error: 'Failed to save booking' }, 500)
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
      price: quote.total,
      notes: [
        quote.enabled ? `Vehicle size: ${quote.sizeLabel}. Condition: ${quote.conditionLabel}.` : null,
        notes?.trim() || null,
      ].filter(Boolean).join(' ') || null,
    }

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

    return json({ ok: true, bookingId: booking.id, total: quote.total })
  } catch (err) {
    console.error('public-booking error:', err)
    return json({ error: (err as Error).message }, 500)
  }
})
