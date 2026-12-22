import { useCallback, useEffect, useRef, useState } from 'react'
import { DEVICE_ID, METRICS_LIMIT, METRICS_REFRESH_MS, REFRESH_MS } from '../lib/constants'
import { heartbeatState, historyFromRows, lastSeenAge, normalizeDevice } from '../lib/cloud'
import { formatDuration } from '../lib/format'
import { supabase } from '../lib/supabase'

const MAX_EVENTS = 8

const initialState = {
  phase: 'loading', // 'loading' | 'ready' | 'error'
  device: null, // devices row (id, name, model, last_seen)
  latest: null, // newest device_metrics point
  history: [], // all fetched points, oldest first
  events: [],
  lastUpdated: null, // last successful read
  lastError: null,
  paused: false,
  ticking: false,
}

function messageOf(error) {
  if (!error) return 'Unknown error'
  const text = error.message || String(error)
  if (/failed to fetch|networkerror|load failed/i.test(text)) return 'Could not reach Supabase'
  return text
}

// Reads `devices` (id = oppo-f7) every 5 s for the heartbeat, and the latest 500
// `device_metrics` rows every 30 s for the charts. Splitting the cadences keeps
// offline detection fast without re-downloading the history every 5 s.
// There is no simulated fallback: failures keep the last-known rows on screen.
export function useCloudTelemetry() {
  const [state, setState] = useState(initialState)

  const seqRef = useRef(0)
  const pausedRef = useRef(false)
  const disposedRef = useRef(false)
  const loadedRef = useRef(false)
  const statusRef = useRef(null)
  const chargingRef = useRef(null)
  const errorRef = useRef(null)
  const eventSeqRef = useRef(0)
  const metricsFetchedRef = useRef(0)
  const dataRef = useRef({ device: null, latest: null, history: [] })

  const load = useCallback(async ({ manual = false } = {}) => {
    if (pausedRef.current && !manual) return
    const seq = ++seqRef.current
    // Only the manual button spins; background reads stay quiet.
    if (manual) setState((prev) => ({ ...prev, ticking: true }))

    try {
      const metricsDue = manual || Date.now() - metricsFetchedRef.current >= METRICS_REFRESH_MS

      const [deviceRes, metricsRes] = await Promise.all([
        // maybeSingle: a missing row is setup state, not a query error.
        supabase.from('devices').select('*').eq('id', DEVICE_ID).maybeSingle(),
        metricsDue
          ? supabase
              .from('device_metrics')
              .select('*')
              .eq('device_id', DEVICE_ID)
              // Newest 500 first, reversed below for the chart. Ascending + limit
              // would return the *oldest* 500 and freeze once the table grows.
              .order('recorded_at', { ascending: false })
              .limit(METRICS_LIMIT)
          : Promise.resolve({ data: undefined, error: null }),
      ])

      // One denied/broken table should not blank the whole dashboard, so a
      // partial failure keeps the other table's fresh data and shows a banner.
      const failures = []
      if (deviceRes.error) failures.push({ table: 'devices', error: deviceRes.error })
      if (metricsDue && metricsRes.error) failures.push({ table: 'device_metrics', error: metricsRes.error })
      if (failures.length === (metricsDue ? 2 : 1)) throw failures[0].error
      if (seq !== seqRef.current || disposedRef.current) return

      const now = Date.now()
      const device = deviceRes.error ? dataRef.current.device : normalizeDevice(deviceRes.data)
      const history =
        !metricsDue || metricsRes.error ? dataRef.current.history : historyFromRows(metricsRes.data)
      const latest =
        !metricsDue || metricsRes.error
          ? dataRef.current.latest
          : history.length > 0
            ? history[history.length - 1]
            : null
      if (metricsDue) metricsFetchedRef.current = now

      const failureText = failures.map((failure) => `${failure.table}: ${messageOf(failure.error)}`).join(' · ') || null
      dataRef.current = { device, latest, history }

      const lastSeen = device?.lastSeen ?? (latest ? new Date(latest.at).toISOString() : null)
      const status = heartbeatState(lastSeen, now)
      const age = lastSeenAge(lastSeen, now)
      const charging = latest?.charging ?? null

      const events = []
      const push = (kind, text) => {
        eventSeqRef.current += 1
        events.push({ id: eventSeqRef.current, kind, text, at: now })
      }

      if (!loadedRef.current) {
        push('ok', 'Signed in — connected to Supabase')
        for (const failure of failures) push('warn', `Could not read ${failure.table} — ${messageOf(failure.error)}`)
        if (!deviceRes.error && !deviceRes.data) push('warn', `No devices row found for "${DEVICE_ID}"`)
        if (metricsDue && !metricsRes.error && history.length === 0) {
          push('warn', 'No device_metrics rows yet — waiting for a heartbeat')
        }
      } else {
        if (errorRef.current && !failureText) push('ok', 'Supabase reachable again')
        if (failureText && errorRef.current !== failureText) push('warn', `Read failed — ${failureText}`)
        if (statusRef.current && status !== statusRef.current) {
          if (status === 'late') push('warn', `Heartbeat late — no sample for ${formatDuration(age)}`)
          else if (status === 'offline') push('warn', `Oppo F7 offline — no heartbeat for ${formatDuration(age)}`)
          else if (status === 'live') push('ok', 'Oppo F7 is online — heartbeat resumed')
        }
        if (chargingRef.current !== null && charging !== null && chargingRef.current !== charging) {
          push('info', charging ? 'Battery started charging' : 'Battery stopped charging')
        }
      }

      loadedRef.current = true
      statusRef.current = status
      chargingRef.current = charging
      errorRef.current = failureText

      setState((prev) => ({
        ...prev,
        phase: 'ready',
        device,
        latest,
        history,
        events: [...events.reverse(), ...prev.events].slice(0, MAX_EVENTS),
        lastUpdated: now,
        lastError: failureText,
        ticking: false,
      }))
    } catch (error) {
      if (seq !== seqRef.current || disposedRef.current) return
      const message = messageOf(error)
      const events = []
      if (!errorRef.current) {
        eventSeqRef.current += 1
        events.push({ id: eventSeqRef.current, kind: 'warn', text: `Supabase request failed — ${message}`, at: Date.now() })
        errorRef.current = message
      }
      setState((prev) => ({
        ...prev,
        phase: prev.phase === 'ready' ? 'ready' : 'error',
        events: [...events, ...prev.events].slice(0, MAX_EVENTS),
        lastError: message,
        ticking: false,
      }))
    }
  }, [])

  useEffect(() => {
    disposedRef.current = false
    // Deferred one tick so the effect itself doesn't call setState synchronously.
    const kickoff = setTimeout(() => load(), 0)
    const timer = setInterval(() => load(), REFRESH_MS)

    const onVisible = () => {
      if (document.visibilityState === 'visible') load()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      disposedRef.current = true
      clearTimeout(kickoff)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load])

  const setPaused = useCallback((paused) => {
    if (pausedRef.current === paused) return
    pausedRef.current = paused
    eventSeqRef.current += 1
    const event = {
      id: eventSeqRef.current,
      kind: 'info',
      text: paused ? 'Auto-refresh paused' : 'Auto-refresh resumed',
      at: Date.now(),
    }
    setState((prev) => ({ ...prev, paused, events: [event, ...prev.events].slice(0, MAX_EVENTS) }))
  }, [])

  const refresh = useCallback(() => {
    load({ manual: true })
  }, [load])

  return { ...state, setPaused, refresh }
}
