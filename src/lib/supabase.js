import { createClient } from '@supabase/supabase-js'

// Only the public URL and the publishable (anon) key belong in the browser.
// Row Level Security on `devices` and `device_metrics` is what keeps the data
// private — never put the service-role/secret key or the device token in a
// VITE_ variable, because Vite inlines those values into the bundle.
const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const publishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim()

const looksLikePlaceholder = /YOUR_PROJECT_REF|YOUR_SUPABASE|example\.supabase\.co/i

export const isSupabaseConfigured = Boolean(
  url && publishableKey && !looksLikePlaceholder.test(`${url} ${publishableKey}`),
)

export const supabase = isSupabaseConfigured
  ? createClient(url, publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null
