import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Production builds are served from GitHub Pages under /culture-wars/, so assets and
// the auth redirect path need that prefix. Development stays at the site root.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: mode === 'production' ? '/culture-wars/' : '/',
}))
