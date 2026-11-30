import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { pagePreviews } from './scripts/page-previews'
import { optimizedImages } from './scripts/optimized-images'

// https://vite.dev/config/
export default defineConfig({
  plugins: [optimizedImages(), react(), pagePreviews()],
  build: {
    manifest: true,
    target: 'es2020',
    cssCodeSplit: true,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
      },
      // Let Rollup follow actual import boundaries. Forced vendor groups can
      // pull admin-only dependencies into public routes or create import cycles.
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/.netlify/functions': {
        target: 'http://localhost:8888',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
