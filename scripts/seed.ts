// Yerel geliştirme verisi. Şirketler, kişiler ve portreler hayalidir, logolar bu veri için çizildi.
import { eq, inArray } from 'drizzle-orm'
import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { db, pool } from '../src/db'
import { member, organization, user, vcard, type NewVcard } from '../src/db/schema'
import { auth } from '../src/server/auth'
import data from './seed/data.json'

const host = new URL(process.env.DATABASE_URL!).hostname
if (!['127.0.0.1', 'localhost'].includes(host)) throw new Error('Geliştirme verisi yalnızca yerel veritabanına yüklenir.')

const day = 86_400_000
const ago = (days: number) => new Date(Date.now() - days * day)
const dateIn = (days: number) => new Date(Date.now() + days * day).toISOString().slice(0, 10)

const uploads = process.env.UPLOAD_DIR!
await mkdir(uploads, { recursive: true })
const source = new URL('./seed/', import.meta.url)
const images = (await readdir(source)).filter((name) => /\.(png|jpg)$/.test(name))
await Promise.all(images.map((name) => copyFile(new URL(name, source), `${uploads}/${name}`)))

const ids = data.companies.map((company) => company.id)
await db.delete(organization).where(inArray(organization.id, [...ids, 'demo', 'demo-acik']))
await db.insert(organization).values(data.companies.map((company, i) => ({ ...company, logo: `${company.id}-logo.png`, createdAt: ago(90 - i) })))

const cards = data.people.map((person, i): NewVcard => {
  const company = data.companies.find((item) => item.id === person.organizationId)!
  // Şirketin alan adında olmayan e-posta doğrulama bekler.
  const outside = !person.email.endsWith(`@${company.website}`)
  return {
    ...person,
    morePhones: [{ label: 'İş', value: company.phone }],
    temporaryNoteUntil: person.temporaryNote ? dateIn(12) : null,
    createdAt: ago(outside ? 4 : 60 - i), updatedAt: ago(outside ? 4 : i * 3),
    ...(outside ? { pendingSince: ago(4) } : { publishedAt: ago(60 - i) }),
  }
})
await db.insert(vcard).values(cards)

// Yalnızca yerelde kullanılan hesap.
const login = { name: 'Nermin Gürsoy', email: 'demo@bpv.example', password: 'demo-parola-1234' }
let [admin] = await db.select().from(user).where(eq(user.email, login.email))
if (!admin) await auth.api.signUpEmail({ body: login })
;[admin] = await db.update(user).set({ emailVerified: true, name: login.name }).where(eq(user.email, login.email)).returning()
await db.insert(member).values(ids.map((organizationId) => ({ id: `${organizationId}-uye`, organizationId, userId: admin!.id, role: 'owner' as const })))
await pool.end()
console.log(`${ids.length} şirket ve ${cards.length} kart yüklendi. Giriş: ${login.email} / ${login.password}`)
