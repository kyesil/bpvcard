import devServer from '@hono/vite-dev-server'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Tarayıcı dosyaları public/ altına derlenir, canlıda CDN'den sunulur.
// Sayfaların HTML'ini her zaman Hono üretir (src/server.ts).
export default defineConfig({
  publicDir: 'static',
  plugins: [react(), tailwindcss(), devServer({ entry: 'src/server.ts', export: 'app', injectClientScript: false, exclude: [/^\/(src|node_modules|@.+)(\/.*)?$/, /^\/[^/]+\.(svg|png|jpg|mp4)$/, /\?(import|t=|v=).*/] })],
  resolve: { alias: { '@': '/src/panel' } },
  build: {
    outDir: 'public',
    emptyOutDir: true,
    manifest: 'manifest.json',
    rollupOptions: { input: ['src/panel/main.tsx', 'src/print/main.tsx', 'src/home/main.tsx', 'src/styles.css'] },
  },
})
