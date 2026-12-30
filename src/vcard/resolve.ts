import type { Organization, Vcard } from '../db/schema'

/** Türkiye saatine göre bugün, YYYY-AA-GG. */
export const today = (now = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(now)

/**
 * Kartın dışarıya görünen hali: "organizasyondakini kullan" işaretli veya boş alanlar
 * organizasyondan gelir, süresi geçen geçici not düşer.
 */
export function resolveVcard(vcard: Vcard, organization: Organization, now = new Date()): Vcard {
  const pick = (own: string | null, fromOrg: boolean, org: string | null) => (fromOrg ? org : own || org)
  const temporaryNoteActive =
    !!vcard.temporaryNote && (!vcard.temporaryNoteUntil || vcard.temporaryNoteUntil >= today(now))
  return {
    ...vcard,
    company: pick(vcard.company, vcard.companyFromOrg, organization.name),
    email: pick(vcard.email, vcard.emailFromOrg, organization.email),
    phone: pick(vcard.phone, vcard.phoneFromOrg, organization.phone),
    website: pick(vcard.website, vcard.websiteFromOrg, organization.website),
    addresses: vcard.addresses.length || !organization.address ? vcard.addresses : [{ label: '', street: organization.address }],
    temporaryNote: temporaryNoteActive ? vcard.temporaryNote : null,
    temporaryNoteUntil: temporaryNoteActive ? vcard.temporaryNoteUntil : null,
  }
}

const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(' ')

export const fullName = (v: Pick<Vcard, 'prefix' | 'firstName' | 'middleName' | 'lastName' | 'suffix'>) =>
  join(v.prefix, v.firstName, v.middleName, v.lastName, v.suffix)
