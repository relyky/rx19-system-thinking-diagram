import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages 的專案網站位於 /<repo>/ 之下
  base: '/rx19-system-thinking-diagram/',
  plugins: [react()],
})
