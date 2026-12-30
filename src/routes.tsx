import { eq } from 'drizzle-orm'
import { Hono, type Context } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import { secureHeaders } from 'hono/secure-headers'
import { api } from './api'
import { db } from './db'
import { organization, vcard, type Vcard } from './db/schema'
import { messages, pickLocale } from './i18n'
import { printMessages } from './i18n/print'
import { CardPage } from './pages/card'
import { MessagePage } from './pages/message'
import { site } from './pages/site'
import { imageUrl } from './lib/image'
import { isDev } from './server/assets'
import { renderDocument } from './server/document'
import { appUrl } from './server/env'
import { readImage } from './server/storage'
import { isCode } from './vcard/code'
import { verifyCard } from './vcard/publish'
import { qrSvg } from './vcard/qr'
import { fullName, resolveVcard } from './vcard/resolve'
import { toVcf } from './vcard/vcf'

/** ?lang seçimi çerezde hatırlanır. */
function localeOf(c: Context) {
  const chosen = c.req.query('lang')
  if (chosen === 'tr' || chosen === 'en') setCookie(c, 'lang', chosen, { path: '/', maxAge: 31_536_000, sameSite: 'Lax', secure: appUrl().startsWith('https') })
  return pickLocale(chosen ?? getCookie(c, 'lang'), c.req.header('accept-language'))
}

export const routes = new Hono()

routes.use(
  secureHeaders({
    referrerPolicy: 'strict-origin-when-cross-origin',
    // Geliştirmede Vite satır içi betik kullanır.
    contentSecurityPolicy: isDev
      ? undefined
      : { defaultSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'blob:', 'data:'], objectSrc: ["'none'"], baseUri: ["'self'"], frameAncestors: ["'none'"] },
  }),
)

routes.route('/api', api)

async function findCard(code: string) {
  if (!isCode(code)) return null
  const [row] = await db.select().from(vcard).innerJoin(organization, eq(vcard.organizationId, organization.id)).where(eq(vcard.code, code))
  return row ? { vcard: resolveVcard(row.vcard, row.organization), stored: row.vcard, organization: row.organization } : null
}

/** Yönetim ve doğrulama alanları herkese açık sayfaya yazılmaz. */
function publicFields({ createdById, organizationId, verificationCodeHash, verificationExpiresAt, verificationSentAt, verificationAttempts, verifiedEmail, pendingSince, linkSentTo, ...card }: Vcard) {
  return card
}

routes.get('/q/:code/kisi.vcf', async (c) => {
  const found = await findCard(c.req.param('code'))
  if (!found?.vcard.publishedAt) return c.notFound()
  const image = await readImage(found.vcard.photo)
  const photo = image
    ? { type: image.type === 'image/png' ? ('PNG' as const) : ('JPEG' as const), base64: image.data.toString('base64') }
    : null
  const ascii = fullName(found.vcard).normalize('NFKD').replace(/ı/g, 'i').replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/ +/g, '-')
  return c.body(toVcf(found.vcard, photo), 200, {
    'Content-Type': 'text/vcard; charset=utf-8',
    'Content-Disposition': `inline; filename="${ascii || 'kisi'}.vcf"`,
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex',
  })
})

/** Baskı ve ekran için QR kodu, ortasında şirket logosuyla. */
routes.get('/q/:code/qr.svg', async (c) => {
  const found = await findCard(c.req.param('code'))
  if (!found?.vcard.publishedAt) return c.notFound()
  const logo = await readImage(found.organization.logo)
  const svg = qrSvg(`${appUrl()}/q/${found.vcard.code}`, logo && `data:${logo.type};base64,${logo.data.toString('base64')}`)
  return c.body(svg, 200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' })
})

/** Basılı kartvizit ekranı. Dosyalar tarayıcıda üretilir, düzenlenen metin sunucuya gelmez. */
routes.get('/q/:code/basim', async (c) => {
  const locale = localeOf(c)
  const found = await findCard(c.req.param('code'))
  if (!found?.vcard.publishedAt) return c.redirect(`/q/${encodeURIComponent(c.req.param('code'))}`)
  c.header('Cache-Control', 'private, no-store')
  c.header('X-Robots-Tag', 'noindex')
  const { name, logo, color } = found.organization
  const data = { vcard: publicFields(found.vcard), organization: { name, logo, color }, locale, url: `${appUrl()}/q/${found.vcard.code}` }
  return c.html(renderDocument({
    locale,
    title: `${printMessages[locale].title} - ${fullName(found.vcard)}`,
    script: 'src/print/main.tsx',
    children: (
      <>
        <div id="root" />
        <script id="veri" type="application/json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll('<', '\\u003c') }} />
      </>
    ),
  }))
})

routes.get('/q/:code', async (c) => {
  const locale = localeOf(c)
  const t = messages[locale]
  const found = await findCard(c.req.param('code'))
  c.header('Cache-Control', 'private, no-store')
  c.header('Vary', 'Accept-Language')
  c.header('X-Robots-Tag', 'noindex')

  if (!found?.vcard.publishedAt) {
    const [title, text] = found ? [t.pendingTitle, t.pendingText] : [t.notFoundTitle, t.notFoundText]
    return c.html(renderDocument({ locale, title, children: <MessagePage title={title} text={text} /> }), 404)
  }

  const { vcard: card, organization: org } = found
  const url = `${appUrl()}/q/${card.code}`
  const name = fullName(card)
  const title = [name, card.company].filter(Boolean).join(' - ')
  const description = [(locale === 'en' && card.titleEn) || card.title, card.company].filter(Boolean).join(' - ')
  const image = card.photo ?? org.logo
  return c.html(
    renderDocument({
      locale,
      title,
      themeColor: org.color,
      head: (
        <>
          <meta name="description" content={description} />
          <meta property="og:type" content="profile" />
          <meta property="og:title" content={title} />
          <meta property="og:description" content={description} />
          <meta property="og:url" content={url} />
          <meta property="og:site_name" content="bpv.tr" />
          <meta property="og:image" content={appUrl() + (image ? imageUrl(image) : '/og.png')} />
          <meta name="twitter:card" content="summary" />
        </>
      ),
      children: <CardPage vcard={card} organization={org} locale={locale} url={url} />,
    }),
  )
})

// Doğrulama mailindeki link. Posta tarayıcıları linkleri kendiliğinden açtığı için onay düğmeyle (POST) verilir.
routes.get('/q/:code/dogrula', async (c) => {
  const locale = localeOf(c)
  const t = messages[locale]
  const found = await findCard(c.req.param('code'))
  c.header('Cache-Control', 'private, no-store')
  c.header('X-Robots-Tag', 'noindex')
  c.header('Referrer-Policy', 'no-referrer')
  if (found?.vcard.publishedAt) return c.redirect(`/q/${found.vcard.code}`)
  if (!found?.stored.verificationCodeHash) return c.html(renderDocument({ locale, title: t.verifyFailedTitle, children: <MessagePage title={t.verifyFailedTitle} text={t.verifyFailedText} /> }), 404)
  return c.html(renderDocument({
    locale,
    title: t.verifyTitle,
    children: (
      <MessagePage title={t.verifyTitle} text={t.verifyText(fullName(found.vcard), found.organization.name)}>
        <form method="post" className="mt-8">
          <input type="hidden" name="kod" value={c.req.query('kod') ?? ''} />
          <button className="min-h-13 rounded-xl bg-action px-6 text-lg font-semibold text-on-action hover:opacity-90">{t.verifyAction}</button>
        </form>
      </MessagePage>
    ),
  }))
})

routes.post('/q/:code/dogrula', async (c) => {
  const locale = localeOf(c)
  const t = messages[locale]
  const found = await findCard(c.req.param('code'))
  const code = (await c.req.parseBody()).kod
  const result = found && (await verifyCard(found.stored, found.organization, locale, typeof code === 'string' ? code : ''))
  if (result && 'card' in result) return c.redirect(`/q/${result.card.code}`, 303)
  return c.html(renderDocument({ locale, title: t.verifyFailedTitle, children: <MessagePage title={t.verifyFailedTitle} text={t.verifyFailedText} /> }), 422)
})

routes.get('/gorsel/:key', async (c) => {
  const image = await readImage(c.req.param('key'))
  if (!image) return c.notFound()
  return c.body(new Uint8Array(image.data), 200, { 'Content-Type': image.type, 'Cache-Control': 'public, max-age=31536000, immutable' })
})

const panel = (c: Context) => {
  c.header('X-Robots-Tag', 'noindex')
  return c.html(renderDocument({ locale: localeOf(c), title: 'bpv panel', script: 'src/panel/main.tsx', children: <div id="root" /> }))
}
routes.get('/panel', panel)
routes.get('/panel/*', panel)

routes.route('/', site)

routes.notFound((c) => {
  if (c.req.path.startsWith('/api/')) return c.json({ error: 'notFound' }, 404)
  const locale = localeOf(c)
  const t = messages[locale]
  return c.html(renderDocument({
    locale,
    title: t.pageMissingTitle,
    head: <meta name="robots" content="noindex" />,
    children: (
      <MessagePage title={t.pageMissingTitle} text={t.pageMissingText}>
        <a href={locale === 'tr' ? '/' : '/en'} className="mt-8 inline-flex min-h-13 items-center self-start rounded-xl bg-action px-6 text-lg font-semibold text-on-action hover:opacity-90">{t.toHome}</a>
      </MessagePage>
    ),
  }), 404)
})
