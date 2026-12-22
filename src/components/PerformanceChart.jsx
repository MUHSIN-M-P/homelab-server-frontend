import { useId, useMemo, useRef } from 'react'
import { Activity } from 'lucide-react'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_COLORS, CHART_FONT } from '../lib/constants'
import { formatClock, formatPercent, formatTemperature, formatWindow } from '../lib/format'

const TABS = [
  {
    key: 'battery',
    label: 'Battery',
    field: 'battery',
    color: CHART_COLORS.amber,
    description: 'Charge level from device_metrics, with battery temperature traced on the right axis.',
    emptyTitle: 'No battery readings yet',
    emptyHint: 'Rows appear here as soon as the Oppo F7 heartbeat inserts into device_metrics.',
  },
  {
    key: 'memory',
    label: 'Memory',
    field: 'memory',
    color: CHART_COLORS.cobalt,
    description: 'Share of memory in use, from memory_percent or used ÷ total bytes in device_metrics.',
    emptyTitle: 'No memory readings yet',
    emptyHint: 'The chart fills in as soon as a heartbeat row carries memory usage.',
  },
  {
    key: 'cpu',
    label: 'CPU load',
    field: 'cpu',
    color: CHART_COLORS.teal,
    description: 'cpu_load as a percentage, or load average ÷ cores. Above 100% means work is queuing.',
    emptyTitle: 'CPU load not reported',
    emptyHint: 'Add cpu_load or cpu_percent to device_metrics and this chart starts drawing.',
  },
]

const axisTick = { fill: CHART_COLORS.axis, fontSize: 11, fontFamily: CHART_FONT }

function TelemetryTooltip({ active, payload, metric }) {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0].payload

  return (
    <div className="chart-tip">
      <p className="chart-tip__time">{formatClock(point.at)}</p>

      {metric === 'battery' && (
        <>
          {typeof point.battery === 'number' && (
            <p className="chart-tip__row">
              <span className="chart-tip__swatch" style={{ background: CHART_COLORS.amber }} />
              Battery level
              <strong>{point.battery}%</strong>
            </p>
          )}
          {typeof point.temperature === 'number' && (
            <p className="chart-tip__row">
              <span className="chart-tip__swatch chart-tip__swatch--line" style={{ background: CHART_COLORS.temp }} />
              Temperature
              <strong>{formatTemperature(point.temperature)}</strong>
            </p>
          )}
          <p className="chart-tip__meta">{point.charging ? 'Charging' : 'Not charging'}</p>
        </>
      )}

      {metric === 'memory' && (
        <>
          {typeof point.memory === 'number' && (
            <p className="chart-tip__row">
              <span className="chart-tip__swatch" style={{ background: CHART_COLORS.cobalt }} />
              Memory in use
              <strong>{formatPercent(point.memory)}</strong>
            </p>
          )}
          {typeof point.memoryUsedGiB === 'number' && (
            <p className="chart-tip__meta">{point.memoryUsedGiB.toFixed(1)} GiB in use</p>
          )}
        </>
      )}

      {metric === 'cpu' && typeof point.cpu === 'number' && (
        <p className="chart-tip__row">
          <span className="chart-tip__swatch" style={{ background: CHART_COLORS.teal }} />
          CPU load
          <strong>{formatPercent(point.cpu)}</strong>
        </p>
      )}
    </div>
  )
}

function valuesOf(history, field) {
  return history.map((point) => point[field]).filter((value) => typeof value === 'number' && Number.isFinite(value))
}

function average(values) {
  return values.reduce((total, value) => total + value, 0) / values.length
}

export default function PerformanceChart({ history, active, onChange }) {
  const rawId = useId()
  const fillId = `area-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const tabRefs = useRef([])

  const config = TABS.find((tab) => tab.key === active) ?? TABS[0]
  const values = useMemo(() => valuesOf(history, config.field), [history, config.field])
  const temperatures = useMemo(() => valuesOf(history, 'temperature'), [history])
  const showTemp = active === 'battery' && temperatures.length > 0

  const chartData = useMemo(
    () => history.map((point) => ({ ...point, label: formatClock(point.at) })),
    [history],
  )

  const tempDomain = useMemo(() => {
    if (temperatures.length === 0) return [20, 40]
    const low = Math.floor(Math.min(...temperatures) - 2)
    const high = Math.ceil(Math.max(...temperatures) + 2)
    return low === high ? [low - 2, high + 2] : [low, high]
  }, [temperatures])

  const stats = useMemo(() => {
    if (values.length === 0) return null
    return {
      count: values.length,
      avg: average(values),
      high: Math.max(...values),
      low: Math.min(...values),
      tempAvg: temperatures.length > 0 ? average(temperatures) : null,
    }
  }, [values, temperatures])

  // CPU load can exceed 100% (load average > cores), so its axis grows in 100-point steps.
  const cpuCeiling = useMemo(() => {
    if (config.field !== 'cpu' || values.length === 0) return 100
    return Math.max(100, Math.ceil(Math.max(...values) / 100) * 100)
  }, [config.field, values])
  const yAxisDomain = config.field === 'cpu' ? [0, cpuCeiling] : [0, 100]
  const yAxisTicks =
    config.field === 'cpu'
      ? [0, 1, 2, 3, 4].map((step) => (cpuCeiling / 4) * step)
      : [0, 25, 50, 75, 100]

  const windowSeconds = history.length > 1 ? (history[history.length - 1].at - history[0].at) / 1000 : 0
  const windowLabel = formatWindow(windowSeconds)

  function handleTabKeyDown(event, index) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const direction = event.key === 'ArrowRight' ? 1 : -1
    const nextIndex = (index + direction + TABS.length) % TABS.length
    onChange(TABS[nextIndex].key)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <section className="panel chart-panel" aria-labelledby="telemetry-title">
      <header className="panel__head">
        <div>
          <p className="eyebrow">Telemetry</p>
          <h2 className="panel__title" id="telemetry-title">
            Performance history
          </h2>
          <p className="panel__desc">{config.description}</p>
        </div>

        <div className="tabs" role="tablist" aria-label="History metric">
          {TABS.map((tab, index) => (
            <button
              key={tab.key}
              ref={(node) => {
                tabRefs.current[index] = node
              }}
              type="button"
              role="tab"
              id={`tab-${tab.key}`}
              className="tab"
              aria-selected={active === tab.key}
              aria-controls="telemetry-panel"
              tabIndex={active === tab.key ? 0 : -1}
              style={{ '--tab-color': tab.color }}
              onClick={() => onChange(tab.key)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              <span className="tab__dot" aria-hidden="true" />
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <div className="chart-body" id="telemetry-panel" role="tabpanel" aria-labelledby={`tab-${active}`}>
        {!stats ? (
          <div className="chart-empty" role="status">
            <Activity size={20} aria-hidden="true" />
            <strong>{config.emptyTitle}</strong>
            <p>{config.emptyHint}</p>
          </div>
        ) : (
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: showTemp ? 6 : 26, bottom: 0, left: -4 }}>
                <defs>
                  <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={config.color} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={config.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>

                <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="2 5" vertical={false} />

                <XAxis
                  dataKey="label"
                  interval="preserveStartEnd"
                  minTickGap={56}
                  tick={axisTick}
                  tickLine={false}
                  tickMargin={8}
                  axisLine={{ stroke: CHART_COLORS.grid }}
                />

                <YAxis
                  yAxisId="level"
                  width={46}
                  domain={yAxisDomain}
                  ticks={yAxisTicks}
                  tickFormatter={(value) => `${value}%`}
                  tick={axisTick}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={6}
                />

                {showTemp && (
                  <YAxis
                    yAxisId="temp"
                    orientation="right"
                    width={38}
                    domain={tempDomain}
                    allowDecimals={false}
                    tickFormatter={(value) => `${value}°`}
                    tick={axisTick}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={6}
                  />
                )}

                <Tooltip
                  content={<TelemetryTooltip metric={active} />}
                  cursor={{ stroke: CHART_COLORS.cursor, strokeDasharray: '3 4', strokeWidth: 1 }}
                  wrapperStyle={{ outline: 'none' }}
                  isAnimationActive={false}
                />

                <Area
                  yAxisId="level"
                  type="monotone"
                  dataKey={config.field}
                  stroke={config.color}
                  strokeWidth={2.2}
                  fill={`url(#${fillId})`}
                  dot={stats.count === 1 ? { r: 3.5, fill: config.color, strokeWidth: 0 } : false}
                  activeDot={{ r: 4.5, stroke: '#FBFCF9', strokeWidth: 2 }}
                  isAnimationActive={false}
                />

                {showTemp && (
                  <Line
                    yAxisId="temp"
                    type="monotone"
                    dataKey="temperature"
                    stroke={CHART_COLORS.temp}
                    strokeWidth={1.6}
                    strokeDasharray="5 4"
                    dot={false}
                    activeDot={{ r: 3.5, stroke: '#FBFCF9', strokeWidth: 1.5 }}
                    isAnimationActive={false}
                    connectNulls
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <footer className="chart-panel__foot">
        <dl className="chart-stats">
          <div>
            <dt>Average</dt>
            <dd>{stats ? formatPercent(stats.avg) : '—'}</dd>
          </div>
          <div>
            <dt>High</dt>
            <dd>{stats ? formatPercent(stats.high) : '—'}</dd>
          </div>
          <div>
            <dt>Low</dt>
            <dd>{stats ? formatPercent(stats.low) : '—'}</dd>
          </div>
          {active === 'battery' && (
            <div>
              <dt>Temp avg</dt>
              <dd>{stats?.tempAvg != null ? formatTemperature(stats.tempAvg) : '—'}</dd>
            </div>
          )}
        </dl>

        <p className="chart-panel__meta">
          {stats && stats.count === 1
            ? 'One sample stored — the trend appears after the next heartbeat.'
            : `${stats?.count ?? 0} samples · ${windowLabel || 'no'} span`}
        </p>
      </footer>
    </section>
  )
}
