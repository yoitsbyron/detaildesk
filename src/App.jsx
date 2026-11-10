import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/queryClient'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ServicesProvider } from './contexts/ServicesContext'
import Layout        from './components/layout/Layout'
import Dashboard    from './pages/Dashboard'
import Estimates    from './pages/Estimates'
import Bookings     from './pages/Bookings'
import Clients      from './pages/Clients'
import Employees    from './pages/Employees'
import Expenses     from './pages/Expenses'
import Inventory   from './pages/Inventory'
import Settings     from './pages/Settings'
import Pricing      from './pages/Pricing'
import Login        from './pages/Login'
import Signup       from './pages/Signup'
import Landing      from './pages/Landing'
import PublicBooking  from './pages/PublicBooking'
import PublicEstimate from './pages/PublicEstimate'

// ─── Route guards ─────────────────────────────────────────────────────────────

function RequireAuth() {
  const { user, loading } = useAuth()
  if (loading) return <AppLoader />
  if (!user)   return <Navigate to="/login" replace />
  return <Outlet />
}

function GuestOnly({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <AppLoader />
  if (user)    return <Navigate to="/dashboard" replace />
  return children
}

// Shows Landing for guests, redirects logged-in users to their dashboard
function RootRoute() {
  const { user, loading } = useAuth()
  if (loading) return <AppLoader />
  if (user)    return <Navigate to="/dashboard" replace />
  return <Landing />
}

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Landing — public root */}
          <Route path="/" element={<RootRoute />} />

          {/* Auth routes — accessible only when logged out */}
          <Route path="/login"  element={<GuestOnly><Login  /></GuestOnly>} />
          <Route path="/signup" element={<GuestOnly><Signup /></GuestOnly>} />

          {/* Protected app routes */}
          <Route element={<RequireAuth />}>
            <Route element={<ServicesProvider><Layout /></ServicesProvider>}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/estimates" element={<Estimates />} />
              <Route path="/bookings"  element={<Bookings />} />
              <Route path="/clients"   element={<Clients />} />
              <Route path="/employees" element={<Employees />} />
              <Route path="/expenses"  element={<Expenses />} />
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/settings"  element={<Settings />} />
              <Route path="/upgrade"   element={<Pricing />} />
            </Route>
          </Route>

          {/* Public pages — no auth required */}
          <Route path="/book/:slug"      element={<PublicBooking />} />
          <Route path="/estimate/:token" element={<PublicEstimate />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
    </QueryClientProvider>
  )
}

// ─── Full-screen loader ───────────────────────────────────────────────────────
function AppLoader() {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#0f1117]">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-xl shadow-blue-500/30">
        <Sparkles size={20} className="text-white" />
      </div>
      <div className="h-1 w-28 overflow-hidden rounded-full bg-white/5">
        <div className="h-full animate-[shimmer_1.2s_ease-in-out_infinite] rounded-full bg-blue-500" />
      </div>
    </div>
  )
}
