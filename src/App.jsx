import { useState } from 'react'
import { BatteryCharging, Cpu, HeartPulse, MemoryStick, Zap } from 'lucide-react'
import Header from './components/Header'
import LinkStrip from './components/LinkStrip'
import Notice from './components/Notice'
import StatCard from './components/StatCard'
import PerformanceChart from './components/PerformanceChart'
import DeviceCard from './components/DeviceCard'
import DeviceProfile from './components/DeviceProfile'
import ActivityCard from './components/ActivityCard'
import AuthScreen from './components/AuthScreen'
import BootScreen from './components/BootScreen'
import SetupScreen from './components/SetupScreen'
import { useAuth } from './hooks/useAuth'
import { useCloudTelemetry } from './hooks/useCloudTelemetry'
import { useNow } from './hooks/useNow'
import { heartbeatState } from './lib/cloud'
import { HEARTBEAT_MS, METRICS_REFRESH_MS, ONLINE_THRESHOLD_MS, REFRESH_MS, SPARK_POINTS } from './lib/constants'
import { formatAgo, formatDuration, formatTemperature } from './lib/format'

export default function App() {
  const auth = useAuth()

  if (auth.status === 'unconfigured') return <SetupScreen />
  if (auth.status === 'loading') return <BootScreen />
  if (!auth.session) return <AuthScreen onSignIn={auth.signIn} error={auth.error} />

  return <Dashboard session={auth.session} onSignOut={auth.signOut} />
}

function Dashboard({ session, onSignOut }) {
  const { phase, device, latest, history, events, lastUpdated, lastError, paused, ticking, setPaused, refresh } =
    useCloudTelemetry()
  const [metric, setMetric] = useState('battery')
  const now = useNow(1000)

  const lastSeen = device?.lastSeen ?? (latest ? new Date(latest.at).toISOString() : null)
  // live | late | offline | unknown. 'unknown' (no heartbeat row at all) is
  // reported as offline as soon as the first read finishes.
  const status = heartbeatState(lastSeen, now)
  const online = status === 'live'
  const late = status === 'late'
  const lastSeenMs = lastSeen ? Date.parse(lastSeen) : null
  const lastSeenAge = lastSeenMs !== null && Number.isFinite(lastSeenMs) ? Math.max(0, now - lastSeenMs) : null

  const connecting = phase === 'loading'
  const hasData = Boolean(device || latest)

  const recent = history.slice(-SPARK_POINTS)
  const batterySpark = recent.map((point) => point.battery)
  const memorySpark = recent.map((point) => point.memory)
  const cpuSpark = recent.map((point) => point.cpu)
  // Seconds between consecutive stored samples: a flat line means a steady heartbeat.
  const heartbeatSpark = recent.slice(1).map((point, index) => Math.round((point.at - recent[index].at) / 1000))

  const batteryTemp = latest?.temperature != null ? formatTemperature(latest.temperature) : null
  const batterySub = latest ? (
    <>
      {latest.charging && <Zap size={13} strokeWidth={2.4} aria-hidden="true" />}
      <span>{latest.charging ? 'Charging' : 'Not charging'}</span>
      {batteryTemp && (
        <>
          <span className="dot-sep" aria-hidden="true">
            ·
          </span>
          <span>{batteryTemp}</span>
        </>
      )}
    </>
  ) : connecting ? (
    'Reading Supabase…'
  ) : (
    'No battery rows yet'
  )

  const memorySub =
    latest?.memory != null
      ? latest.memoryUsedGiB != null && latest.memoryTotalGiB != null
        ? `${latest.memoryUsedGiB.toFixed(1)} of ${latest.memoryTotalGiB.toFixed(1)} GiB in use`
        : 'From device_metrics'
      : connecting
        ? 'Reading Supabase…'
        : 'No memory rows yet'

  const coresSub = latest?.cores != null ? `${latest.cores} cores detected` : connecting ? 'Reading Supabase…' : 'Core count not reported'

  const statusValue = connecting ? 'Reading' : online ? 'Online' : late ? 'Late' : 'Offline'
  const statusSub =
    lastSeenAge !== null
      ? `Last heartbeat ${formatAgo(lastSeenAge)}`
      : connecting
        ? 'Reading Supabase…'
        : 'No heartbeat recorded'

  return (
    <div className="app">
      <Header
        status={status}
        connecting={connecting}
        hasData={hasData}
        error={lastError}
        paused={paused}
        lastUpdated={lastUpdated}
        ticking={ticking}
        now={now}
        email={session.user?.email}
        onTogglePause={() => setPaused(!paused)}
        onRefresh={refresh}
        onSignOut={onSignOut}
      />

      <LinkStrip status={status} connecting={connecting} />

      {lastError ? (
        <Notice
          tone="error"
          title="Supabase request failed."
          message={`Showing the data that could be read; retrying every ${REFRESH_MS / 1000} s.`}
          detail={lastError}
          ticking={ticking}
          onRetry={refresh}
        />
      ) : late ? (
        <Notice
          tone="warn"
          title="Heartbeat is late."
          message={`No heartbeat for ${formatDuration(lastSeenAge)} — expected about every ${HEARTBEAT_MS / 1000} s. Marked offline after ${ONLINE_THRESHOLD_MS / 1000} s.`}
          ticking={ticking}
          onRetry={refresh}
        />
      ) : !connecting && !online ? (
        <Notice
          tone="warn"
          title="Oppo F7 is offline."
          message={
            hasData
              ? `Showing the last rows stored in Supabase. The dashboard keeps checking every ${REFRESH_MS / 1000} s.`
              : 'No heartbeat has been recorded yet. Waiting for the phone to write to Supabase.'
          }
          detail={lastSeenAge !== null ? `Last heartbeat ${formatAgo(lastSeenAge)}.` : null}
          ticking={ticking}
          onRetry={refresh}
        />
      ) : null}

      <section className="stat-grid" aria-label="Latest vitals">
        <StatCard
          label="Battery"
          icon={BatteryCharging}
          accent="var(--amber)"
          value={latest?.battery ?? '—'}
          unit={latest?.battery != null ? '%' : null}
          sub={batterySub}
          sparkValues={batterySpark}
          emptySparkLabel="Collecting samples…"
        />

        <StatCard
          label="Memory usage"
          icon={MemoryStick}
          accent="var(--cobalt)"
          value={latest?.memory != null ? Math.round(latest.memory) : '—'}
          unit={latest?.memory != null ? '%' : null}
          sub={memorySub}
          sparkValues={memorySpark}
          emptySparkLabel="Collecting samples…"
        />

        <StatCard
          label="CPU load"
          icon={Cpu}
          accent="var(--teal)"
          value={latest?.cpu != null ? Math.round(latest.cpu) : '—'}
          unit={latest?.cpu != null ? '%' : null}
          sub={coresSub}
          sparkValues={cpuSpark}
          emptySparkLabel="Collecting samples…"
        />

        <StatCard
          label="Device status"
          icon={HeartPulse}
          accent={connecting ? 'var(--faint)' : online ? 'var(--green)' : late ? 'var(--amber)' : 'var(--red)'}
          value={statusValue}
          status
          alert={!online && !late && !connecting}
          sub={statusSub}
          sparkValues={heartbeatSpark}
          sparkColor={connecting ? 'var(--faint)' : online ? 'var(--green)' : late ? 'var(--amber)' : 'var(--red)'}
          emptySparkLabel="Sample gap (s)"
        />
      </section>

      <div className="main-grid">
        <PerformanceChart history={history} active={metric} onChange={setMetric} />

        <aside className="side-stack" aria-label="Device and activity">
          <DeviceCard device={device} latest={latest} history={history} now={now} status={status} />
          <ActivityCard events={events} />
        </aside>
      </div>

      <DeviceProfile />

      <footer className="page-footer">
        <span>HomeLab · Oppo F7 · Supabase → Vercel</span>
        <span>
          devices every {REFRESH_MS / 1000} s · history every {METRICS_REFRESH_MS / 1000} s · {session.user?.email}
        </span>
      </footer>
    </div>
  )
}
