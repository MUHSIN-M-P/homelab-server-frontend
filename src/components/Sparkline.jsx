import { useId } from 'react'

const VIEW_WIDTH = 240
const PAD_X = 2
const PAD_Y = 5

// Compact trend line for the stat cards. Renders in a fixed viewBox and stretches
// to the card width; the stroke stays crisp via vectorEffect.
export default function Sparkline({ values, color = 'var(--teal)', height = 34, emptyLabel = 'Collecting samples…' }) {
  const rawId = useId()
  const gradientId = `spark-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const clean = values.filter((value) => typeof value === 'number' && Number.isFinite(value))

  if (clean.length < 2) {
    return (
      <div className="sparkline-placeholder" style={{ height }} role="presentation">
        <span>{emptyLabel}</span>
      </div>
    )
  }

  const min = Math.min(...clean)
  const max = Math.max(...clean)
  const span = max - min
  const x = (index) => PAD_X + (index / (clean.length - 1)) * (VIEW_WIDTH - PAD_X * 2)
  const y = (value) => (span === 0 ? height / 2 : PAD_Y + (1 - (value - min) / span) * (height - PAD_Y * 2))

  const line = clean.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(' ')
  const area = `${line} L${x(clean.length - 1).toFixed(1)},${height} L${x(0).toFixed(1)},${height} Z`
  const lastX = x(clean.length - 1)
  const lastY = y(clean[clean.length - 1])

  return (
    <svg
      className="sparkline"
      viewBox={`0 0 ${VIEW_WIDTH} ${height}`}
      preserveAspectRatio="none"
      style={{ height }}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.26" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={lastX} cy={lastY} r="5" fill={color} opacity="0.22" />
      <circle cx={lastX} cy={lastY} r="2.4" fill={color} />
    </svg>
  )
}
