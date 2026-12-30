import { sql, type InferInsertModel, type InferSelectModel } from 'drizzle-orm'
import { boolean, check, date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import { organization, user } from './auth'

const at = (name: string) => timestamp(name, { withTimezone: true })

/** Kartvizit. Alanlar Google Rehber'deki kişi alanlarını izler. */
export const vcard = pgTable(
  'vcard',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    /** bpv.tr/q/ sonrasındaki 8 karakter, büyük/küçük harf duyarlı. */
    code: text('code').notNull(),
    organizationId: text('organization_id').notNull().references(() => organization.id, { onDelete: 'cascade' }),
    createdById: text('created_by_id').references(() => user.id, { onDelete: 'set null' }),

    prefix: text('prefix'),
    firstName: text('first_name').notNull(),
    middleName: text('middle_name'),
    lastName: text('last_name'),
    suffix: text('suffix'),
    phoneticFirstName: text('phonetic_first_name'),
    phoneticLastName: text('phonetic_last_name'),
    nickname: text('nickname'),
    photo: text('photo'),

    title: text('title'),
    titleEn: text('title_en'),
    department: text('department'),
    company: text('company'),
    email: text('email'),
    phone: text('phone'),
    website: text('website'),
    /** WhatsApp numarası telefondan farklıysa. */
    whatsapp: text('whatsapp'),

    companyFromOrg: boolean('company_from_org').notNull().default(true),
    emailFromOrg: boolean('email_from_org').notNull().default(false),
    phoneFromOrg: boolean('phone_from_org').notNull().default(false),
    websiteFromOrg: boolean('website_from_org').notNull().default(true),

    morePhones: jsonb('more_phones').$type<{ label: string; value: string }[]>().notNull().default([]),
    moreEmails: jsonb('more_emails').$type<{ label: string; value: string }[]>().notNull().default([]),
    moreWebsites: jsonb('more_websites').$type<{ label: string; value: string }[]>().notNull().default([]),
    addresses: jsonb('addresses')
      .$type<{ label: string; street?: string; district?: string; city?: string; postalCode?: string; country?: string }[]>()
      .notNull()
      .default([]),
    socials: jsonb('socials').$type<{ label: string; value: string }[]>().notNull().default([]),
    dates: jsonb('dates').$type<{ label: string; value: string }[]>().notNull().default([]),
    relations: jsonb('relations').$type<{ label: string; value: string }[]>().notNull().default([]),
    customFields: jsonb('custom_fields').$type<{ label: string; value: string }[]>().notNull().default([]),
    birthday: date('birthday', { mode: 'string' }),

    note: text('note'),
    temporaryNote: text('temporary_note'),
    /** Geçici notun görüneceği son gün, bu gün dahil (Türkiye saati). */
    temporaryNoteUntil: date('temporary_note_until', { mode: 'string' }),

    /** Boşsa kart yayında değildir. */
    publishedAt: at('published_at'),
    verificationCodeHash: text('verification_code_hash'),
    verificationExpiresAt: at('verification_expires_at'),
    verificationSentAt: at('verification_sent_at'),
    verificationAttempts: integer('verification_attempts').notNull().default(0),
    /** Kodla doğrulanmış son adres. */
    verifiedEmail: text('verified_email'),
    /** Doğrulama beklemeye başladığı an. 30 gün sonra kart silinir. */
    pendingSince: at('pending_since'),
    /** Profil linkinin gönderildiği son adres, aynı mail iki kez gitmesin diye. */
    linkSentTo: text('link_sent_to'),

    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at').notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex('vcard_code_idx').on(t.code),
    index('vcard_org_idx').on(t.organizationId),
    // Süresi dolan doğrulanmamış kartları silen günlük görev için.
    index('vcard_pending_idx').on(t.pendingSince).where(sql`${t.pendingSince} is not null`),
    check('vcard_code_format', sql`${t.code} ~ '^[A-Za-z0-9]{8}$'`),
  ],
)

export type Vcard = InferSelectModel<typeof vcard>
export type NewVcard = InferInsertModel<typeof vcard>
