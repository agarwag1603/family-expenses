import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The browser calls /api/..., and Vite forwards it to your API, so no CORS changes are needed.
const proxy = { '/api': { target: process.env.API_URL || 'http://localhost:8000', rewrite: p => p.replace(/^\/api/, '') } }

export default defineConfig({ plugins: [react()], server: { port: 5173, proxy }, preview: { port: 5173, proxy } })
