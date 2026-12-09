import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/landing/',
  plugins: [react(), tailwindcss()],
  build: { outDir: '../public/landing', emptyOutDir: true },
})
