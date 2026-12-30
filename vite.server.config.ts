import { defineConfig } from 'vite'

// Sunucu, kütüphaneleriyle birlikte tek dosyaya derlenir ve node_modules olmadan çalışır.
// Vercel'e giden çıktıyı scripts/vercel-output.ts hazırlar, npm start da aynı dosyayı çalıştırır.
export default defineConfig({
  publicDir: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  // Bu ikisi kütüphanelerin kullanmadığımız isteğe bağlı ekleridir.
  ssr: { noExternal: true, external: ['pg-native', '@react-email/render'] },
  build: {
    ssr: 'src/server.ts',
    outDir: 'dist',
    target: 'node22',
    rolldownOptions: { output: { entryFileNames: 'server.mjs', codeSplitting: false } },
  },
})
