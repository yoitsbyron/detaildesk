import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

const NotificationsContext = createContext(null)

// ── Helpers ───────────────────────────────────────────────────────────────────

function localDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function fmtTime(t) {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const period  = h < 12 ? 'AM' : 'PM'
  const display = h === 0 ? 12 : h > 12 ? h - 12 : h
  return `${display}:${String(m).padStart(2, '0')} ${period}`
}

function shortDate(iso) {
  const [y, mo, d] = iso.split('-').map(Number)
  return new Date(y, mo - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// ── Provider ──────────────────────────────────────────────────────────────────

export function NotificationsProvider({ children }) {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [loading,        setLoading]        = useState(true)
  // Prevent double-running checks on StrictMode double-mount
  const checksRan = useRef(false)

  // ── Fetch ────────────────────────────────────────────────────────────────────

  const fetchNotifications = useCallback(async () => {
    if (!user) return
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50)
    setNotifications(data ?? [])
    setLoading(false)
  }, [user])

  // ── Check for new pending bookings (public link submissions) ─────────────────
  // Runs on every mount — fast query, ensures notifications exist for any
  // pending booking regardless of when it was submitted.

  const checkNewBookings = useCallback(async () => {
    if (!user) return
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const { data: pending } = await supabase
      .from('bookings')
      .select('id, date, time, service, clients(name)')
      .eq('user_id', user.id)
      .eq('status', 'pending')
      .gte('created_at', cutoff)

    if (!pending?.length) return

    const { data: existing } = await supabase
      .from('notifications')
      .select('booking_id')
      .eq('user_id', user.id)
      .eq('type', 'new_booking')
      .in('booking_id', pending.map(b => b.id))

    const notifiedIds = new Set((existing ?? []).map(n => n.booking_id))
    const toCreate = pending.filter(b => !notifiedIds.has(b.id))
    if (!toCreate.length) return

    await supabase.from('notifications').insert(
      toCreate.map(b => ({
        user_id:    user.id,
        title:      'New Booking Request',
        message:    `${b.clients?.name || 'A client'} requested service on ${shortDate(b.date)} at ${fmtTime(b.time)}`,
        type:       'new_booking',
        booking_id: b.id,
      }))
    )
  }, [user])

  // ── Check for bookings coming up in the next 24 hours ────────────────────────
  // Throttled to once per hour so it doesn't hammer the DB on every navigation.

  const checkUpcoming = useCallback(async () => {
    if (!user) return
    const KEY        = `notif_upcoming_${user.id}`
    const lastRan    = parseInt(localStorage.getItem(KEY) || '0', 10)
    if (Date.now() - lastRan < 60 * 60 * 1000) return
    localStorage.setItem(KEY, String(Date.now()))

    const now        = new Date()
    const in24h      = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    const todayStr   = localDateStr(now)
    const tomorrowStr = localDateStr(in24h)

    const { data: soon } = await supabase
      .from('bookings')
      .select('id, date, time, clients(name)')
      .eq('user_id', user.id)
      .in('status', ['confirmed', 'pending'])
      .gte('date', todayStr)
      .lte('date', tomorrowStr)

    if (!soon?.length) return

    // Filter to only bookings actually within the next 24 hours
    const truly24h = soon.filter(b => {
      const [bh, bm] = b.time.split(':').map(Number)
      const [by, bmo, bd] = b.date.split('-').map(Number)
      const bdt = new Date(by, bmo - 1, bd, bh, bm)
      return bdt > now && bdt <= in24h
    })
    if (!truly24h.length) return

    const { data: existing } = await supabase
      .from('notifications')
      .select('booking_id')
      .eq('user_id', user.id)
      .eq('type', 'upcoming')
      .in('booking_id', truly24h.map(b => b.id))

    const notifiedIds = new Set((existing ?? []).map(n => n.booking_id))
    const toCreate = truly24h.filter(b => !notifiedIds.has(b.id))
    if (!toCreate.length) return

    const nowDStr    = localDateStr(now)
    await supabase.from('notifications').insert(
      toCreate.map(b => ({
        user_id:    user.id,
        title:      'Upcoming Booking',
        message:    `${b.clients?.name || 'Client'} — ${b.date === nowDStr ? 'today' : 'tomorrow'} at ${fmtTime(b.time)}`,
        type:       'upcoming',
        booking_id: b.id,
      }))
    )
  }, [user])

  // ── Bootstrap ────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!user || checksRan.current) return
    checksRan.current = true

    fetchNotifications().then(async () => {
      await checkNewBookings()
      await checkUpcoming()
      // Refetch to pick up any just-created notifications
      fetchNotifications()
    })
  }, [user]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Realtime: new notifications ───────────────────────────────────────────────

  useEffect(() => {
    if (!user) return
    const ch = supabase
      .channel(`notifs:${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        (payload) => {
          setNotifications(prev => {
            if (prev.some(n => n.id === payload.new.id)) return prev
            return [payload.new, ...prev]
          })
        },
      )
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [user])

  // ── Realtime: new pending bookings (public link) ──────────────────────────────
  // When a client submits via the public booking page while the app is open,
  // create the notification immediately without waiting for the next mount.

  useEffect(() => {
    if (!user) return
    const ch = supabase
      .channel(`bookings_pending:${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'bookings', filter: `user_id=eq.${user.id}` },
        async (payload) => {
          const b = payload.new
          if (b.status !== 'pending') return

          // Check if notification already exists (handles edge cases / race conditions)
          const { data: existing } = await supabase
            .from('notifications')
            .select('id')
            .eq('booking_id', b.id)
            .eq('type', 'new_booking')
            .maybeSingle()
          if (existing) return

          await supabase.from('notifications').insert({
            user_id:    user.id,
            title:      'New Booking Request',
            message:    `A client requested service on ${shortDate(b.date)} at ${fmtTime(b.time)}`,
            type:       'new_booking',
            booking_id: b.id,
          })
          // The notifications realtime subscription above will add it to local state
        },
      )
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [user])

  // ── Actions ───────────────────────────────────────────────────────────────────

  const markRead = useCallback(async (id) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
    await supabase.from('notifications').update({ read: true }).eq('id', id)
  }, [])

  const markAllRead = useCallback(async () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', user.id)
      .eq('read', false)
  }, [user])

  const unreadCount = notifications.filter(n => !n.read).length

  return (
    <NotificationsContext.Provider value={{ notifications, loading, unreadCount, markRead, markAllRead }}>
      {children}
    </NotificationsContext.Provider>
  )
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext)
  if (!ctx) throw new Error('useNotifications must be used inside <NotificationsProvider>')
  return ctx
}
