import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/queryClient'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ServicesProvider } from './contexts/ServicesContext'
import Layout        from './components/layout/Layout'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Estimates = lazy(() => import('./pages/Estimates'))
const Bookings = lazy(() => import('./pages/Bookings'))
const Clients = lazy(() => import('./pages/Clients'))
const Employees = lazy(() => import('./pages/Employees'))
const Expenses = lazy(() => import('./pages/Expenses'))
const Inventory = lazy(() => import('./pages/Inventory'))
const Settings = lazy(() => import('./pages/Settings'))
const Pricing = lazy(() => import('./pages/Pricing'))
import Login        from './pages/Login'
import Signup       from './pages/Signup'
import Landing      from './pages/Landing'
import PublicBooking  from './pages/PublicBooking'
const PublicEstimate = lazy(() => import('./pages/PublicEstimate'))
import { Wordmark } from './components/ui'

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
        {/* App pages load on demand so the landing and booking pages download less. */}
        <Suspense fallback={<AppLoader />}>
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
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
    </QueryClientProvider>
  )
}

// ─── Full-screen loader ───────────────────────────────────────────────────────
function AppLoader() {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-canvas">
      <Wordmark className="text-ink" size={36} />
    </div>
  )
}
