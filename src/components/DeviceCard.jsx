import { Smartphone } from 'lucide-react'
import { DEVICE_PROFILE } from '../lib/device'
import { formatAgo, formatClock, formatPercent } from '../lib/format'

export default function DeviceCard({ device, latest, history, now, status }) {
  const lastSeen = device?.lastSeen ?? (latest ? new Date(latest.at).toISOString() : null)
  const lastSeenMs = lastSeen ? Date.parse(lastSeen) : null
  const age = lastSeenMs !== null && Number.isFinite(lastSeenMs) ? Math.max(0, now - lastSeenMs) : null

  const memory =
    latest?.memory != null
      ? latest.memoryUsedGiB != null && latest.memoryTotalGiB != null
        ? `${formatPercent(latest.memory)} · ${latest.memoryUsedGiB.toFixed(1)} of ${latest.memoryTotalGiB.toFixed(1)} GiB`
        : formatPercent(latest.memory)
      : '—'

  const battery =
    latest?.battery != null
      ? `${formatPercent(latest.battery)} · ${latest.charging ? 'Charging' : 'Not charging'}`
      : '—'

  const rows = [
    ['Device ID', device?.id ?? 'oppo-f7'],
    ['Model', device?.model ?? DEVICE_PROFILE.model],
    ['Last heartbeat', lastSeenMs !== null && Number.isFinite(lastSeenMs) ? formatClock(lastSeenMs) : '—'],
    ['Heartbeat age', age === null ? '—' : formatAgo(age)],
    ['Battery', battery],
    ['Memory', memory],
    ['CPU load', latest?.cpu != null ? formatPercent(latest.cpu) : '—'],
    ['Stored samples', history.length > 0 ? String(history.length) : '—'],
  ]

  return (
    <section className="panel" aria-labelledby="device-title">
      <header className="device-head">
        <span className="device-head__icon" aria-hidden="true">
          <Smartphone size={18} strokeWidth={2} />
        </span>
        <div className="device-head__text">
          <p className="eyebrow">Cloud device</p>
          <h2 className="device-head__name" id="device-title">
            {device?.name ?? DEVICE_PROFILE.name}
          </h2>
        </div>
        <span className={`chip ${status === 'live' ? 'chip--on' : status === 'late' ? 'chip--warn' : 'chip--off'}`}>
          {status === 'live' ? 'Online' : status === 'late' ? 'Late' : 'Offline'}
        </span>
      </header>

      <dl className="kv">
        {rows.map(([label, value]) => (
          <div className="kv__row" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
