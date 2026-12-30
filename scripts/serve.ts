// Üretim derlemesini yerelde çalıştırır: npm run build && npm start
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
// Vercel'de çalışacak dosyanın kendisi. Tipi src/server.ts'ten gelir.
const { default: app } = (await import(new URL('../server.js', import.meta.url).href)) as typeof import('../src/server')

const port = Number(process.env.PORT ?? 4173)
const server = new Hono()
server.use(serveStatic({ root: './public' }))
server.all('*', (c) => app.fetch(c.req.raw))
serve({ fetch: server.fetch, port }, () => console.log(`http://localhost:${port}`))
