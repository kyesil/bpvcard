import { and, count, desc, eq, gt, inArray, sql } from 'drizzle-orm'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { csrf } from 'hono/csrf'
import { createMiddleware } from 'hono/factory'
import type { z } from 'zod'
import { db } from '../db'
import { invitation, member, organization, user, vcard, type Invitation, type Member, type Organization, type Vcard } from '../db/schema'
import { pickLocale } from '../i18n'
import { randomId } from '../lib/id'
import { sendInvitation } from '../mail'
import { auth } from '../server/auth'
import { appUrl } from '../server/env'
import { deleteImage, MAX_IMAGE_BYTES, ownsImage, saveImage } from '../server/storage'
import { createCode } from '../vcard/code'
import { emailInput, organizationInput, vcardInput } from '../vcard/input'
import { applyPublishing, deleteExpiredCards, isTrusted, resendVerification, verifyCard } from '../vcard/publish'
import { resolveVcard } from '../vcard/resolve'

type SessionUser = typeof auth.$Infer.Session.user
type Env = { Variables: { user: SessionUser; organization: Organization; role: Member['role'] } }

const DAY = 86_400_000
/** Mail servisinin kötüye kullanılmasını sınırlar. */
const DAILY_CARDS = 100
const DAILY_INVITES = 30

/** Panelin API'si. */
export const api = new Hono<Env>()

api.use(csrf({ origin: (origin) => origin === new URL(appUrl()).origin }))
api.on(['GET', 'POST'], '/auth/*', (c) => auth.handler(c.req.raw))

// Vercel zamanlanmış görevi, Authorization başlığında CRON_SECRET gönderir.
api.get('/cron/temizlik', async (c) => {
  const secret = process.env.CRON_SECRET
  if (!secret || c.req.header('authorization') !== `Bearer ${secret}`) return c.json({ error: 'unauthorized' }, 401)
  return c.json({ deleted: await deleteExpiredCards() })
})

const localeOf = (c: Context) => pickLocale(c.req.header('x-locale'), c.req.header('accept-language'))

/** Davet linkini açan kişi henüz giriş yapmamış olabilir. Kimlik 32 karakterlik rastgele değerdir. */
api.get('/invitations/:id', async (c) => {
  const [row] = await db.select({ email: invitation.email, organization: organization.name }).from(invitation)
    .innerJoin(organization, eq(invitation.organizationId, organization.id))
    .where(and(eq(invitation.id, c.req.param('id')), gt(invitation.expiresAt, new Date())))
  return row ? c.json(row) : c.json({ error: 'notFound' }, 404)
})

const signedIn = createMiddleware<Env>(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session?.user.emailVerified) return c.json({ error: 'unauthorized' }, 401)
  c.set('user', session.user)
  await next()
})
api.use(signedIn)

/** Gövdeyi şemaya göre okur. Geçersizse alan adı -> hata anahtarı döner. */
async function read<T extends z.ZodType>(c: Context, schema: T) {
  const parsed = schema.safeParse(await c.req.json().catch(() => null))
  if (parsed.success) return { data: parsed.data as z.output<T> }
  return { invalid: c.json({ error: 'invalid', fields: Object.fromEntries(parsed.error.issues.map((i) => [i.path.join('.'), i.message])) }, 422) }
}

api.get('/me', async (c) => {
  const me = c.get('user')
  const personalId = `p${me.id}`
  const mine = () => db.select({ organization, role: member.role, cards: sql<number>`(select count(*)::int from ${vcard} where ${vcard.organizationId} = ${organization.id})` })
    .from(member).innerJoin(organization, eq(member.organizationId, organization.id)).where(eq(member.userId, me.id)).orderBy(desc(organization.personal), organization.name)
  let rows = await mine()
  // Kişisel organizasyon ilk girişte açılır.
  if (!rows.some((r) => r.organization.id === personalId)) {
    await db.transaction(async (tx) => {
      await tx.insert(organization).values({ id: personalId, name: me.name, email: me.email, personal: true }).onConflictDoNothing()
      await tx.insert(member).values({ id: randomId(), organizationId: personalId, userId: me.id, role: 'owner' }).onConflictDoNothing()
    })
    rows = await mine()
  }
  return c.json({ user: { id: me.id, name: me.name, email: me.email }, organizations: rows.map((r) => ({ ...r.organization, role: r.role, cards: r.cards })) })
})

api.post('/organizations', async (c) => {
  const { data, invalid } = await read(c, organizationInput)
  if (invalid) return invalid
  const id = randomId()
  const created = await db.transaction(async (tx) => {
    const [org] = await tx.insert(organization).values({ ...data, id, logo: null }).returning()
    await tx.insert(member).values({ id: randomId(), organizationId: id, userId: c.get('user').id, role: 'owner' })
    return org!
  })
  return c.json(created, 201)
})

api.post('/invitations/:id/accept', async (c) => {
  const me = c.get('user')
  const [found] = await db.select().from(invitation).where(and(eq(invitation.id, c.req.param('id')), gt(invitation.expiresAt, new Date())))
  if (!found) return c.json({ error: 'notFound' }, 404)
  if (found.email !== me.email.toLowerCase()) return c.json({ error: 'otherEmail' }, 403)
  await db.transaction(async (tx) => {
    await tx.insert(member).values({ id: randomId(), organizationId: found.organizationId, userId: me.id, role: 'admin' }).onConflictDoNothing()
    await tx.delete(invitation).where(eq(invitation.id, found.id))
  })
  return c.json({ organizationId: found.organizationId })
})

// Bundan sonraki her adres, kullanıcının üyesi olduğu bir organizasyona aittir.
const org = new Hono<Env>()

org.use(async (c, next) => {
  const [row] = await db.select({ organization, role: member.role }).from(member).innerJoin(organization, eq(member.organizationId, organization.id))
    .where(and(eq(member.organizationId, c.req.param('org')!), eq(member.userId, c.get('user').id)))
  if (!row) return c.json({ error: 'notFound' }, 404)
  c.set('organization', row.organization)
  c.set('role', row.role)
  await next()
})

const cardsOf = (organizationId: string) => db.select().from(vcard).where(eq(vcard.organizationId, organizationId)).orderBy(desc(vcard.updatedAt))

/** Doğrulama kodunun özeti tarayıcıya gönderilmez. */
const toClient = (card: Vcard): Vcard => ({ ...card, verificationCodeHash: null })

org.patch('/', async (c) => {
  const current = c.get('organization')
  const { data, invalid } = await read(c, organizationInput)
  if (invalid) return invalid
  if (data.logo && data.logo !== current.logo && !ownsImage(current.id, data.logo)) return c.json({ error: 'invalid', fields: { logo: 'image' } }, 422)

  // Web sitesi veya e-posta değişince yayındaki bazı kartlar yeniden doğrulama gerektirebilir. Önce sorulur.
  const next = { ...current, ...data }
  const cards = await cardsOf(current.id)
  // Adressiz kalan kart doğrulanamaz ve 30 gün sonra silinirdi.
  if (cards.some((card) => resolveVcard(card, current).email && !resolveVcard(card, next).email)) return c.json({ error: 'invalid', fields: { email: 'usedByCards' } }, 422)
  const affected = cards.filter((card) => {
    const email = resolveVcard(card, next).email
    return card.publishedAt && (!email || !isTrusted(email, card, next))
  })
  if (affected.length && c.req.query('onay') !== '1') return c.json({ error: 'affectsCards', count: affected.length }, 409)

  // Etkilenen kartlar organizasyonla aynı anda yayından kalkar. Mailler sonra gider, yarıda kalırsa panel "gönderilemedi" der.
  const saved = await db.transaction(async (tx) => {
    const [row] = await tx.update(organization).set(data).where(eq(organization.id, current.id)).returning()
    if (affected.length) {
      await tx.update(vcard).set({ publishedAt: null, pendingSince: new Date(), verificationCodeHash: null, verificationSentAt: null, updatedAt: sql`${vcard.updatedAt}` })
        .where(inArray(vcard.id, affected.map((card) => card.id)))
    }
    return row!
  })
  if (current.logo !== data.logo) await deleteImage(current.logo)
  for (const card of cards) {
    const before = resolveVcard(card, current).email
    const email = resolveVcard(card, saved).email
    if (before !== email || affected.includes(card) || (!card.publishedAt && email && isTrusted(email, card, saved))) await applyPublishing(card, saved, localeOf(c), before)
  }
  return c.json(saved)
})

org.delete('/', async (c) => {
  const current = c.get('organization')
  if (current.personal || c.get('role') !== 'owner') return c.json({ error: 'forbidden' }, 403)
  const cards = await cardsOf(current.id)
  await db.delete(organization).where(eq(organization.id, current.id))
  await Promise.all([current.logo, ...cards.map((card) => card.photo)].map(deleteImage))
  return c.body(null, 204)
})

org.post('/images', bodyLimit({ maxSize: MAX_IMAGE_BYTES, onError: (c) => c.json({ error: 'imageTooLarge' }, 413) }), async (c) => {
  const key = await saveImage(c.get('organization').id, new Uint8Array(await c.req.arrayBuffer()))
  return key ? c.json({ key }, 201) : c.json({ error: 'image' }, 422)
})

org.get('/members', async (c) => {
  const id = c.get('organization').id
  const [members, invitations] = await Promise.all([
    db.select({ id: member.id, userId: user.id, role: member.role, name: user.name, email: user.email }).from(member).innerJoin(user, eq(member.userId, user.id)).where(eq(member.organizationId, id)).orderBy(member.createdAt),
    db.select({ id: invitation.id, email: invitation.email, expiresAt: invitation.expiresAt }).from(invitation).where(eq(invitation.organizationId, id)).orderBy(invitation.createdAt),
  ])
  // Linki yalnızca davet edilen görür, yönetici ekranına kimlik yerine e-posta gider.
  return c.json({ members, invitations: invitations.map(({ email, expiresAt }): Pick<Invitation, 'email' | 'expiresAt'> => ({ email, expiresAt })) })
})

org.post('/invitations', async (c) => {
  const current = c.get('organization')
  const { data, invalid } = await read(c, emailInput)
  if (invalid) return invalid
  const [existing] = await db.select({ id: member.id }).from(member).innerJoin(user, eq(member.userId, user.id)).where(and(eq(member.organizationId, current.id), eq(user.email, data.email)))
  if (existing) return c.json({ error: 'invalid', fields: { email: 'alreadyMember' } }, 422)
  const [recent] = await db.select({ n: count() }).from(invitation).where(and(eq(invitation.inviterId, c.get('user').id), gt(invitation.createdAt, new Date(Date.now() - DAY))))
  if (recent!.n >= DAILY_INVITES) return c.json({ error: 'limit' }, 429)
  const values = { id: randomId(32), organizationId: current.id, email: data.email, inviterId: c.get('user').id, expiresAt: new Date(Date.now() + 7 * DAY), createdAt: new Date() }
  const [previous] = await db.select().from(invitation).where(and(eq(invitation.organizationId, current.id), eq(invitation.email, data.email)))
  // Yeniden davet eski linki geçersiz kılar. Mail gitmezse eski davet geri gelir.
  await db.insert(invitation).values(values).onConflictDoUpdate({ target: [invitation.organizationId, invitation.email], set: values })
  try {
    await sendInvitation(data.email, localeOf(c), current.name, c.get('user').name, `${appUrl()}/panel/davet/${values.id}`)
  } catch (error) {
    console.error(error)
    if (previous) await db.update(invitation).set(previous).where(eq(invitation.id, values.id))
    else await db.delete(invitation).where(eq(invitation.id, values.id))
    return c.json({ error: 'mail' }, 502)
  }
  return c.json({ email: data.email }, 201)
})

org.delete('/invitations/:email', async (c) => {
  await db.delete(invitation).where(and(eq(invitation.organizationId, c.get('organization').id), eq(invitation.email, c.req.param('email'))))
  return c.body(null, 204)
})

org.delete('/members/:id', async (c) => {
  const [removed] = await db.delete(member).where(and(eq(member.id, c.req.param('id')), eq(member.organizationId, c.get('organization').id), eq(member.role, 'admin'))).returning()
  return removed ? c.body(null, 204) : c.json({ error: 'forbidden' }, 403)
})

org.get('/cards', async (c) => c.json((await cardsOf(c.get('organization').id)).map(toClient)))

const card = async (c: Context<Env>) =>
  (await db.select().from(vcard).where(and(eq(vcard.id, Number(c.req.param('id')) || 0), eq(vcard.organizationId, c.get('organization').id))))[0]

/** Kart kuralları: fotoğraf bu organizasyona ait olmalı ve kartın bir e-posta adresi bulunmalı. */
function check(data: z.output<typeof vcardInput>, current: Organization, photo: string | null) {
  if (data.photo && data.photo !== photo && !ownsImage(current.id, data.photo)) return { photo: 'image' }
  if (!(data.emailFromOrg ? current.email : data.email || current.email)) return { email: 'required' }
  return null
}

org.post('/cards', async (c) => {
  const current = c.get('organization')
  const { data, invalid } = await read(c, vcardInput)
  if (invalid) return invalid
  const fields = check(data, current, null)
  if (fields) return c.json({ error: 'invalid', fields }, 422)
  const [[total], [recent]] = await Promise.all([
    db.select({ n: count() }).from(vcard).where(eq(vcard.organizationId, current.id)),
    db.select({ n: count() }).from(vcard).where(and(eq(vcard.createdById, c.get('user').id), gt(vcard.createdAt, new Date(Date.now() - DAY)))),
  ])
  if ((current.cardLimit !== null && total!.n >= current.cardLimit) || recent!.n >= DAILY_CARDS) return c.json({ error: 'limit' }, 429)

  let created: Vcard | undefined
  for (let attempt = 0; attempt < 5 && !created; attempt++) {
    ;[created] = await db.insert(vcard).values({ ...data, code: createCode(), organizationId: current.id, createdById: c.get('user').id, pendingSince: new Date() }).onConflictDoNothing({ target: vcard.code }).returning()
  }
  if (!created) throw new Error('Benzersiz kısa kod üretilemedi.')
  const result = await applyPublishing(created, current, localeOf(c))
  return c.json({ card: toClient(result.card), mailed: result.mailed }, 201)
})

org.get('/cards/:id', async (c) => {
  const found = await card(c)
  return found ? c.json(toClient(found)) : c.json({ error: 'notFound' }, 404)
})

org.patch('/cards/:id', async (c) => {
  const current = c.get('organization')
  const found = await card(c)
  if (!found) return c.json({ error: 'notFound' }, 404)
  const { data, invalid } = await read(c, vcardInput)
  if (invalid) return invalid
  // Form açıldıktan sonra başka bir yönetici kartı değiştirdiyse onun değişikliği ezilmez.
  const openedAt = Date.parse(c.req.header('x-surum') ?? '')
  if (openedAt && openedAt !== found.updatedAt.getTime()) return c.json({ error: 'conflict' }, 409)
  const fields = check(data, current, found.photo)
  if (fields) return c.json({ error: 'invalid', fields }, 422)
  const [saved] = await db.update(vcard).set(data).where(and(eq(vcard.id, found.id), sql`date_trunc('milliseconds', ${vcard.updatedAt}) = ${found.updatedAt.toISOString()}::timestamptz`)).returning()
  if (!saved) return c.json({ error: 'conflict' }, 409)
  if (found.photo !== data.photo) await deleteImage(found.photo)
  const result = await applyPublishing(saved, current, localeOf(c), resolveVcard(found, current).email)
  return c.json({ card: toClient(result.card), mailed: result.mailed })
})

org.delete('/cards/:id', async (c) => {
  const found = await card(c)
  if (!found) return c.json({ error: 'notFound' }, 404)
  await db.delete(vcard).where(eq(vcard.id, found.id))
  await deleteImage(found.photo)
  return c.body(null, 204)
})

org.post('/cards/:id/verify', async (c) => {
  const found = await card(c)
  if (!found) return c.json({ error: 'notFound' }, 404)
  const { code } = (await c.req.json().catch(() => ({}))) as { code?: unknown }
  const result = await verifyCard(found, c.get('organization'), localeOf(c), String(code ?? ''))
  return 'error' in result ? c.json({ error: result.error }, 422) : c.json({ card: toClient(result.card), mailed: result.mailed })
})

org.post('/cards/:id/resend', async (c) => {
  const found = await card(c)
  if (!found) return c.json({ error: 'notFound' }, 404)
  const result = await resendVerification(found, c.get('organization'), localeOf(c))
  return 'error' in result ? c.json({ error: result.error }, 429) : c.json({ card: toClient(result.card), mailed: result.mailed })
})

// Hono alt uygulamanın o ana kadarki rotalarını kopyalar, bu yüzden en sonda bağlanır.
api.route('/organizations/:org', org)
