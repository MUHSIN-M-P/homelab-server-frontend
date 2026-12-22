import { LogOut, Pause, Play, RefreshCw } from 'lucide-react'
import { formatAgo } from '../lib/format'
import { REFRESH_MS } from '../lib/constants'
import BrandMark from './BrandMark'

export default function Header({
  status,
  connecting,
  hasData,
  error,
  paused,
  lastUpdated,
  ticking,
  now,
  email,
  onTogglePause,
  onRefresh,
  onSignOut,
}) {
  const PauseIcon = paused ? Play : Pause

  let badge
  if (connecting) badge = { label: 'Connecting…', tone: 'idle' }
  else if (error && !hasData) badge = { label: 'Read failed', tone: 'off' }
  else if (status === 'live') badge = { label: 'Device online', tone: 'live' }
  else if (status === 'late') badge = { label: 'Heartbeat late', tone: 'warn' }
  else badge = { label: 'Device offline', tone: 'off' }

  let meta
  if (paused) meta = lastUpdated ? `Paused · last read ${formatAgo(now - lastUpdated)}` : 'Paused'
  else meta = lastUpdated ? `Read ${formatAgo(now - lastUpdated)}` : 'Waiting for first read'

  return (
    <header className="topbar">
      <div className="brand">
        <BrandMark />
        <div>
          <h1 className="brand__name">HomeLab</h1>
          <p className="brand__tagline">Personal infrastructure monitor</p>
        </div>
      </div>

      <div className="topbar__controls">
        <span className={`badge badge--${badge.tone}`}>
          <span className="badge__dot" aria-hidden="true" />
          {badge.label}
        </span>
        <span className="topbar__meta" aria-live="off">
          {meta}
        </span>
        {email && (
          <span className="topbar__user" title={email}>
            {email}
          </span>
        )}
        <div className="topbar__actions">
          <button
            type="button"
            className="btn"
            onClick={onTogglePause}
            aria-pressed={paused}
            title={paused ? `Resume the ${REFRESH_MS / 1000} s refresh` : `Pause the ${REFRESH_MS / 1000} s refresh`}
          >
            <PauseIcon size={14} strokeWidth={2.2} aria-hidden="true" />
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button type="button" className="btn" onClick={onRefresh} disabled={ticking} title="Read Supabase now">
            <RefreshCw size={14} strokeWidth={2.2} className={ticking ? 'spin' : undefined} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onSignOut}
            title={email ? `Sign out ${email}` : 'Sign out'}
          >
            <LogOut size={14} strokeWidth={2.2} aria-hidden="true" />
            <span className="btn__label">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  )
}
