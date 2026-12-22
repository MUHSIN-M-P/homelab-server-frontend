# HomeLab Dashboard

Private React/Vite dashboard for the Oppo F7 home server. It signs in with **Supabase Auth**, reads the phone's heartbeat and telemetry from Supabase tables, and charts the stored history with **Recharts**. Icons by **Lucide**; fonts bundled locally (IBM Plex Sans / Sans Condensed / Mono, via `@fontsource`).

## Data flow

```
Oppo F7  ──heartbeat──▶  Supabase (Auth + devices + device_metrics)  ──▶  Vercel (static Vite build)  ──▶  Browser
```

The browser never talks to the phone. It uses the signed-in user's JWT with the Supabase URL and **publishable** key; Row Level Security is what keeps the data private.

## What the dashboard does

- **Login first.** `useAuth` restores any saved session with `supabase.auth.getSession()`, follows `onAuthStateChange()`, signs in with `signInWithPassword({ email, password })` and signs out with `signOut()`. No device or metric query runs until a session exists.
- **Device status** from `devices.select('*').eq('id', 'oppo-f7').maybeSingle()`, re-read **every 5 seconds** (the row is tiny). A heartbeat is expected every **60 s**: at 60 s the badge turns amber **late**, and at **60 s + 5 s** (65 s) the phone is **offline**. If there is no `last_seen` / no heartbeat row at all, the first completed read reports **offline** immediately instead of "waiting".
- **History** from `device_metrics` for `device_id = 'oppo-f7'`, limit 500 rows, drawn oldest → newest. History is re-read **every 30 seconds**; the 5 s device read only drives the heartbeat state, so the 500-row payload is not downloaded every 5 s.
- **Four vitals cards** — Battery, Memory usage, CPU load, Device status — each with a sparkline of the last 24 samples.
- **Performance history chart** with three switchable channels:
  - **Battery** — charge % (area) plus battery temperature (dashed line, right axis).
  - **Memory** — memory usage % with GiB used in the tooltip.
  - **CPU load** — percentage; values above 100% are kept and the y-axis expands, because a load average higher than the core count means work is queuing.
- **Data-path strip**: Oppo F7 → Heartbeat → Supabase → Vercel → Browser, with a live dot on the phone.
- **Cloud device card** with device id, model, last heartbeat clock/age, battery, memory, CPU load and stored sample count, plus a status chip.
- **Device profile panel** with static handset facts captured read-only over ADB: model **CPH1821**, **MediaTek Helio P60 (MT6771)**, 8-core arm64 CPU, **ARM Mali-G72 MP3** GPU, **Android 8.1.0 Oreo (API 27)**, build **CPH1821EX_11_A.36**, build date **3 October 2019**, security patch **5 September 2019**, kernel **4.4.95+ aarch64**, **1080 × 2280 @ 60 Hz** display, **108 GB** storage and a **Li-ion** battery (`src/lib/device.js`; not polled).
- **Session log** of sign-in, Supabase errors, online/offline transitions and charging changes.
- **Pause / Resume**, **Refresh** and **Sign out** controls.
- **Offline and error handling.** There is no simulated data. If the heartbeat is stale, the last stored rows stay on screen with an amber *"Oppo F7 is offline"* banner. If a Supabase request fails, the last data loaded in this tab stays visible with a red error banner. Both keep retrying every 15 s.

## Supabase setup

1. Install the client and create the env file:

   ```bash
   cd ~/Downloads/homelab-dashboard
   npm install
   cp .env.example .env.local
   ```

2. In **Supabase → Settings → API Keys**, copy the project URL and the **publishable** (anon) key into `.env.local`:

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
   ```

   `.env.local` is git-ignored. Only these two `VITE_` variables may live there — Vite inlines them into the browser bundle. **Never** put the service-role/secret key or the device token in a `VITE_` variable; those belong only in the backend / Supabase Edge Function environment.

3. Create the user you will sign in with in **Supabase → Authentication → Users** (or let them sign up).

4. Make sure the signed-in role can actually read both tables. Missing table privileges produce **`permission denied for table devices`** — RLS policies alone are not enough:

   ```sql
   -- 1. Table privileges for signed-in users (fixes "permission denied for table ...")
   grant usage on schema public to authenticated;
   grant select on public.devices, public.device_metrics to authenticated;

   -- 2. Row Level Security
   alter table public.devices enable row level security;
   alter table public.device_metrics enable row level security;

   create policy "authenticated read devices"
     on public.devices for select to authenticated using (true);
   create policy "authenticated read device_metrics"
     on public.device_metrics for select to authenticated using (true);
   ```

   If the policies already exist, run only the two `grant` statements. Writes are done by the phone/Edge Function with the secret key, so no insert policy is needed for the browser.

   To check what the browser role really sees, run this in the SQL editor:

   ```sql
   set role authenticated;
   select * from public.devices where id = 'oppo-f7';
   select count(*) from public.device_metrics where device_id = 'oppo-f7';
   reset role;
   ```

5. Start the dev server and open **http://127.0.0.1:5173**:

   ```bash
   npm run dev
   ```

   Without `.env.local` the app shows a setup screen explaining what is missing, rather than requesting any data.

Other scripts: `npm run build` (production bundle in `dist/`), `npm run preview` (serve the build on :4173), `npm run lint` (oxlint).

## Expected table shapes

Confirmed from the live project: `device_metrics.id` is `int8`, `device_id` is `text`, `recorded_at` is `timestamptz`, `battery_percentage` is `int4`, `battery_temperature` is `numeric`. The UI also tolerates common column-name variants (see `src/lib/cloud.js`). What it reads:

| Table | Columns used |
| --- | --- |
| `devices` | `id` (`oppo-f7`), `last_seen` (ISO timestamp), optional `name`, `model` |
| `device_metrics` | `device_id`, `recorded_at`, and any of: `battery_percentage` / `battery_level` / `battery_percent`, `battery_temperature` / `battery_temperature_c` (values > 100 treated as tenths of °C), `is_charging` / `charging` / `charging_status`, `memory_usage_percent` / `memory_usage` / `memory_percent`, `memory_used_bytes`, `memory_total_bytes`, `cpu_load` / `cpu_percent` / `cpu_percentage`, `cpu_cores` |

Notes:

- `cpu_load` (or `load_average`) values at or below the core count are treated as a 1-minute load average and converted with `load / cores × 100`. Larger values are treated as an already-computed percentage. If your backend stores something else, adjust `metricToPoint()` in `src/lib/cloud.js`.
- If one table is unreadable (denied or down), the dashboard keeps the other table's fresh data and shows a banner naming the failing table, instead of blanking everything. When both fail, the last data stays on screen.
- History is fetched newest-first (`.order('recorded_at', { ascending: false }).limit(500)`) and reversed client-side for the chart. Ordering ascending with `.limit(500)` would return the *oldest* 500 rows and freeze the chart once the table grows past the limit.
- The device row is read with `.maybeSingle()` so a missing row shows a warning in the session log instead of failing the whole query.

## Files

```
homelab-dashboard/
├─ index.html
├─ vite.config.js
├─ vercel.json               # Vite build + SPA rewrite for Vercel
├─ .env.example              # the two public VITE_ variables
├─ public/favicon.svg
└─ src/
   ├─ main.jsx
   ├─ index.css              # full design system (no Tailwind)
   ├─ App.jsx                # auth gate + dashboard composition
   ├─ components/
   │  ├─ AuthScreen.jsx      # email/password login
   │  ├─ BootScreen.jsx      # "Restoring your session…"
   │  ├─ SetupScreen.jsx     # shown when .env.local is missing/placeholder
   │  ├─ BrandMark.jsx
   │  ├─ Header.jsx          # brand, status badge, email, pause/refresh/sign out
   │  ├─ LinkStrip.jsx       # Oppo F7 → Heartbeat → Supabase → Vercel → Browser
   │  ├─ Notice.jsx          # offline / error banner
   │  ├─ StatCard.jsx
   │  ├─ Sparkline.jsx
   │  ├─ PerformanceChart.jsx
   │  ├─ DeviceCard.jsx
   │  ├─ DeviceProfile.jsx   # static ADB handset profile
   │  └─ ActivityCard.jsx
   ├─ hooks/
   │  ├─ useAuth.js          # session restore, onAuthStateChange, sign in/out
   │  ├─ useCloudTelemetry.js # 15 s refresh of devices + device_metrics
   │  └─ useNow.js
   └─ lib/
      ├─ supabase.js         # createClient(url, publishableKey)
      ├─ cloud.js            # row normalisers + online/offline helpers
      ├─ device.js           # static Oppo F7 handset profile
      ├─ constants.js        # DEVICE_ID, REFRESH_MS, ONLINE_THRESHOLD_MS, colours
      └─ format.js
```

## Deploy to Vercel

`vercel.json` tells Vercel to run `npm run build`, serve `dist`, and rewrite unknown paths to `index.html`. No API proxy or server routes are needed.

1. Import the repository in Vercel (or run `vercel` after `vercel login`).
2. Add the environment variables for **Production** (and Preview if wanted):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
3. Deploy. Vercel serves the static bundle over HTTPS; `/api` is not used by this frontend, so the Oppo never needs to be exposed publicly.
4. In **Supabase → Authentication → URL Configuration**, add the Vercel domain to the Site URL / redirect URLs if you use email confirmation or magic links.

## How fast is offline detection?

The badge, notice and status card are recomputed every second from `last_seen`, so the flip happens at the threshold itself — the 5 s device poll only picks up new heartbeats, it does not delay declaring the old one dead:

```
late     = last_seen is 60 s old
offline  = last_seen is 65 s old (60 s heartbeat + 5 s grace)
shown    ≈ 65 s after the last heartbeat, rounded up to the next 1 s clock tick
```

That is the whole point of the 5 s device read: no 3-minute wait, and the 500-row history is only fetched every 30 s.

Measure the backend's real cadence to confirm it writes every minute:

```sql
select recorded_at,
       recorded_at - lag(recorded_at) over (order by recorded_at) as gap
from public.device_metrics
where device_id = 'oppo-f7'
order by recorded_at desc
limit 10;
```

If the phone writes less often than every 60 s, expect false offline alarms — either make the backend insert every 60 s or raise `HEARTBEAT_MS` in `src/lib/constants.js` to the measured gap. `OFFLINE_GRACE_MS` (5 s) is the cushion above that.

## Tuning

Edit `src/lib/constants.js`:

- `DEVICE_ID` — `'oppo-f7'`
- `REFRESH_MS` — `5000` (5 s): `devices.last_seen` poll, drives online/late/offline
- `METRICS_REFRESH_MS` — `30000` (30 s): `device_metrics` history poll
- `HEARTBEAT_MS` — `60000`: heartbeat must arrive this often; turns **late** at this age
- `OFFLINE_GRACE_MS` — `5000`: extra grace after `HEARTBEAT_MS` before **offline** (offline at 65 s)
- `METRICS_LIMIT` — `500`
- `SPARK_POINTS` — `24` samples shown in the card sparklines

### Re-capturing the ADB profile

ADB is authorised over the network; these are the read-only commands used:

```bash
adb connect 100.125.202.27:5555
adb -s 100.125.202.27:5555 shell getprop ro.product.model
adb -s 100.125.202.27:5555 shell getprop ro.build.display.id
adb -s 100.125.202.27:5555 shell getprop ro.build.version.release
adb -s 100.125.202.27:5555 shell getprop ro.build.version.sdk
adb -s 100.125.202.27:5555 shell getprop ro.build.version.security_patch
adb -s 100.125.202.27:5555 shell getprop ro.board.platform
adb -s 100.125.202.27:5555 shell getprop ro.product.cpu.abilist
adb -s 100.125.202.27:5555 shell wm size
adb -s 100.125.202.27:5555 shell wm density
adb -s 100.125.202.27:5555 shell dumpsys battery
adb -s 100.125.202.27:5555 shell df -h /data
adb -s 100.125.202.27:5555 shell uname -a
adb -s 100.125.202.27:5555 shell 'dumpsys SurfaceFlinger | grep -m1 GLES'
```
