import { and, eq, isNotNull, lt, sql } from 'drizzle-orm'
import { db } from '../db'
import { organization, rateLimit, vcard, type Organization, type Vcard } from '../db/schema'
import type { Locale } from '../i18n'
import { sendCardLink, sendCardVerification } from '../mail'
import { appUrl } from '../server/env'
import { deleteImage, deleteUnusedImages } from '../server/storage'
import { createVerificationCode, hashVerificationCode, matchesVerificationCode } from './code'
import { isOnDomain } from './domain'
import { fullName, resolveVcard } from './resolve'

const DAY = 86_400_000
const CODE_TTL = DAY
const MAX_ATTEMPTS = 5
const RESEND_WAIT = 60_000
const DAILY_MAILS = 300

/** Kart yeni kod istenmeden yayınlanabilir mi? Adres organizasyonun alan adındaysa veya bu kartta kodla doğrulandıysa evet. */
export const isTrusted = (email: string, card: Vcard, org: Organization) => isOnDomain(email, org.website) || card.verifiedEmail === email

/** Yayın durumu değişince "son güncelleme" değişmez: o tarih kartın bilgilerine aittir ve eşzamanlı düzenlemeyi yakalar. */
const sameDate = { updatedAt: sql`${vcard.updatedAt}` }
const update = async (id: number, values: Partial<Vcard>) => (await db.update(vcard).set({ ...sameDate, ...values }).where(eq(vcard.id, id)).returning())[0]!

/** Kartın adresi defalarca değiştirilerek sınırsız mail attırılamasın diye kartı açan kişi başına günlük sayaç. */
async function underMailLimit(card: Vcard) {
  const now = Date.now()
  const fresh = sql`${rateLimit.lastRequest} < ${now - DAY}`
  const [row] = await db.insert(rateLimit).values({ id: `kart-mail:${card.createdById ?? card.organizationId}`, key: `kart-mail:${card.createdById ?? card.organizationId}`, count: 1, lastRequest: now })
    .onConflictDoUpdate({ target: rateLimit.key, set: { count: sql`case when ${fresh} then 1 else ${rateLimit.count} + 1 end`, lastRequest: sql`case when ${fresh} then ${now} else ${rateLimit.lastRequest} end` } }).returning()
  return row!.count <= DAILY_MAILS
}

/** Mail servisi hata verirse kart kaydı bozulmaz, panel uyarı gösterir. */
async function deliver(card: Vcard, job: () => Promise<unknown>) {
  try {
    if (!(await underMailLimit(card))) throw new Error(`Günlük kart maili sınırı aşıldı: ${card.id}`)
    await job()
    return true
  } catch (error) {
    console.error(error)
    return false
  }
}

async function publish(card: Vcard, org: Organization, locale: Locale, email: string) {
  const next = await update(card.id, {
    publishedAt: card.publishedAt ?? new Date(), pendingSince: null, verificationCodeHash: null, verificationExpiresAt: null, verificationAttempts: 0,
  })
  if (next.linkSentTo === email) return { card: next, mailed: true }
  const mailed = await deliver(next, () => sendCardLink(email, locale, fullName(next), org.name, `${appUrl()}/q/${next.code}`))
  return { card: mailed ? await update(next.id, { linkSentTo: email }) : next, mailed }
}

async function requestVerification(card: Vcard, org: Organization, locale: Locale, email: string) {
  const code = createVerificationCode()
  const next = await update(card.id, {
    publishedAt: null, pendingSince: card.pendingSince ?? new Date(), verificationCodeHash: hashVerificationCode(card.id, code),
    verificationExpiresAt: new Date(Date.now() + CODE_TTL), verificationSentAt: new Date(), verificationAttempts: 0,
  })
  const url = `${appUrl()}/q/${card.code}/dogrula?kod=${code}`
  const mailed = await deliver(next, () => sendCardVerification(email, locale, fullName(card), org.name, code, url))
  // Gönderilemeyen kodun tarihi silinir: panel durumu gösterir ve beklemeden yeniden gönderilebilir.
  return { card: mailed ? next : await update(card.id, { verificationSentAt: null }), mailed }
}

/** Kart veya organizasyon değişince yayın durumunu kurala göre yeniden belirler. */
export async function applyPublishing(card: Vcard, org: Organization, locale: Locale, previousEmail?: string | null) {
  const email = resolveVcard(card, org).email
  if (!email) return { card: await update(card.id, { publishedAt: null, pendingSince: card.pendingSince ?? new Date() }), mailed: true }
  if (isTrusted(email, card, org)) return publish(card, org, locale, email)
  // Aynı adres zaten doğrulama bekliyorsa her kayıtta yeni kod gönderilmez.
  if (!card.publishedAt && card.verificationCodeHash && previousEmail === email) return { card, mailed: true }
  return requestVerification(card, org, locale, email)
}

export async function resendVerification(card: Vcard, org: Organization, locale: Locale) {
  const email = resolveVcard(card, org).email
  if (card.publishedAt && email && card.linkSentTo !== email) return publish(card, org, locale, email)
  if (card.publishedAt || !email) return { error: 'notPending' as const }
  if (card.verificationSentAt && Date.now() - card.verificationSentAt.getTime() < RESEND_WAIT) return { error: 'wait' as const }
  return requestVerification(card, org, locale, email)
}

export async function verifyCard(card: Vcard, org: Organization, locale: Locale, code: string) {
  const email = resolveVcard(card, org).email
  if (card.publishedAt) return { card, mailed: true }
  if (!card.verificationCodeHash || !card.verificationExpiresAt || !email) return { error: 'expired' as const }
  // Deneme sayısı kontrolden önce ve tek sorguda artar, eşzamanlı istekler sınırı aşamaz.
  const [claimed] = await db.update(vcard).set({ ...sameDate, verificationAttempts: card.verificationAttempts + 1 })
    .where(and(eq(vcard.id, card.id), eq(vcard.verificationAttempts, card.verificationAttempts), eq(vcard.verificationCodeHash, card.verificationCodeHash))).returning()
  if (!claimed) return { error: 'retry' as const }
  if (card.verificationExpiresAt < new Date() || claimed.verificationAttempts > MAX_ATTEMPTS) return { error: 'expired' as const }
  if (!matchesVerificationCode(card.id, code, card.verificationCodeHash)) return { error: 'wrongCode' as const }
  return publish(await update(card.id, { verifiedEmail: email }), org, locale, email)
}

/** 30 gündür doğrulanmayan kartları ve hiçbir kayıtta kullanılmayan görselleri siler. Günlük zamanlanmış görev çağırır. */
export async function deleteExpiredCards(now = new Date()) {
  const deleted = await db.delete(vcard).where(and(isNotNull(vcard.pendingSince), lt(vcard.pendingSince, new Date(now.getTime() - 30 * DAY)))).returning({ id: vcard.id, photo: vcard.photo })
  await Promise.all(deleted.map((c) => deleteImage(c.photo)))
  await deleteUnusedImages(new Date(now.getTime() - DAY), async () => {
    const [photos, logos] = await Promise.all([
      db.select({ key: vcard.photo }).from(vcard).where(isNotNull(vcard.photo)),
      db.select({ key: organization.logo }).from(organization).where(isNotNull(organization.logo)),
    ])
    return new Set([...photos, ...logos].map((r) => r.key!))
  })
  return deleted.length
}

export const organizationOf = async (id: string) => (await db.select().from(organization).where(eq(organization.id, id)))[0]
