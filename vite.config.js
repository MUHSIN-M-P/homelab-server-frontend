import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The browser talks to Supabase directly; Vite only serves the app. No API proxy
// is needed any more, which is also why the built bundle works unchanged on Vercel.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
})
