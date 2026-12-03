import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      output: {
        // 题库数据独立成 chunk：与界面代码并行加载，且题库更新时界面代码缓存仍有效
        manualChunks(id) {
          if (id.includes('bank.json')) return 'question-bank'
        },
      },
    },
  },
})
