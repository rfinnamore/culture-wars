// One of two games. The live build has no VITE_TURF, so the turf war isn't even in its files.
if (import.meta.env.VITE_TURF === '1') void import('./turf/main.ts')
else void import('./old.tsx')
