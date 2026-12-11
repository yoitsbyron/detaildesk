import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Loader2, MailCheck } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { Wordmark } from '../components/ui'

export default function Signup() {
  const { signUp } = useAuth()
  const navigate   = useNavigate()

  const [email,    setEmail]       = useState('')
  const [password, setPassword]    = useState('')
  const [confirm,  setConfirm]     = useState('')
  const [error,    setError]       = useState('')
  const [loading,  setLoading]     = useState(false)
  const [emailSent, setEmailSent]  = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    const { data, error: authError } = await signUp(email, password)

    if (authError) {
      setError(friendlyError(authError.message))
      setLoading(false)
      return
    }

    // Session exists → auto-confirmed (email confirmation disabled in Supabase dashboard)
    if (data.session) {
      navigate('/dashboard', { replace: true })
      return
    }

    // No session → Supabase sent a confirmation email
    setEmailSent(true)
    setLoading(false)
  }

  // ── Email-sent success state ──────────────────────────────────────────────
  if (emailSent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-sm rounded-card border border-line bg-white px-8 py-10 shadow-sm text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent-tint">
            <MailCheck size={22} className="text-accent" />
          </div>
          <h2 className="text-lg font-semibold text-ink">Check your inbox</h2>
          <p className="mt-2 text-sm text-muted">
            We sent a confirmation link to{' '}
            <span className="font-medium text-ink">{email}</span>.
            Click it to activate your account.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-block text-sm font-medium text-accent hover:underline"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="mb-8 flex justify-center">
          <div className="flex items-center gap-2.5">
            <Wordmark className="text-ink" size={34} />
          </div>
        </div>

        {/* Card */}
        <div className="rounded-card border border-line bg-white px-8 py-8 shadow-sm">
          <div className="mb-6">
            <h1 className="text-xl font-semibold text-ink">Create your account</h1>
            <p className="mt-1 text-sm text-muted">Get started managing your detailing business.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                autoComplete="email"
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Min. 6 characters"
                required
                autoComplete="new-password"
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">
                Confirm Password
              </label>
              <input
                type="password"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="new-password"
                className={`${inputCls} ${
                  confirm && confirm !== password
                    ? 'border-red-200 focus:border-red-200 focus:ring-bad/30'
                    : ''
                }`}
              />
              {confirm && confirm !== password && (
                <p className="mt-1 text-xs text-bad">Passwords don't match.</p>
              )}
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-bad">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-2.5 text-sm font-medium text-white hover:bg-accent-hover transition-colors disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && <Loader2 size={15} className="animate-spin" />}
              {loading ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        </div>

        {/* Switch to login */}
        <p className="mt-5 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-accent hover:text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}

const inputCls =
  'w-full rounded-lg border border-line px-3 py-2.5 text-sm text-ink placeholder-muted outline-none focus:border-accent focus:ring-1 focus:ring-accent transition'

function friendlyError(msg = '') {
  if (msg.toLowerCase().includes('already registered')) return 'An account with this email already exists.'
  if (msg.toLowerCase().includes('network'))            return 'Network error — please try again.'
  return msg
}
