import Sparkline from './Sparkline'

export default function StatCard({
  label,
  icon: Icon,
  accent,
  value,
  unit,
  sub,
  status = false,
  alert = false,
  simulated = false,
  sparkValues = [],
  sparkColor,
  emptySparkLabel,
}) {
  return (
    <article className={`stat-card${alert ? ' stat-card--alert' : ''}`} style={{ '--accent': accent }}>
      <header className="stat-card__head">
        <span className="eyebrow stat-card__label">
          <Icon size={14} strokeWidth={2.1} aria-hidden="true" />
          {label}
        </span>
        {simulated && <span className="chip chip--sim">Sim</span>}
      </header>

      <div className={`stat-card__value${status ? ' stat-card__value--status' : ''}${alert ? ' stat-card__value--alert' : ''}`}>
        <span>{value}</span>
        {unit && <span className="stat-card__unit">{unit}</span>}
      </div>

      <p className="stat-card__sub">{sub}</p>

      <div className="stat-card__trend">
        <Sparkline values={sparkValues} color={sparkColor ?? accent} height={34} emptyLabel={emptySparkLabel} />
      </div>
    </article>
  )
}
