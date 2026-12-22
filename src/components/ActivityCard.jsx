import { formatClock } from '../lib/format'

export default function ActivityCard({ events }) {
  const visible = events.slice(0, 6)

  return (
    <section className="panel" aria-labelledby="activity-title">
      <header className="panel__head">
        <div>
          <p className="eyebrow">Activity</p>
          <h2 className="panel__title panel__title--small" id="activity-title">
            Session log
          </h2>
        </div>
      </header>

      {visible.length === 0 ? (
        <p className="activity__empty">No activity yet. Connection changes and charging events appear here.</p>
      ) : (
        <ol className="activity">
          {visible.map((event) => (
            <li className={`event event--${event.kind}`} key={event.id}>
              <span className="event__dot" aria-hidden="true" />
              <time className="event__time" dateTime={new Date(event.at).toISOString()}>
                {formatClock(event.at)}
              </time>
              <span className="event__text">{event.text}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
