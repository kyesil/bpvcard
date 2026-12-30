import { Hono } from 'hono'
import { routes } from './routes'

// Vercel giriş dosyası olarak src/server.ts'i arar ve içinde doğrudan 'hono' içe aktarımı bekler, bu satırlar kaldırılmamalı.
const app = new Hono()
app.all('*', (c) => routes.fetch(c.req.raw))

export default app
