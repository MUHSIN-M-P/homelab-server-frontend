import { DEVICE_ID, ONLINE_THRESHOLD_MS, STALE_AFTER_MS } from './constants'

// The exact column names of `device_metrics` were not available when this was
// written, so each reader accepts the common variants and returns null when a
// value is missing. Adjust the preferred names here if the schema differs.

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function round(value, digits = 1) {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

export function pickNumber(...candidates) {
  for (const candidate of candidates) {
    if (candidate === null || candidate === undefined || candidate === '') continue
    if (typeof candidate === 'number' && Number.isFinite(candidate)) return candidate
    if (typeof candidate === 'string') {
      const match = candidate.replace(/,/g, '').match(/-?\d+(\.\d+)?/)
      if (match) return Number.parseFloat(match[0])
    }
  }
  return null
}

function pickBoolean(...candidates) {
  for (const candidate of candidates) {
    if (candidate === null || candidate === undefined || candidate === '') continue
    if (typeof candidate === 'boolean') return candidate
    if (typeof candidate === 'number') return candidate !== 0
    if (typeof candidate === 'string') {
      const text = candidate.trim().toLowerCase()
      if (['true', 'yes', '1', 'on'].includes(text)) return true
      if (['false', 'no', '0', 'off'].includes(text)) return false
    }
  }
  return null
}

function toTimestamp(value) {
  if (value === null || value === undefined) return null
  const ms = typeof value === 'number' ? value : Date.parse(value)
  return Number.isFinite(ms) ? ms : null
}

function toGib(value) {
  if (value === null || value === undefined) return null
  if (value > 1e8) return value / 1024 ** 3 // bytes
  if (value > 1e6) return value / 1024 ** 2 // kilobytes
  if (value > 1e3) return value / 1024 // megabytes
  return value // already gigabytes
}

function temperatureOf(row) {
  let value = pickNumber(
    row.battery_temperature_c,
    row.battery_temperature,
    row.temperature_c,
    row.temperature,
    row.temp,
  )
  if (value !== null && value > 100) value /= 10 // some builds report tenths of a degree
  return value === null ? null : round(value, 1)
}

function chargingOf(row) {
  const explicit = pickBoolean(row.is_charging, row.charging)
  if (explicit !== null) return explicit
  const status = String(row.charging_status ?? row.battery_status ?? row.status ?? '').toUpperCase()
  if (status.includes('DISCHARG') || status.includes('NOT_CHARG')) return false
  if (status.includes('CHARG') || status.includes('FULL')) return true
  return null
}

// A metric row becomes one point on the charts.
export function metricToPoint(row) {
  if (!row || typeof row !== 'object') return null
  const at = toTimestamp(row.recorded_at ?? row.created_at ?? row.timestamp)
  if (at === null) return null

  const totalBytes = pickNumber(row.memory_total_bytes, row.memory_total, row.mem_total_bytes)
  const usedBytes = pickNumber(row.memory_used_bytes, row.memory_used, row.mem_used_bytes)

  let memory = pickNumber(
    row.memory_percent,
    row.memory_percentage,
    row.memory_usage_percent,
    row.memory_usage,
    row.memory_pct,
    row.mem_percent,
    row.mem_usage,
  )
  if (memory === null && totalBytes && usedBytes !== null) memory = (usedBytes / totalBytes) * 100
  if (memory !== null) memory = clamp(round(memory, 1), 0, 100)

  const cores = pickNumber(row.cpu_cores, row.cores, row.cpu_count)

  // `cpu_load` may hold a percentage or the 1-minute load average. Values at or
  // below the core count are treated as a load average and converted, which
  // matches the phone's own /api/system numbers (load 22 on 8 cores ≈ 279%).
  let cpu = pickNumber(row.cpu_percent, row.cpu_percentage, row.cpu_usage_percent, row.cpu_usage)
  if (cpu === null) {
    const load = pickNumber(row.cpu_load, row.load_average)
    if (load !== null) {
      if (cores && load <= cores) cpu = (load / cores) * 100
      else cpu = load
    }
  }
  if (cpu !== null) cpu = clamp(round(cpu, 1), 0, 2000)

  const totalGib = toGib(totalBytes)
  const usedGib = toGib(usedBytes)

  return {
    at,
    battery: (() => {
      const level = pickNumber(
        row.battery_level,
        row.battery_percentage,
        row.battery_percent,
        row.battery_pct,
        row.battery,
        row.level,
      )
      return level === null ? null : clamp(round(level, 1), 0, 100)
    })(),
    temperature: temperatureOf(row),
    charging: chargingOf(row),
    memory,
    memoryUsedGiB: usedGib === null ? null : round(usedGib, 2),
    memoryTotalGiB: totalGib === null ? null : round(totalGib, 2),
    cpu,
    cores,
  }
}

// `devices` row -> the identity/last_seen facts shown on the device panel.
export function normalizeDevice(row) {
  if (!row || typeof row !== 'object') return null
  return {
    id: row.id ?? DEVICE_ID,
    name: row.name ?? row.device_name ?? row.label ?? 'Oppo F7',
    model: row.model ?? row.device_model ?? null,
    lastSeen: row.last_seen ?? row.lastSeen ?? null,
  }
}

// Newest 500 rows, oldest-first for Recharts. Fetching descending is deliberate:
// `order(ascending).limit(500)` returns the *oldest* 500 rows, so the chart would
// stop updating once the table grew past the limit.
export function historyFromRows(rows) {
  if (!Array.isArray(rows)) return []
  return rows
    .map(metricToPoint)
    .filter(Boolean)
    .sort((a, b) => a.at - b.at)
}

export function isOnline(lastSeen, now = Date.now()) {
  const at = toTimestamp(lastSeen)
  return at !== null && now - at < ONLINE_THRESHOLD_MS
}

// 'live' → 'late' (one heartbeat missed) → 'offline' (two missed).
export function heartbeatState(lastSeen, now = Date.now()) {
  const at = toTimestamp(lastSeen)
  if (at === null) return 'unknown'
  const age = now - at
  if (age < STALE_AFTER_MS) return 'live'
  if (age < ONLINE_THRESHOLD_MS) return 'late'
  return 'offline'
}

export function lastSeenAge(lastSeen, now = Date.now()) {
  const at = toTimestamp(lastSeen)
  return at === null ? null : Math.max(0, now - at)
}
