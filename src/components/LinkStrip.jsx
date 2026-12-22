import { Fragment } from 'react'
import { ChevronRight, ShieldCheck } from 'lucide-react'

// How the data reaches the browser now: the phone posts a heartbeat to Supabase,
// the static app on Vercel reads it with the signed-in user's JWT.
const NODES = ['Oppo F7', 'Heartbeat', 'Supabase', 'Vercel', 'Browser']

export default function LinkStrip({ status, connecting }) {
  const tone = connecting ? 'idle' : status === 'live' ? 'live' : status === 'late' ? 'late' : 'off'

  return (
    <section className="linkstrip" aria-label="Data path">
      <div className="linkstrip__path">
        <span className="linkstrip__caption">Path</span>
        {NODES.map((node, index) => (
          <Fragment key={node}>
            {index > 0 && <ChevronRight className="linkstrip__sep" size={12} aria-hidden="true" />}
            <span className={`linkstrip__node${index === 0 ? ' linkstrip__node--host' : ''}`}>
              {index === 0 && <span className={`linkstrip__dot linkstrip__dot--${tone}`} aria-hidden="true" />}
              {node}
            </span>
          </Fragment>
        ))}
      </div>
      <span className="linkstrip__badge">
        <ShieldCheck size={13} aria-hidden="true" />
        Signed in · RLS
      </span>
    </section>
  )
}
