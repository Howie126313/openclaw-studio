import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@openclaw-dash\/ui\/(.+)/, replacement: path.resolve(__dirname, '../../packages/ui/src/$1') },
      { find: '@openclaw-dash/ui', replacement: path.resolve(__dirname, '../../packages/ui/src/index.ts') },
      { find: /^@openclaw-dash\/api-client\/(.+)/, replacement: path.resolve(__dirname, '../../packages/api-client/src/$1') },
      { find: '@openclaw-dash/api-client', replacement: path.resolve(__dirname, '../../packages/api-client/src/index.ts') },
      { find: /^@openclaw-dash\/pages\/(.+)/, replacement: path.resolve(__dirname, '../../packages/pages/src/$1') },
      { find: '@openclaw-dash/pages', replacement: path.resolve(__dirname, '../../packages/pages/src/index.ts') },
    ],
  },
  server: {
    port: 5180,
    proxy: {
      '/api': { target: 'http://127.0.0.1:5181', changeOrigin: true },
      '/terminal': { target: 'ws://127.0.0.1:5181', ws: true },
    },
  },
})
