import type { Vcard } from '../db/schema'

/** Henüz kaydedilmemiş boş kart: panel formu ve anasayfadaki deneme kartı bununla başlar. */
export const blank = (organizationId: string): Vcard => ({
  id: 0, code: '', organizationId, createdById: null,
  prefix: null, firstName: '', middleName: null, lastName: null, suffix: null, phoneticFirstName: null, phoneticLastName: null, nickname: null, photo: null,
  title: null, titleEn: null, department: null, company: null, email: null, phone: null, website: null, whatsapp: null,
  companyFromOrg: true, emailFromOrg: false, phoneFromOrg: false, websiteFromOrg: true,
  morePhones: [], moreEmails: [], moreWebsites: [], addresses: [], socials: [], dates: [], relations: [], customFields: [], birthday: null,
  note: null, temporaryNote: null, temporaryNoteUntil: null,
  publishedAt: null, verificationCodeHash: null, verificationExpiresAt: null, verificationSentAt: null, verificationAttempts: 0, verifiedEmail: null, pendingSince: null, linkSentTo: null,
  createdAt: new Date(), updatedAt: new Date(),
})
