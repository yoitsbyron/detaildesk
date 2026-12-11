import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { Wordmark } from '../components/ui'

export default function Login() {
  const { signIn } = useAuth()
  const navigate   = useNavigate()

  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    const { error: authError } = await signIn(email, password)

    if (authError) {
      setError(friendlyError(authError.message))
      setLoading(false)
      return
    }

    navigate('/dashboard', { replace: true })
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
            <h1 className="text-xl font-semibold text-ink">Welcome back</h1>
            <p className="mt-1 text-sm text-muted">Sign in to your account to continue.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">
                Email
              </label>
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
              <label className="mb-1.5 block text-xs font-medium text-muted">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="current-password"
                className={inputCls}
              />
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
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>

        {/* Switch to signup */}
        <p className="mt-5 text-center text-sm text-muted">
          Don't have an account?{' '}
          <Link to="/signup" className="font-medium text-accent hover:text-accent hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  )
}

const inputCls =
  'w-full rounded-lg border border-line px-3 py-2.5 text-sm text-ink placeholder-muted outline-none focus:border-accent focus:ring-1 focus:ring-accent transition'

function friendlyError(msg = '') {
  if (msg.toLowerCase().includes('invalid login'))  return 'Invalid email or password.'
  if (msg.toLowerCase().includes('email not confirmed')) return 'Please confirm your email address before signing in.'
  if (msg.toLowerCase().includes('network'))        return 'Network error — please try again.'
  return msg
}
