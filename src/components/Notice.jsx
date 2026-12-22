import { RefreshCw, TriangleAlert } from 'lucide-react'

export default function Notice({ tone = 'warn', title, message, detail, ticking, onRetry }) {
  return (
    <div className={`notice notice--${tone}`} role="status">
      <TriangleAlert size={17} aria-hidden="true" />
      <p>
        <strong>{title}</strong> {message}
        {detail && <span className="notice__reason"> {detail}</span>}
      </p>
      <button type="button" className="btn btn--small" onClick={onRetry} disabled={ticking}>
        <RefreshCw size={13} strokeWidth={2.2} className={ticking ? 'spin' : undefined} aria-hidden="true" />
        Retry now
      </button>
    </div>
  )
}
