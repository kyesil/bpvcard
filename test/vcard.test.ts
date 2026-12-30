import jsQR from 'jsqr'
import { describe, expect, test } from 'vitest'
import type { Organization, Vcard } from '../src/db/schema'
import { pickLocale } from '../src/i18n'
import { contrast, inkOn } from '../src/lib/color'
import { createCode, isCode } from '../src/vcard/code'
import { dialNumber, displayPhone, whatsappNumber } from '../src/vcard/format'
import { logoPlate, qrPath } from '../src/vcard/qr'
import { resolveVcard } from '../src/vcard/resolve'
import { toVcf } from '../src/vcard/vcf'
import QRCode from 'qrcode'

const org = { name: 'Örnek A.Ş.', email: 'bilgi@ornek.example', phone: '+902120000000', website: 'ornek.example' } as Organization
const base = {
  firstName: 'Çağrı', middleName: null, lastName: 'Işık', prefix: null, suffix: null, company: null, email: null, phone: null, website: null, whatsapp: null,
  companyFromOrg: false, emailFromOrg: false, phoneFromOrg: false, websiteFromOrg: false, note: null, temporaryNote: null, temporaryNoteUntil: null, birthday: null,
  morePhones: [], moreEmails: [], moreWebsites: [], addresses: [], socials: [], dates: [], relations: [], customFields: [], updatedAt: new Date(0),
} as unknown as Vcard

describe('kısa link', () => {
  test('8 alfanümerik karakterdir ve tekrar etmez', () => {
    const codes = Array.from({ length: 2000 }, createCode)
    expect(codes.every(isCode)).toBe(true)
    expect(new Set(codes).size).toBe(2000)
  })
})

describe('organizasyondan alma', () => {
  test('boş alan organizasyondan gelir', () => {
    expect(resolveVcard(base, org)).toMatchObject({ company: org.name, email: org.email, phone: org.phone, website: org.website })
  })
  test('işaretliyse karttaki değerin yerine organizasyon geçer, işaretli değilse kart kazanır', () => {
    const own = { ...base, email: 'ben@x.example', phone: '0555 000 00 01', phoneFromOrg: true }
    expect(resolveVcard(own, org)).toMatchObject({ email: 'ben@x.example', phone: org.phone })
  })
})

describe('geçici not', () => {
  const card = { ...base, temporaryNote: 'İzindeyim', temporaryNoteUntil: '2026-12-31' }
  test('son gün boyunca Türkiye saatine göre görünür', () => {
    expect(resolveVcard(card, org, new Date('2026-12-31T20:59:00Z')).temporaryNote).toBe('İzindeyim')
    expect(resolveVcard(card, org, new Date('2026-12-31T21:01:00Z')).temporaryNote).toBeNull()
  })
  test('süresi geçince rehber dosyasına da girmez', () => {
    expect(toVcf(resolveVcard(card, org, new Date('2027-02-01')))).not.toContain('İzindeyim')
    expect(toVcf(resolveVcard(card, org, new Date('2026-12-01')))).toContain('NOTE:İzindeyim')
  })
})

describe('rehber dosyası', () => {
  test('satırlar 75 baytı aşmaz, karakter bölünmez ve özel karakterler kaçırılır', () => {
    const note = `${'ğüşıöç'.repeat(40)}; a, b\\c\nikinci`
    const vcf = toVcf({ ...base, note }, { type: 'JPEG', base64: 'A'.repeat(500) })
    expect(vcf.split('\r\n').every((l) => Buffer.byteLength(l) <= 75)).toBe(true)
    const unfolded = vcf.replace(/\r\n /g, '')
    expect(unfolded).toContain(`NOTE:${'ğüşıöç'.repeat(40)}\\; a\\, b\\\\c\\nikinci`)
    expect(unfolded).toContain(`PHOTO;ENCODING=b;TYPE=JPEG:${'A'.repeat(500)}\r\n`)
    expect(unfolded).toContain('N:Işık;Çağrı;;;')
  })
  test('girilen metin yeni bir vCard satırı açamaz', () => {
    const vcf = toVcf({ ...base, title: 'x\r\nTEL:+1', customFields: [{ label: 'a\nTEL', value: 'b\rTEL:+2' }], socials: [{ label: 'x\r\nTEL', value: 'https://a.example' }] })
    expect(vcf).not.toMatch(/[\r\n]TEL/)
  })
})

describe('telefon', () => {
  test('Türkiye numaraları', () => {
    expect(dialNumber('0555 000 00 01')).toBe('+905550000001')
    expect(displayPhone('05550000001')).toBe('+90 555 000 00 01')
  })
  test('WhatsApp sabit hatta gösterilmez, ayrıca girildiyse gösterilir', () => {
    expect(whatsappNumber({ phone: '+902120000000', whatsapp: null })).toBeNull()
    expect(whatsappNumber({ phone: '05550000001', whatsapp: null })).toBe('905550000001')
    expect(whatsappNumber({ phone: null, whatsapp: '+902120000000' })).toBe('902120000000')
  })
})

test('şirket rengi ne olursa olsun metin kontrastı 4,5:1 sağlar', () => {
  for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) {
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
    expect(contrast(inkOn(hex), hex)).toBeGreaterThanOrEqual(4.5)
  }
})

test('ortası logoyla kapalı QR okunur', () => {
  const url = 'https://bpv.tr/q/DfXX2ErA'
  const { modules } = QRCode.create(url, { errorCorrectionLevel: 'H' })
  const { size, path } = qrPath(url)
  const plate = logoPlate(size)
  const dark = new Set<string>()
  for (const [, x, y, run] of path.matchAll(/M(\d+) (\d+)h(\d+)/g)) for (let i = 0; i < Number(run); i++) dark.add(`${Number(x) + i},${y}`)
  expect(dark.size).toBe(modules.data.reduce((sum: number, v: number) => sum + (v ? 1 : 0), 0))
  const scale = 6, quiet = 4, w = (size + quiet * 2) * scale
  const pixels = new Uint8ClampedArray(w * w * 4).fill(255)
  for (let py = 0; py < w; py++) for (let px = 0; px < w; px++) {
    const x = px / scale - quiet, y = py / scale - quiet
    const covered = x >= plate.x && x < plate.x + plate.width && y >= plate.y && y < plate.y + plate.height
    if (!covered && dark.has(`${Math.floor(x)},${Math.floor(y)}`)) pixels.fill(0, (py * w + px) * 4, (py * w + px) * 4 + 3)
  }
  expect(jsQR(pixels, w, w)?.data).toBe(url)
})

test('dil seçimi', () => {
  expect(pickLocale(undefined, 'tr-TR,tr;q=0.9')).toBe('tr')
  expect(pickLocale(undefined, 'de-DE')).toBe('en')
  expect(pickLocale('tr', 'en-US')).toBe('tr')
})
