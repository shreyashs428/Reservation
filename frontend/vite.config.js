import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// API_URL lets a second backend (e.g. on another port) sit behind the dev/preview server.
const API_URL = process.env.API_URL || 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: { '/api': API_URL },
  },
  preview: {
    proxy: { '/api': API_URL },
  },
  build: {
    outDir: '../backend/static',
    emptyOutDir: true,
  },
})
