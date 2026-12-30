import { defineConfig } from 'vite'

// Vercel src/server.ts'i birleştirmeden derler ve Node uzantısız içe aktarmaları açamaz. Bu yüzden sunucu tek dosyaya
// derlenir. Vercel kökteki server.js dosyasını src/server.ts'ten önce seçer. npm start da aynı dosyayı çalıştırır.
export default defineConfig({
  publicDir: false,
  build: {
    ssr: 'src/server.ts',
    outDir: '.',
    emptyOutDir: false,
    target: 'node22',
    rollupOptions: { output: { entryFileNames: 'server.js', inlineDynamicImports: true } },
  },
})
