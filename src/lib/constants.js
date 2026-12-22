// Supabase row identity and refresh cadence.
// The device row is re-read every 15 s so the dashboard can show "offline"
// even when the phone stops sending heartbeats altogether.
export const DEVICE_ID = 'oppo-f7'
export const REFRESH_MS = 15000
export const ONLINE_THRESHOLD_MS = 180000 // 3 minutes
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
