// Yerel veritabanı ve demo verisi gerekir: npm run db:migrate && npm run db:seed
import { existsSync } from 'node:fs'
import { afterAll, expect, test } from 'vitest'
import { db, pool } from '../src/db'
import { vcard } from '../src/db/schema'
import { app } from '../src/server'

afterAll(async () => { await pool.end() })

test('oturum yokken panel API’si kapalıdır', async () => {
  const res = await app.request('/api/me')
  expect(res.status).toBe(401)
  expect(await res.text()).not.toContain('Tınıkat')
})

test('yayındaki kart rehber dosyası verir', async () => {
  const res = await app.request('/q/q7Mx2Kp9/kisi.vcf')
  expect(res.status).toBe(200)
  expect(res.headers.get('content-type')).toContain('text/vcard')
  expect(res.headers.get('content-disposition')).toContain('Derya-Basaran.vcf')
  expect(await res.text()).toContain('PHOTO;ENCODING=b;TYPE=JPEG:')
})

test('doğrulanmamış kart ve yanlış harf büyüklüğü rehber dosyası vermez', async () => {
  expect((await app.request('/q/X5rK7bHs/kisi.vcf')).status).toBe(404)
  expect((await app.request('/q/Q7mX2kP9/kisi.vcf')).status).toBe(404)
})

test('görsel adresi klasör dışına çıkamaz', async () => {
  for (const key of ['..%2F..%2Fdocker-compose.yml', '..%2Ftinikat-derya.jpg', 'yok.png']) {
    expect((await app.request(`/gorsel/${key}`)).status).toBe(404)
  }
})

test('aynı kısa kod iki kez kaydedilemez', async () => {
  await expect(db.insert(vcard).values({ code: 'q7Mx2Kp9', organizationId: 'tinikat', firstName: 'Kopya' })).rejects.toThrow()
})

test.each([['/', 'tr', '/'], ['/en', 'en', '/en']])('anasayfa %s: dil, kanonik adres ve yapısal veri', async (path, lang, canonical) => {
  const res = await app.request(path)
  const html = await res.text()
  expect(res.status).toBe(200)
  expect(res.headers.get('x-robots-tag')).toBeNull()
  expect(html).toContain(`<html lang="${lang}">`)
  expect(html).toMatch(new RegExp(`rel="canonical" href="https?://[^/"]+${canonical}"`))
  expect(html.match(/hrefLang="(tr|en|x-default)"/gi)!.length).toBeGreaterThanOrEqual(3)
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]!)
  const faq = data['@graph'].find((x: { '@type': string }) => x['@type'] === 'FAQPage')
  for (const file of html.match(/\/tanitim[\w-]*\.(mp4|jpg)/g)!) expect(existsSync(`static${file}`)).toBe(true)
  // Yapısal verideki her soru sayfada da görünür.
  for (const q of faq.mainEntity) expect(html).toContain(`<h3 class="text-xl leading-snug font-semibold">${q.name}</h3>`)
})

test('arama motoru dosyaları', async () => {
  expect(await (await app.request('/robots.txt')).text()).toContain('/sitemap.xml')
  const sitemap = await (await app.request('/sitemap.xml')).text()
  expect(sitemap.match(/<loc>/g)).toHaveLength(2)
  expect(sitemap).not.toContain('/q/')
  expect((await app.request('/llms.txt')).status).toBe(200)
})

test('kart sayfası dizine girmez, olmayan sayfa 404 verir', async () => {
  expect((await app.request('/q/q7Mx2Kp9')).headers.get('x-robots-tag')).toContain('noindex')
  const missing = await app.request('/yok')
  expect(missing.status).toBe(404)
  expect(await missing.text()).toContain('</main>')
  const api = await app.request('/api/yok')
  expect(api.status).toBeGreaterThanOrEqual(400)
  expect(api.headers.get('content-type')).toContain('json')
})
