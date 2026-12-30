// Vercel'in Build Output API biçimi: dosyalar CDN'e, kalan her adres tek fonksiyona gider.
// Vercel'in proje türünü tahmin etmesine gerek kalmaz. Önce npm run build çalışmış olmalıdır.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'

const out = '.vercel/output'
const fn = `${out}/functions/server.func`

await rm(out, { recursive: true, force: true })
await mkdir(fn, { recursive: true })
await cp('public', `${out}/static`, { recursive: true })
// Derlenen dosyaların ad listesi yalnızca sunucuya gerekir.
await rm(`${out}/static/manifest.json`)
await cp('public/manifest.json', `${fn}/public/manifest.json`)
await cp('dist/server.mjs', `${fn}/server.mjs`)
await writeFile(`${fn}/.vc-config.json`, JSON.stringify({
  runtime: `nodejs${process.versions.node.split('.')[0]}.x`,
  handler: 'server.mjs',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  supportsResponseStreaming: true,
  regions: ['fra1'],
}))
await writeFile(`${out}/config.json`, JSON.stringify({
  version: 3,
  routes: [
    { src: '^/assets/.*$', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
    { handle: 'filesystem' },
    { src: '^/.*$', dest: 'server' },
  ],
}))
console.log('Vercel çıktısı hazır.')
