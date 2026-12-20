import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const { API_PROXY_TARGET = 'http://localhost:5000' } = loadEnv(mode, process.cwd(), 'API_PROXY_TARGET')
  const proxy = { '/api': API_PROXY_TARGET }
  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, strictPort: true, proxy },
    preview: { port: 5173, strictPort: true, proxy },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('/node_modules/')) return
            if (/\/(recharts|victory-vendor|d3-[^/]+|react-redux|@reduxjs)\//.test(id)) return 'charts'
            if (/\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'react'
          },
        },
      },
    },
  }
})
