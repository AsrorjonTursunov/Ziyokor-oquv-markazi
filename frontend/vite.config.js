import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Keep the browser's Host header (changeOrigin: false), exactly like Nginx in
      // production. The API compares it with the Origin header to block CSRF.
      '/api': { target: 'http://127.0.0.1:4000', changeOrigin: false },
      // Logo and teacher photos uploaded in the admin panel.
      '/uploads': { target: 'http://127.0.0.1:4000', changeOrigin: false },
    },
  },
})
