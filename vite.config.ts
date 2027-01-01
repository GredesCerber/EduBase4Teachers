import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

// Path of the API folder as a literal glob (the project path may contain glob characters)
const serverDir = fileURLToPath(new URL('./server', import.meta.url))
  .replaceAll('\\', '/')
  .replace(/[$^*+?()[\]{}!@|]/g, '\\$&')

// The API listens on 127.0.0.1. With `localhost` Node may try ::1 first; on Windows that adds 250 ms to each request.
// The port is the API's own setting: PORT from the shell or from server/.env.
// Not Vite's loadEnv: it would also apply NODE_ENV from that file to the frontend build.
const serverEnv = new URL('./server/.env', import.meta.url)
const PORT = process.env.PORT ?? (fs.existsSync(serverEnv) ? parseEnv(fs.readFileSync(serverEnv, 'utf8')).PORT : undefined)
const API = `http://127.0.0.1:${PORT || 4000}`

// `--mode demo` builds the site that works without a server (src/demo), for GitHub Pages under this address
const DEMO_BASE = '/EduBase4Teachers/'
const demoBuild: Plugin = {
  name: 'demo-build',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('/src/main.tsx', '/src/demo/main.tsx') },
  // GitHub Pages answers an address it has no file for, such as /materials, with 404.html: there it is the site itself
  writeBundle: ({ dir }) => fs.copyFileSync(`${dir}/index.html`, `${dir}/404.html`),
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  ...(mode === 'demo' && { base: DEMO_BASE, build: { outDir: 'dist-demo' } }),
  plugins: [react(), mode === 'demo' && demoBuild],
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom', 'axios'],
  },
  server: {
    port: 5173,
    // Listens on localhost only. The dev server hands out project files, so never publish it: use `npm run tunnel`.
    fs: {
      // This list replaces Vite's default one, so the defaults are repeated here (checked in server/test/dev-server.test.js)
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem,key,p12,pfx,cer,der}',
        '.npmrc',
        '.yarnrc.yml',
        '**/.git/**',
        // The API code, its database and uploads (also through the npm workspace link)
        `${serverDir}/**`,
        '**/node_modules/edubase4teachers-server/**',
        '*.{db,sqlite,sqlite3}',
        '*.{db,sqlite,sqlite3}-*',
      ],
    },
    hmr: { overlay: true },
    // Improve stability on Windows/WSL/Network drives
    watch: { usePolling: false, interval: 150 },
    proxy: {
      '/api': {
        target: API,
        changeOrigin: true,
        secure: false,
      },
      // Proxy static uploads to avoid mixed content when app is opened via HTTPS tunnel
      '/uploads': {
        target: API,
        changeOrigin: true,
        secure: false,
      },
    },
  },
  preview: { port: 4173 },
}))
