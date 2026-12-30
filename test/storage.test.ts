import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, expect, test } from 'vitest'

// Canlıdaki S3 yolu, bellekte çalışan küçük bir S3 sunucusuyla denenir. Liste sayfa başına bir dosya döndürür.
const files = new Map<string, { data: Buffer; type?: string; modified: Date }>()
const xml = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>${body}`

const server = createServer(async (req, res) => {
  const url = new URL(req.url!, 'http://s3')
  const key = decodeURIComponent(url.pathname.replace(/^\/kova\/?/, ''))
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  if (!req.headers.authorization?.startsWith('AWS4-HMAC-SHA256')) return res.writeHead(403).end()
  if (req.method === 'PUT') {
    files.set(key, { data: Buffer.concat(chunks), type: req.headers['content-type'], modified: new Date() })
    return res.end()
  }
  if (req.method === 'DELETE') {
    files.delete(key)
    return res.writeHead(204).end()
  }
  if (!key) {
    const keys = [...files.keys()].filter((name) => name.startsWith(url.searchParams.get('prefix') ?? '')).sort()
    const from = Number(url.searchParams.get('continuation-token') ?? 0)
    const item = keys[from]
    const more = from + 1 < keys.length
    return res.setHeader('Content-Type', 'application/xml').end(xml(`<ListBucketResult><IsTruncated>${more}</IsTruncated>${more ? `<NextContinuationToken>${from + 1}</NextContinuationToken>` : ''}${item ? `<Contents><Key>${item}</Key><LastModified>${files.get(item)!.modified.toISOString()}</LastModified></Contents>` : ''}</ListBucketResult>`))
  }
  const file = files.get(key)
  if (!file) return res.writeHead(404, { 'Content-Type': 'application/xml' }).end(xml('<Error><Code>NoSuchKey</Code></Error>'))
  res.end(file.data)
})

let storage: typeof import('../src/server/storage')
beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  delete process.env.UPLOAD_DIR
  Object.assign(process.env, { S3_ENDPOINT: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, S3_REGION: 'eu-central-1', S3_BUCKET: 'kova', S3_ACCESS_KEY_ID: 'deneme', S3_SECRET_ACCESS_KEY: 'deneme' })
  storage = await import('../src/server/storage')
})
afterAll(() => { server.close() })

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])

test('görsel S3 deposuna yazılır, okunur ve silinir', async () => {
  const key = (await storage.saveImage('firma', png))!
  expect(files.get(`bpv/${key}`)?.type).toBe('image/png')
  expect(await storage.readImage(key)).toEqual({ type: 'image/png', data: Buffer.from(png) })
  await storage.deleteImage(key)
  expect(files.size).toBe(0)
  expect(await storage.readImage(key)).toBeNull()
})

test('temizlik yalnızca eski ve kullanılmayan bpv görsellerini siler', async () => {
  const old = new Date('2026-01-01')
  for (const name of ['bpv/a-eski.png', 'bpv/a-kullanilan.png', 'baska/a-eski.png', 'a-eski.png']) files.set(name, { data: Buffer.from(png), modified: old })
  files.set('bpv/a-yeni.png', { data: Buffer.from(png), modified: new Date() })
  await storage.deleteUnusedImages(new Date('2026-06-01'), async () => new Set(['a-kullanilan.png']))
  expect([...files.keys()].sort()).toEqual(['a-eski.png', 'baska/a-eski.png', 'bpv/a-kullanilan.png', 'bpv/a-yeni.png'])
})
