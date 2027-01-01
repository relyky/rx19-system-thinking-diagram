import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages 的專案網站位於 /<repo>/ 之下
  base: '/rx19-system-thinking-diagram/',
  plugins: [react()],
  build: {
    // 保留原生 light-dark()。轉譯後的顏色在 :root 就固定，匯出 PNG 無法單獨改用淺色
    cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
  },
})
