import { useState } from 'react'
import { Loader2, LogIn, LockKeyhole } from 'lucide-react'
import BrandMark from './BrandMark'

export default function AuthScreen({ onSignIn, error }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || !email.trim() || !password) return
    setSubmitting(true)
    const ok = await onSignIn(email.trim(), password)
    setSubmitting(false)
    if (!ok) setPassword('')
  }

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <BrandMark />
          <div>
            <h1 className="auth-brand__name">HomeLab</h1>
            <p className="auth-brand__tagline">Private infrastructure monitor</p>
          </div>
        </div>

        <p className="auth-lede">
          Sign in to read the Oppo F7 heartbeat and telemetry stored in Supabase. No device data is requested until
          you are authenticated.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="field">
            <span className="field__label">Email</span>
            <input
              className="field__input"
              type="email"
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              inputMode="email"
              spellCheck="false"
              required
              disabled={submitting}
            />
          </label>

          <label className="field">
            <span className="field__label">Password</span>
            <input
              className="field__input"
              type="password"
              name="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              disabled={submitting}
            />
          </label>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn--primary auth-submit" disabled={submitting}>
            {submitting ? (
              <Loader2 size={15} strokeWidth={2.2} className="spin" aria-hidden="true" />
            ) : (
              <LogIn size={15} strokeWidth={2.2} aria-hidden="true" />
            )}
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="auth-foot">
          <LockKeyhole size={13} strokeWidth={2} aria-hidden="true" />
          Access is limited by Supabase Row Level Security. This page never sees the device token or the service-role
          key.
        </p>
      </div>
    </main>
  )
}
