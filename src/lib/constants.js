// Supabase row identity and refresh cadence.
// The `devices` row is tiny, so it is re-read often: that is what drives the
// online/late/offline state. The 500-row history is read less often.
export const DEVICE_ID = 'oppo-f7'
export const REFRESH_MS = 5000 // devices.last_seen poll
export const METRICS_REFRESH_MS = 30000 // device_metrics history poll

// The phone must write a heartbeat every minute. At 60 s the badge turns amber
// ("late"); after 1 min + 5 s grace it is reported offline.
export const HEARTBEAT_MS = 60000
export const STALE_AFTER_MS = HEARTBEAT_MS
export const OFFLINE_GRACE_MS = 5000
export const ONLINE_THRESHOLD_MS = HEARTBEAT_MS + OFFLINE_GRACE_MS

export const METRICS_LIMIT = 500

// Samples kept in the small sparklines on the vitals cards.
export const SPARK_POINTS = 24

// Concrete hex values for Recharts SVG attributes (CSS variables are less reliable inside <defs>).
export const CHART_COLORS = {
  amber: '#C2740C',
  amberBright: '#E89A2B',
  cobalt: '#2C56C9',
  teal: '#0D8578',
  temp: '#4E6259',
  grid: '#D3DBD3',
  axis: '#65746D',
  cursor: '#93A199',
}

export const CHART_FONT = "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
