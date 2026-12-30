// Gerçek veritabanıyla uçtan uca API testleri. Oluşturduğu kullanıcı ve organizasyonları sonda siler.
import { eq, inArray, like } from 'drizzle-orm'
import { existsSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { db, pool } from '../src/db'
import { organization, user, vcard, type Vcard } from '../src/db/schema'
import { app } from '../src/server'
import { pickLocale } from '../src/i18n'
import { isOnDomain } from '../src/vcard/domain'

const run = Date.now().toString(36)
const address = (name: string) => `${name}.${run}@test.example`
const orgs: string[] = []

const mailsTo = (to: string) => readdirSync(process.env.MAIL_DIR!).filter((f) => f.endsWith(`-${to}.html`)).sort().map((f) => readFileSync(join(process.env.MAIL_DIR!, f), 'utf8').replaceAll('&amp;', '&'))
const codeIn = (mail: string) => /kod=(\d{8})/.exec(mail)![1]!

const request = (cookie: string, method: string, path: string, body?: unknown) =>
  app.request(`/api${path}`, { method, headers: { cookie, origin: 'http://localhost:5173', 'x-locale': 'tr', ...(body !== undefined && { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) })
const json = async (res: Response | Promise<Response>) => (await res).json() as Promise<any>

async function signUp(name: string) {
  const email = address(name)
  const password = `parola-${run}`
  expect((await request('', 'POST', '/auth/sign-up/email', { name, email, password })).status).toBe(200)
  expect((await request('', 'POST', '/auth/sign-in/email', { email, password })).status).toBe(403)
  const url = new URL(/href="([^"]+verify-email[^"]+)"/.exec(mailsTo(email)[0]!)![1]!)
  const verified = await app.request(url.pathname + url.search)
  const cookie = verified.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
  const me = await json(request(cookie, 'GET', '/me'))
  orgs.push(me.organizations[0].id)
  return { email, cookie, personal: me.organizations[0], id: me.user.id as string }
}

const orgData = { name: 'Test Ltd', logo: null, website: 'firma.example', email: 'bilgi@firma.example', phone: null, address: null, color: '#0B5C6B' }
const cardData = {
  prefix: null, firstName: 'Çağrı', middleName: null, lastName: 'Işık', suffix: null, phoneticFirstName: null, phoneticLastName: null, nickname: null, photo: null,
  title: 'Müdür', titleEn: null, department: null, company: null, email: 'cagri@firma.example', phone: '0555 000 00 01', website: null, whatsapp: null,
  companyFromOrg: true, emailFromOrg: false, phoneFromOrg: false, websiteFromOrg: true, morePhones: [], moreEmails: [], moreWebsites: [], socials: [], addresses: [], dates: [],
  relations: [], customFields: [], birthday: null, note: null, temporaryNote: null, temporaryNoteUntil: null,
}

let owner: Awaited<ReturnType<typeof signUp>>
let guest: typeof owner
let org: string
const create = async (data: object) => (await json(request(owner.cookie, 'POST', `/organizations/${org}/cards`, { ...cardData, ...data }))) as { card: Vcard; mailed: boolean }

beforeAll(async () => {
  owner = await signUp('sahip')
  guest = await signUp('misafir')
  org = (await json(request(owner.cookie, 'POST', '/organizations', orgData))).id
  orgs.push(org)
})

afterAll(async () => {
  await db.delete(organization).where(inArray(organization.id, orgs))
  await db.delete(user).where(like(user.email, `%.${run}@test.example`))
  await pool.end()
})

test('kayıt olan kişinin kendi organizasyonu açılır ve tekrar açılmaz', async () => {
  expect(owner.personal).toMatchObject({ name: 'sahip', personal: true, role: 'owner', cards: 0 })
  const again = await Promise.all([1, 2, 3].map(() => json(request(guest.cookie, 'GET', '/me'))))
  expect(again.every((me) => me.organizations.length === 1)).toBe(true)
})

describe('yetki', () => {
  test('üye olmayan kişi organizasyonun hiçbir adresine erişemez', async () => {
    const { card } = await create({ email: 'yetki@firma.example' })
    const base = `/organizations/${org}`
    for (const [method, path, body] of [
      ['GET', '/cards'], ['GET', '/members'], ['PATCH', '', orgData], ['DELETE', ''], ['POST', '/cards', cardData], ['POST', '/images', {}], ['POST', '/invitations', { email: guest.email }],
      ['GET', `/cards/${card.id}`], ['PATCH', `/cards/${card.id}`, cardData], ['DELETE', `/cards/${card.id}`], ['POST', `/cards/${card.id}/verify`, { code: '1' }], ['POST', `/cards/${card.id}/resend`],
    ] as const) expect((await request(guest.cookie, method, base + path, body)).status, `${method} ${path}`).toBe(404)
    // Kendi organizasyonu üzerinden başkasının kart numarasını denemek de işe yaramaz.
    expect((await request(guest.cookie, 'PATCH', `/organizations/${guest.personal.id}/cards/${card.id}`, cardData)).status).toBe(404)
  })
  test('başka organizasyonun görseli karta bağlanamaz', async () => {
    expect((await request(guest.cookie, 'POST', `/organizations/${guest.personal.id}/cards`, { ...cardData, photo: `${org}-abc.jpg` })).status).toBe(422)
  })
  test('paket, kişisel ve rol alanları gövdeden değiştirilemez', async () => {
    await request(owner.cookie, 'PATCH', `/organizations/${org}?onay=1`, { ...orgData, plan: 'pro', cardLimit: 9999, personal: true })
    const [row] = await db.select().from(organization).where(eq(organization.id, org))
    expect(row).toMatchObject({ plan: 'free', cardLimit: null, personal: false })
  })
})

test('davet yalnızca davet edilen adresle kabul edilir, yönetici sahibi çıkaramaz', async () => {
  const invite = async (email: string) => {
    expect((await request(owner.cookie, 'POST', `/organizations/${org}/invitations`, { email })).status).toBe(201)
    return /davet\/([A-Za-z0-9]{32})/.exec(mailsTo(email).at(-1)!)![1]!
  }
  const other = await invite(address('baskasi'))
  expect((await request(guest.cookie, 'POST', `/invitations/${other}/accept`)).status).toBe(403)
  const old = await invite(guest.email.toUpperCase().toLowerCase())
  const mine = await invite(guest.email)
  expect((await request(guest.cookie, 'POST', `/invitations/${old}/accept`)).status).toBe(404)
  expect(JSON.stringify(await json(request(owner.cookie, 'GET', `/organizations/${org}/members`)))).not.toContain(mine)
  expect((await request(guest.cookie, 'POST', `/invitations/${mine}/accept`)).status).toBe(200)
  expect((await request(guest.cookie, 'GET', `/organizations/${org}/cards`)).status).toBe(200)

  const { members } = await json(request(guest.cookie, 'GET', `/organizations/${org}/members`))
  const idOf = (email: string) => members.find((m: { email: string }) => m.email === email).id
  expect((await request(guest.cookie, 'DELETE', `/organizations/${org}/members/${idOf(owner.email)}`)).status).toBe(403)
  expect((await request(guest.cookie, 'DELETE', `/organizations/${org}`)).status).toBe(403)
  expect((await request(owner.cookie, 'DELETE', `/organizations/${org}/members/${idOf(guest.email)}`)).status).toBe(204)
  expect((await request(guest.cookie, 'GET', `/organizations/${org}/cards`)).status).toBe(404)
})

describe('kart doğrulama', () => {
  test('alan adı kuralı', () => {
    expect(isOnDomain('a@firma.com', 'https://www.firma.com/tr')).toBe(true)
    expect(isOnDomain('a@mail.firma.com', 'firma.com')).toBe(true)
    expect(isOnDomain('a@sahtefirma.com', 'firma.com')).toBe(false)
    expect(isOnDomain('a@firma.com.kotu.net', 'firma.com')).toBe(false)
    expect(isOnDomain('a@com', 'com')).toBe(false)
    expect(isOnDomain('a@firma.com', null)).toBe(false)
  })
  test('alan adındaki kart hemen yayınlanır ve link maili bir kez gider', async () => {
    const { card, mailed } = await create({ email: 'alan@firma.example' })
    expect(card.publishedAt).toBeTruthy()
    expect(mailed).toBe(true)
    expect(mailsTo('alan@firma.example')).toHaveLength(1)
    expect(mailsTo('alan@firma.example')[0]).toContain(`/q/${card.code}`)
    await request(owner.cookie, 'PATCH', `/organizations/${org}/cards/${card.id}`, { ...cardData, email: 'alan@firma.example', title: 'Yeni' })
    expect(mailsTo('alan@firma.example')).toHaveLength(1)
  })
  test('dış adres kod ister, kod gelene kadar kart görünmez', async () => {
    const { card } = await create({ email: 'dis1@baska.example' })
    expect(card).toMatchObject({ publishedAt: null, verificationCodeHash: null })
    expect((await app.request(`/q/${card.code}/kisi.vcf`)).status).toBe(404)
    const code = codeIn(mailsTo('dis1@baska.example')[0]!)
    const path = `/organizations/${org}/cards/${card.id}/verify`
    expect(await json(request(owner.cookie, 'POST', path, { code: code === '00000000' ? '1' : '00000000' }))).toEqual({ error: 'wrongCode' })
    expect((await request(owner.cookie, 'POST', path, { code: `${code.slice(0, 4)} ${code.slice(4)}` })).status).toBe(200)
    expect((await app.request(`/q/${card.code}/kisi.vcf`)).status).toBe(200)
    expect(mailsTo('dis1@baska.example')).toHaveLength(2)
  })
  test('beş yanlıştan sonra doğru kod da kabul edilmez, eşzamanlı denemeler sınırı aşamaz', async () => {
    const { card } = await create({ email: 'dis2@baska.example' })
    const path = `/organizations/${org}/cards/${card.id}/verify`
    const results = await Promise.all(Array.from({ length: 12 }, () => json(request(owner.cookie, 'POST', path, { code: 'x' }))))
    expect(results.filter((r) => r.error === 'wrongCode').length).toBeLessThanOrEqual(5)
    for (let i = 0; i < 5; i++) await request(owner.cookie, 'POST', path, { code: 'x' })
    expect(await json(request(owner.cookie, 'POST', path, { code: codeIn(mailsTo('dis2@baska.example')[0]!) }))).toEqual({ error: 'expired' })
    expect((await request(owner.cookie, 'POST', `/organizations/${org}/cards/${card.id}/resend`)).status).toBe(429)
  })
  test('maildeki link açılınca değil, düğmeye basılınca yayınlar', async () => {
    const { card } = await create({ email: 'dis3@baska.example' })
    const code = codeIn(mailsTo('dis3@baska.example')[0]!)
    const current = async () => (await db.select().from(vcard).where(eq(vcard.id, card.id)))[0]!
    const form = { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' } }
    expect((await current()).publishedAt).toBeNull()
    expect((await app.request(`/q/${card.code}/dogrula`, { ...form, body: `kod=${code}` })).status).toBe(303)
    expect((await current()).publishedAt).not.toBeNull()
  })
  test('alan adı dışındaki adres yöneticinin kendisine ait olsa da kod ister', async () => {
    expect((await create({ email: owner.email })).card.publishedAt).toBeNull()
  })
  test('gönderilemeyen kod panelde görünür ve beklemeden yeniden gönderilir', async () => {
    const dir = process.env.MAIL_DIR
    delete process.env.MAIL_DIR
    const { card, mailed } = await create({ email: 'gitmedi@baska.example' })
    const live = await create({ email: 'gitmedi@firma.example' })
    process.env.MAIL_DIR = dir
    expect([mailed, card.verificationSentAt, live.mailed, live.card.linkSentTo]).toEqual([false, null, false, null])
    expect(live.card.publishedAt).toBeTruthy()
    for (const c of [card, live.card]) expect(await json(request(owner.cookie, 'POST', `/organizations/${org}/cards/${c.id}/resend`))).toMatchObject({ mailed: true })
    expect(mailsTo('gitmedi@baska.example')).toHaveLength(1)
    expect(mailsTo('gitmedi@firma.example')).toHaveLength(1)
    // Ulaşmış link ikinci kez gönderilmez.
    expect((await request(owner.cookie, 'POST', `/organizations/${org}/cards/${live.card.id}/resend`)).status).toBe(429)
  })
  test('başka yöneticinin değişikliği ezilmez, doğrulama ise açık formu bozmaz', async () => {
    const { card } = await create({ email: 'surum@baska.example' })
    const save = (title: string, version: string) => app.request(`/api/organizations/${org}/cards/${card.id}`, { method: 'PATCH', headers: { cookie: owner.cookie, origin: 'http://localhost:5173', 'content-type': 'application/json', 'x-surum': version }, body: JSON.stringify({ ...cardData, email: 'surum@baska.example', title }) })
    const opened = String(card.updatedAt)
    await request(owner.cookie, 'POST', `/organizations/${org}/cards/${card.id}/verify`, { code: codeIn(mailsTo('surum@baska.example')[0]!) })
    expect((await save('Birinci', opened)).status).toBe(200)
    expect((await save('İkinci', opened)).status).toBe(409)
    expect((await json(request(owner.cookie, 'GET', `/organizations/${org}/cards/${card.id}`))).title).toBe('Birinci')
  })
  test('kartların kullandığı organizasyon e-postası silinemez', async () => {
    const { id } = await json(request(owner.cookie, 'POST', '/organizations', { ...orgData, name: 'Adres' }))
    orgs.push(id)
    await request(owner.cookie, 'POST', `/organizations/${id}/cards`, { ...cardData, email: null, emailFromOrg: true })
    expect((await json(request(owner.cookie, 'PATCH', `/organizations/${id}?onay=1`, { ...orgData, name: 'Adres', email: null }))).fields).toEqual({ email: 'usedByCards' })
  })
  test('adres değişince kart yayından kalkar ve yeni kod gider', async () => {
    const { card } = await create({ email: 'once@firma.example' })
    const changed = await json(request(owner.cookie, 'PATCH', `/organizations/${org}/cards/${card.id}`, { ...cardData, email: 'sonra@baska.example' }))
    expect(changed.card.publishedAt).toBeNull()
    expect(changed.card.pendingSince).toBeTruthy()
    expect(mailsTo('sonra@baska.example')).toHaveLength(1)
  })
  test('organizasyon sitesi değişince önce onay istenir', async () => {
    const { id } = await json(request(owner.cookie, 'POST', '/organizations', { ...orgData, name: 'Site' }))
    orgs.push(id)
    const { card } = await json(request(owner.cookie, 'POST', `/organizations/${id}/cards`, { ...cardData, email: 'site@firma.example' }))
    const next = { ...orgData, name: 'Site', website: 'yeni.example' }
    expect(await json(request(owner.cookie, 'PATCH', `/organizations/${id}`, next))).toEqual({ error: 'affectsCards', count: 1 })
    expect((await json(request(owner.cookie, 'GET', `/organizations/${id}/cards/${card.id}`))).publishedAt).toBeTruthy()
    expect((await request(owner.cookie, 'PATCH', `/organizations/${id}?onay=1`, next)).status).toBe(200)
    expect((await json(request(owner.cookie, 'GET', `/organizations/${id}/cards/${card.id}`))).publishedAt).toBeNull()
  })
})

test('geçersiz alanlar yerleriyle bildirilir', async () => {
  const res = await request(owner.cookie, 'POST', `/organizations/${org}/cards`, { ...cardData, firstName: ' ', email: 'bozuk', website: 'javascript:alert(1)', socials: [{ label: 'x', value: 'javascript:alert(1)' }], birthday: '2026-02-31' })
  expect(res.status).toBe(422)
  expect((await json(res)).fields).toMatchObject({ firstName: 'required', email: 'email', website: 'website', 'socials.0.value': 'website', birthday: 'date' })
})

test('görsel yükleme yalnızca gerçek JPEG ve PNG kabul eder', async () => {
  const upload = (body: Uint8Array<ArrayBuffer>) => app.request(`/api/organizations/${org}/images`, { method: 'POST', headers: { cookie: owner.cookie, 'content-type': 'image/png' }, body })
  expect((await upload(new TextEncoder().encode('<svg onload="alert(1)"/>'))).status).toBe(422)
  expect((await upload(new Uint8Array(2 * 1024 * 1024 + 1))).status).toBe(413)
  const { key } = await json(upload(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2])))
  expect(key).toMatch(new RegExp(`^${org}-\\w{16}\\.jpg$`))
  expect((await app.request(`/gorsel/${key}`)).headers.get('content-type')).toBe('image/jpeg')
  await request(owner.cookie, 'PATCH', `/organizations/${org}?onay=1`, { ...orgData, logo: key })
  await request(owner.cookie, 'PATCH', `/organizations/${org}?onay=1`, orgData)
  expect((await app.request(`/gorsel/${key}`)).status).toBe(404)
})

test('günlük temizlik kullanılmayan eski görseli siler, yenisine ve kullanılana dokunmaz', async () => {
  const file = (name: string) => join(process.env.UPLOAD_DIR!, `${org}-${name}.jpg`)
  for (const name of ['eski', 'yeni', 'logo']) writeFileSync(file(name), 'x')
  for (const name of ['eski', 'logo']) utimesSync(file(name), new Date(0), new Date(0))
  await db.update(organization).set({ logo: `${org}-logo.jpg` }).where(eq(organization.id, org))
  await app.request('/api/cron/temizlik', { headers: { authorization: 'Bearer test-cron' } })
  expect(['eski', 'yeni', 'logo'].map((name) => existsSync(file(name)))).toEqual([false, true, true])
})

test.each([[undefined, 'tr'], ['tr;q=0,en;q=1', 'en'], ['de-DE,tr;q=0.8', 'en'], ['en;q=0.5,tr-TR', 'tr'], ['*', 'tr']])('tarayıcı dili %s -> %s', (header, locale) => {
  expect(pickLocale(undefined, header)).toBe(locale)
})

test('günlük temizlik yalnızca 30 günü dolan bekleyen kartları siler', async () => {
  const [old, fresh, live] = await Promise.all([create({ email: 'eski@baska.example' }), create({ email: 'taze@baska.example' }), create({ email: 'yayinda@firma.example' })])
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000)
  await db.update(vcard).set({ pendingSince: ago(31) }).where(eq(vcard.id, old.card.id))
  await db.update(vcard).set({ pendingSince: ago(29) }).where(eq(vcard.id, fresh.card.id))
  await db.update(vcard).set({ createdAt: ago(400) }).where(eq(vcard.id, live.card.id))
  expect((await app.request('/api/cron/temizlik')).status).toBe(401)
  expect((await app.request('/api/cron/temizlik', { headers: { authorization: 'Bearer test-cron' } })).status).toBe(200)
  const left = (await db.select({ id: vcard.id }).from(vcard).where(inArray(vcard.id, [old.card.id, fresh.card.id, live.card.id]))).map((r) => r.id)
  expect(left.sort()).toEqual([fresh.card.id, live.card.id].sort())
})
