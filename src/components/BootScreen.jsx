import { Loader2 } from 'lucide-react'
import BrandMark from './BrandMark'

export default function BootScreen() {
  return (
    <main className="auth-shell" aria-busy="true">
      <div className="boot">
        <BrandMark />
        <p className="boot__text">
          <Loader2 size={15} strokeWidth={2.2} className="spin" aria-hidden="true" />
          Restoring your session…
        </p>
      </div>
    </main>
  )
}
