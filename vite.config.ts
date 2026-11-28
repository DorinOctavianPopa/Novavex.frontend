import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      rollupOptions: {
        output: {
          // Manual vendor chunking below can execute a chunk before another
          // chunk it depends on has finished running its top-level side
          // effects (e.g. @mui/icons-material reading a `styled` helper from
          // the @mui/material chunk before that chunk initializes it), which
          // throws "Cannot read properties of undefined" at runtime.
          // strictExecutionOrder makes Rolldown preserve source execution
          // order across chunks to prevent that, at a small bundle-size cost.
          strictExecutionOrder: true,
          // Rolldown's codeSplitting groups heavy vendor packages into their
          // own cacheable chunks instead of one large app bundle (see the
          // "chunks are larger than 500 kB" build warning this replaces).
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /[\\/]node_modules[\\/](react|react-dom|react-router-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: 'mui-icons-vendor',
                test: /[\\/]node_modules[\\/]@mui[\\/]icons-material[\\/]/,
                priority: 25,
              },
              {
                name: 'mui-pickers-vendor',
                test: /[\\/]node_modules[\\/]@mui[\\/]x-date-pickers[\\/]/,
                priority: 25,
              },
              {
                name: 'mui-tree-vendor',
                test: /[\\/]node_modules[\\/]@mui[\\/]x-tree-view[\\/]/,
                priority: 25,
              },
              {
                name: 'mui-vendor',
                test: /[\\/]node_modules[\\/](@mui|@emotion)[\\/]/,
                priority: 20,
                maxSize: 250000,
              },
              {
                name: 'material-react-table-vendor',
                test: /[\\/]node_modules[\\/]material-react-table[\\/]/,
                priority: 20,
              },
              {
                name: 'i18n-vendor',
                test: /[\\/]node_modules[\\/](i18next|react-i18next)[\\/]/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
    server: {
      // Default 5173 falls inside a Windows Hyper-V/WSL dynamic port exclusion
      // range (observed 5125-5224 via `netsh int ipv4 show excludedportrange
      // protocol=tcp`), which makes listen() fail with EACCES on some hosts.
      // 5225 sits just outside that range; override with VITE_DEV_PORT if needed.
      port: Number(env.VITE_DEV_PORT ?? 5225),
      strictPort: false,
      // NovavexWA (LoginController.cs) does not configure CORS, so requests to /api/* are
      // proxied to the backend in dev to avoid cross-origin failures. Override the target
      // with VITE_BACKEND_URL if the backend runs on a different host/port.
      proxy: {
        '/api': {
          target: env.VITE_BACKEND_URL ?? 'https://localhost:7150',
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }
})
