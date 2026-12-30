import type { Vcard } from '../db/schema'

/** Arama ve kayıt için numara: yalnızca rakam ve baştaki +. Başında 0 olan numara Türkiye kabul edilir. */
export function dialNumber(phone: string) {
  const digits = phone.replace(/[^\d+]/g, '')
  if (digits.startsWith('+')) return digits
  if (digits.startsWith('00')) return `+${digits.slice(2)}`
  return digits.length === 11 && digits.startsWith('0') ? `+9${digits}` : digits
}

export function displayPhone(phone: string) {
  const tr = /^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(dialNumber(phone))
  return tr ? `+90 ${tr.slice(1).join(' ')}` : phone
}

/** WhatsApp numarası. Ayrıca girilmemişse telefon kullanılır, Türkiye sabit hatları hariç. */
export function whatsappNumber({ whatsapp, phone }: Pick<Vcard, 'whatsapp' | 'phone'>) {
  const number = dialNumber(whatsapp || phone || '')
  if (!number.startsWith('+')) return null
  if (!whatsapp && number.startsWith('+90') && !number.startsWith('+905')) return null
  return number.slice(1)
}

export const websiteUrl = (site: string) => (/^https?:\/\//i.test(site) ? site : `https://${site}`)
export const websiteLabel = (site: string) => site.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')

export const addressLines = (a: Vcard['addresses'][number]) =>
  [a.street, [a.postalCode, a.district].filter(Boolean).join(' '), [a.city, a.country].filter(Boolean).join(', ')].filter(
    (line): line is string => !!line,
  )
