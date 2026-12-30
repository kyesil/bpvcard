import { z } from 'zod'
import { isHexColor } from '../lib/color'

// API'ye gelen form verisinin kuralları. Hata mesajları, panelin çevirdiği i18n anahtarlarıdır.

const optional = (max = 200) => z.string().trim().max(max, 'tooLong').transform((v) => v || null).nullable()
const site = (v: string | null) => !v || /^(https?:\/\/)?[^\s/:@]+\.[^\s/:@]{2,}(:\d+)?(\/\S*)?$/i.test(v)
const website = optional().refine(site, 'website')
const phone = optional(40).refine((v) => !v || (/^[+\d\s()./-]+$/.test(v) && v.replace(/\D/g, '').length >= 3), 'phone')
const email = z.string().trim().toLowerCase().max(200, 'tooLong').transform((v) => v || null).nullable().refine((v) => !v || z.email().safeParse(v).success, 'email')
const day = z.string().trim().transform((v) => v || null).nullable().refine((v) => !v || z.iso.date().safeParse(v).success, 'date')
const image = z.string().max(120).nullable()

const list = <T extends z.ZodType>(value: T) => z.array(z.object({ label: z.string().trim().max(60, 'tooLong'), value })).max(20)
const text = z.string().trim().min(1, 'required').max(300, 'tooLong')
const required = <T extends z.ZodType<string | null>>(schema: T) => schema.refine((v) => !!v, 'required').transform((v) => v as string)

export const vcardInput = z.object({
  prefix: optional(40), firstName: z.string().trim().min(1, 'required').max(80, 'tooLong'), middleName: optional(80), lastName: optional(80), suffix: optional(40),
  phoneticFirstName: optional(80), phoneticLastName: optional(80), nickname: optional(80), photo: image,
  title: optional(120), titleEn: optional(120), department: optional(120), company: optional(160),
  email, phone, website, whatsapp: phone,
  companyFromOrg: z.boolean(), emailFromOrg: z.boolean(), phoneFromOrg: z.boolean(), websiteFromOrg: z.boolean(),
  morePhones: list(required(phone)), moreEmails: list(required(email)), moreWebsites: list(required(website)), socials: list(required(website)),
  addresses: z.array(z.object({
    label: z.string().trim().max(60, 'tooLong'), street: z.string().trim().max(200, 'tooLong').optional(), district: z.string().trim().max(80, 'tooLong').optional(),
    city: z.string().trim().max(80, 'tooLong').optional(), postalCode: z.string().trim().max(20, 'tooLong').optional(), country: z.string().trim().max(80, 'tooLong').optional(),
  }).refine((a) => a.street || a.district || a.city || a.postalCode || a.country, { error: 'required', path: ['street'] })).max(10),
  dates: list(required(day)), relations: list(text), customFields: list(text),
  birthday: day, note: optional(2000), temporaryNote: optional(1000), temporaryNoteUntil: day,
})

export const organizationInput = z.object({
  name: z.string().trim().min(1, 'required').max(160, 'tooLong'), logo: image, website, email, phone, address: optional(400),
  color: z.string().refine(isHexColor, 'color'),
})

export const emailInput = z.object({ email: z.string().trim().toLowerCase().max(200, 'tooLong').pipe(z.email('email')) })
