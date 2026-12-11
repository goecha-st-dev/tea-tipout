import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
let revision = ''
try {
  revision = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: fileURLToPath(new URL('.', import.meta.url)), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
} catch { /* Source archives and local builds without Git retain a local identifier. */ }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __TIPOUT_VERSION__: JSON.stringify(version),
    __TIPOUT_REVISION__: JSON.stringify(revision),
  },
  resolve: {
     alias: { 
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '~': fileURLToPath(new URL('./src/components', import.meta.url)
    ),
    pages: fileURLToPath(new URL('./src/pages', import.meta.url)
   ),
  }
},
 
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:5221',
      changeOrigin: true,
    },
  },
},
});

