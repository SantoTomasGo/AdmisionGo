import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  // Número de versión visible en la plataforma (sube en cada publicación).
  define: { __VERSION_WEB__: JSON.stringify(version) },
  // Dos entradas: la plataforma de escritorio (index.html) y AdmisionGo Móvil (movil/index.html), que es aparte.
  build: { rollupOptions: { input: { main: fileURLToPath(new URL('./index.html', import.meta.url)), movil: fileURLToPath(new URL('./movil/index.html', import.meta.url)) } } },
})
