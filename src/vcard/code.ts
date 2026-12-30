import { createHash, randomInt, timingSafeEqual } from 'node:crypto'
import { randomId } from '../lib/id'

/** Kısa link kodu. Benzersizliği vcard_code_idx garanti eder, çakışmada yeniden üretilir. */
export const createCode = () => randomId(8)
export const isCode = (v: string) => /^[A-Za-z0-9]{8}$/.test(v)

/** E-posta doğrulama kodu: 8 rakam. */
export const createVerificationCode = () => String(randomInt(100_000_000)).padStart(8, '0')

export const hashVerificationCode = (vcardId: number, code: string) =>
  createHash('sha256').update(`${vcardId}:${code}:${process.env.BETTER_AUTH_SECRET}`).digest('hex')

export function matchesVerificationCode(vcardId: number, code: string, hash: string) {
  return timingSafeEqual(Buffer.from(hashVerificationCode(vcardId, code.replace(/\s/g, ''))), Buffer.from(hash))
}
