import type { Vcard } from '../db/schema'
import { dialNumber, websiteUrl } from './format'
import { fullName } from './resolve'

const esc = (v: string) => v.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/([,;])/g, '\\$1')

/** RFC 2426: satırlar 75 baytı aşmaz. Çok baytlı karakterler (ş, ğ) bölünmez. */
function fold(line: string) {
  const out: string[] = []
  let current = ''
  let size = 0
  for (const char of line) {
    const bytes = Buffer.byteLength(char)
    if (size + bytes > 75) {
      out.push(current)
      current = ' '
      size = 1
    }
    current += char
    size += bytes
  }
  return [...out, current].join('\r\n')
}

const PHONE_TYPES: Record<string, string> = {
  cep: 'CELL', mobile: 'CELL', iş: 'WORK', work: 'WORK', ev: 'HOME', home: 'HOME', faks: 'WORK,FAX', fax: 'WORK,FAX',
}

/** Rehbere kaydedilecek vCard 3.0. iOS ve Android'in ikisinin de okuduğu sürüm budur. */
export function toVcf(v: Vcard, photo?: { type: 'JPEG' | 'PNG'; base64: string } | null) {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0']
  let group = 0
  const add = (name: string, value: string | null | undefined) => {
    if (value) lines.push(`${name}:${esc(value)}`)
  }
  const labelled = (name: string, label: string, value: string) => {
    const item = `item${++group}`
    lines.push(`${item}.${name}:${value}`, `${item}.X-ABLabel:${esc(label)}`)
  }

  lines.push(`N:${[v.lastName, v.firstName, v.middleName, v.prefix, v.suffix].map((p) => esc(p ?? '')).join(';')}`)
  add('FN', fullName(v))
  add('X-PHONETIC-FIRST-NAME', v.phoneticFirstName)
  add('X-PHONETIC-LAST-NAME', v.phoneticLastName)
  add('NICKNAME', v.nickname)
  if (v.company || v.department) lines.push(`ORG:${[v.company ?? '', ...(v.department ? [v.department] : [])].map(esc).join(';')}`)
  add('TITLE', v.title)

  if (v.phone) lines.push(`TEL;TYPE=${/^\+905/.test(dialNumber(v.phone)) ? 'CELL' : 'WORK'},VOICE,PREF:${dialNumber(v.phone)}`)
  for (const p of v.morePhones) {
    const type = PHONE_TYPES[p.label.toLocaleLowerCase('tr')]
    if (type) lines.push(`TEL;TYPE=${type}:${dialNumber(p.value)}`)
    else labelled('TEL', p.label, dialNumber(p.value))
  }
  add('EMAIL;TYPE=INTERNET,WORK,PREF', v.email)
  for (const e of v.moreEmails) labelled('EMAIL;TYPE=INTERNET', e.label, esc(e.value))
  if (v.website) add('URL;TYPE=WORK', websiteUrl(v.website))
  for (const w of v.moreWebsites) labelled('URL', w.label, esc(websiteUrl(w.value)))
  for (const a of v.addresses) {
    const street = [a.street, a.district].filter(Boolean).join(', ')
    labelled('ADR', a.label, ['', '', street, a.city, '', a.postalCode, a.country].map((p) => esc(p ?? '')).join(';'))
  }
  for (const s of v.socials) lines.push(`X-SOCIALPROFILE;TYPE=${s.label.toLowerCase().replace(/[^a-z0-9-]/g, '') || 'other'}:${esc(s.value)}`)
  add('BDAY', v.birthday)
  for (const d of v.dates) labelled('X-ABDATE', d.label, esc(d.value))
  for (const r of v.relations) labelled('X-ABRELATEDNAMES', r.label, esc(r.value))

  // Özel alanların vCard karşılığı yok, kaybolmasınlar diye nota eklenir.
  const notes = [v.note, v.temporaryNote, ...v.customFields.map((f) => `${f.label}: ${f.value}`)]
  add('NOTE', notes.filter(Boolean).join('\n'))
  if (photo) lines.push(`PHOTO;ENCODING=b;TYPE=${photo.type}:${photo.base64}`)
  lines.push(`REV:${v.updatedAt.toISOString()}`, 'END:VCARD')
  return `${lines.map(fold).join('\r\n')}\r\n`
}
