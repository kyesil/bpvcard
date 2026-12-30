import { Cake, Clock, FileText, Globe, Mail, MapPin, Phone, UserPlus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Logo, WhatsAppIcon } from '../brand'
import type { Organization, Vcard } from '../db/schema'
import { formatDate, messages, type Locale } from '../i18n'
import { inkOn } from '../lib/color'
import { Email } from './email'
import { imageUrl } from '../lib/image'
import { addressLines, dialNumber, displayPhone, websiteLabel, websiteUrl, whatsappNumber } from '../vcard/format'
import { logoPlate, qrPath } from '../vcard/qr'
import { fullName } from '../vcard/resolve'

const action = 'flex min-h-17 flex-col items-center justify-center gap-1 rounded-xl border border-line bg-surface text-sm font-semibold transition-colors hover:bg-hover active:bg-line'

const textLink = 'flex min-h-11 items-center rounded-md px-2 font-semibold underline decoration-field underline-offset-4 hover:decoration-ink'

function Row({ icon, label, href, children }: { icon: ReactNode; label: string; href?: string; children: ReactNode }) {
  const body = (
    <>
      <span className="mt-0.5 text-muted [&>svg]:size-5.5" aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-muted">{label}</span>
        <span className="block text-lg leading-snug font-medium wrap-anywhere">{children}</span>
      </span>
    </>
  )
  const className = 'flex min-h-16 items-start gap-4 py-3'
  return (
    <li className="border-b border-line last:border-0">
      {href ? <a href={href} className={`${className} -mx-3 rounded-lg px-3 transition-colors hover:bg-hover`}>{body}</a> : <div className={className}>{body}</div>}
    </li>
  )
}

/** Karşıdaki kişinin gördüğü kart. `vcard` resolveVcard'dan geçmiş olmalıdır. */
export function CardPage({ vcard, organization, locale, url }: { vcard: Vcard; organization: Organization; locale: Locale; url: string }) {
  const t = messages[locale]
  const name = fullName(vcard)
  const title = (locale === 'en' && vcard.titleEn) || vcard.title
  const whatsapp = whatsappNumber(vcard)
  const color = organization.color
  const actions = [vcard.phone, whatsapp, vcard.email].filter(Boolean).length
  const qr = qrPath(url)
  const plate = logoPlate(qr.size)

  return (
    <main className="mx-auto max-w-md bg-surface pb-[env(safe-area-inset-bottom)] sm:my-10 sm:overflow-hidden sm:rounded-2xl">
      {/* Başlık, basılı kartvizitin 85:55 oranındadır. Uzun içerikte aşağı doğru büyür. */}
      <header className="flex aspect-85/55 flex-col justify-between gap-5 p-5 sm:p-6" style={{ backgroundColor: color, color: inkOn(color) }}>
        <div className="flex items-start justify-between gap-4">
          {organization.logo ? (
            <span className="flex h-12 max-w-44 items-center rounded-md bg-white px-3 py-2">
              <img src={imageUrl(organization.logo)} alt={vcard.company ?? organization.name} className="max-h-full max-w-full object-contain" />
            </span>
          ) : (
            <span className="text-lg leading-snug font-semibold">{vcard.company}</span>
          )}
          {vcard.photo && <img src={imageUrl(vcard.photo)} alt="" width={104} height={104} className="size-26 shrink-0 rounded-full object-cover" />}
        </div>
        <div>
          <h1 className={`${name.length > 28 ? 'text-2xl' : 'text-3xl'} leading-tight font-bold tracking-tight wrap-anywhere`}>{name}</h1>
          {(title || vcard.department) && <p className="mt-1 text-lg leading-snug">{[title, vcard.department].filter(Boolean).join(', ')}</p>}
          {organization.logo && vcard.company && <p className="text-lg leading-snug">{vcard.company}</p>}
        </div>
      </header>

      <div className="px-5 pt-4 sm:px-6">
        {actions > 0 && (
          <nav aria-label={t.details} className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${actions}, minmax(0, 1fr))` }}>
            {vcard.phone && <a className={action} href={`tel:${dialNumber(vcard.phone)}`}><Phone aria-hidden="true" className="size-5.5" />{t.call}</a>}
            {whatsapp && <a className={action} href={`https://wa.me/${whatsapp}`}><WhatsAppIcon className="size-5.5" />WhatsApp</a>}
            {vcard.email && <a className={action} href={`mailto:${vcard.email}`}><Mail aria-hidden="true" className="size-5.5" />{t.email}</a>}
          </nav>
        )}
        <a href={`/q/${vcard.code}/kisi.vcf`} className="mt-2.5 flex min-h-13 items-center justify-center gap-2.5 rounded-xl bg-action px-4 text-lg font-semibold text-on-action transition-opacity hover:opacity-90 active:opacity-80">
          <UserPlus aria-hidden="true" className="size-5.5" />{t.save}
        </a>

        {vcard.temporaryNote && (
          <div className="mt-4 flex gap-3 rounded-xl bg-hover px-4 py-3">
            <Clock aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            <div className="min-w-0">
              <p className="font-medium whitespace-pre-line wrap-anywhere">{vcard.temporaryNote}</p>
              {vcard.temporaryNoteUntil && <p className="mt-0.5 text-sm text-muted">{t.until(formatDate(vcard.temporaryNoteUntil, locale))}</p>}
            </div>
          </div>
        )}

        <ul className="mt-3">
          {vcard.phone && <Row icon={<Phone />} label={t.phone} href={`tel:${dialNumber(vcard.phone)}`}>{displayPhone(vcard.phone)}</Row>}
          {vcard.morePhones.map((p) => <Row key={p.value} icon={<Phone />} label={p.label} href={`tel:${dialNumber(p.value)}`}>{displayPhone(p.value)}</Row>)}
          {vcard.email && <Row icon={<Mail />} label={t.email} href={`mailto:${vcard.email}`}><Email>{vcard.email}</Email></Row>}
          {vcard.moreEmails.map((e) => <Row key={e.value} icon={<Mail />} label={e.label} href={`mailto:${e.value}`}><Email>{e.value}</Email></Row>)}
          {vcard.website && <Row icon={<Globe />} label={t.website} href={websiteUrl(vcard.website)}>{websiteLabel(vcard.website)}</Row>}
          {[...vcard.moreWebsites, ...vcard.socials].map((w) => <Row key={w.value} icon={<Globe />} label={w.label} href={websiteUrl(w.value)}>{websiteLabel(w.value)}</Row>)}
          {vcard.addresses.map((a) => {
            const lines = addressLines(a)
            return (
              <Row key={lines.join()} icon={<MapPin />} label={a.label || t.address} href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lines.join(', '))}`}>
                {lines.map((line) => <span key={line} className="block">{line}</span>)}
              </Row>
            )
          })}
          {vcard.birthday && <Row icon={<Cake />} label={t.birthday}>{formatDate(vcard.birthday, locale, false)}</Row>}
          {vcard.customFields.map((f) => <Row key={f.label} icon={<FileText />} label={f.label}>{f.value}</Row>)}
          {vcard.note && <Row icon={<FileText />} label={t.note}><span className="whitespace-pre-line">{vcard.note}</span></Row>}
        </ul>
      </div>

      <figure className="mt-6 flex flex-col items-center bg-workspace px-5 py-8">
        <div className="w-64 rounded-xl bg-white p-5 text-center text-navy">
          <svg viewBox={`0 0 ${qr.size} ${qr.size}`} className="w-full" role="img" aria-label={`${t.qrTitle}: ${url}`} shapeRendering="crispEdges">
            <path d={qr.path} fill="#000" />
            {organization.logo && (
              <>
                <rect {...plate} fill="#fff" />
                <image href={imageUrl(organization.logo)} x={plate.x + 1} y={plate.y + 1} width={plate.width - 2} height={plate.height - 2} preserveAspectRatio="xMidYMid meet" />
              </>
            )}
          </svg>
          <figcaption className="mt-4 leading-snug wrap-anywhere">
            <span className="block text-lg font-semibold">{name}</span>
            {vcard.company && <span className="block">{vcard.company}</span>}
          </figcaption>
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-x-6">
          <a href={`/q/${vcard.code}/qr.svg`} download={`${vcard.code}.svg`} className={textLink}>{t.downloadQr}</a>
          <a href={`/q/${vcard.code}/basim`} className={textLink}>{t.print}</a>
        </div>
      </figure>

      <footer className="flex items-center justify-between bg-workspace px-5 pb-6 sm:px-6">
        <a href={`?lang=${locale === 'tr' ? 'en' : 'tr'}`} hrefLang={locale === 'tr' ? 'en' : 'tr'} lang={locale === 'tr' ? 'en' : 'tr'} className={`-mx-2 ${textLink}`}>{t.otherLanguage}</a>
        <a href="/" aria-label={t.madeWith} className="-mx-2 rounded-md p-2 text-ink"><Logo className="h-7" /></a>
      </footer>
    </main>
  )
}
