import { FileWarning } from 'lucide-react'
import BrandMark from './BrandMark'

export default function SetupScreen() {
  return (
    <main className="auth-shell">
      <div className="auth-card auth-card--wide">
        <div className="auth-brand">
          <BrandMark />
          <div>
            <h1 className="auth-brand__name">HomeLab</h1>
            <p className="auth-brand__tagline">Supabase is not configured yet</p>
          </div>
        </div>

        <p className="auth-lede">
          Create <code>.env.local</code> in the project root with the two public values from
          <strong> Supabase → Settings → API Keys</strong>, then restart the dev server.
        </p>

        <pre className="env-snippet">
          <code>{`VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY`}</code>
        </pre>

        <p className="auth-foot auth-foot--plain">
          <FileWarning size={14} strokeWidth={2} aria-hidden="true" />
          Use the publishable (anon) key only. Never put the secret key or the device token in a
          <code> VITE_</code> variable — Vite inlines those values into the browser bundle.
        </p>
      </div>
    </main>
  )
}
