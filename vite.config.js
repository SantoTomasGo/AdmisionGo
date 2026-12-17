import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  // Número de versión visible en la plataforma (sube en cada publicación).
  define: { __VERSION_WEB__: JSON.stringify(version) },
})
