import { Hono } from 'hono'
import { HomePage } from '../home/page'
import type { Locale } from '../i18n'
import { homeMessages } from '../i18n/home'
import { renderDocument } from '../server/document'
import { appUrl } from '../server/env'
import { PrivacyPage } from './privacy'

/** Herkese açık site: anasayfa, gizlilik ve arama motoru dosyaları. */
export const site = new Hono()

const PATHS = { home: { tr: '/', en: '/en' }, privacy: { tr: '/gizlilik', en: '/en/privacy' } }

const alternates = (paths: Record<Locale, string>, locale: Locale) => (
  <>
    <link rel="canonical" href={appUrl() + paths[locale]} />
    <link rel="alternate" hrefLang="tr" href={appUrl() + paths.tr} />
    <link rel="alternate" hrefLang="en" href={appUrl() + paths.en} />
    <link rel="alternate" hrefLang="x-default" href={appUrl() + paths.en} />
  </>
)

function structuredData(locale: Locale) {
  const t = homeMessages[locale]
  const url = appUrl()
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${url}/#organization`, name: 'bpv.tr', url, logo: `${url}/apple-touch-icon.png` },
      { '@type': 'WebSite', '@id': `${url}/#website`, url, name: 'bpv.tr', inLanguage: ['tr', 'en'], publisher: { '@id': `${url}/#organization` } },
      {
        '@type': 'WebApplication', name: 'bpv.tr', url: url + PATHS.home[locale], description: t.metaDescription, inLanguage: locale, applicationCategory: 'BusinessApplication', operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' }, publisher: { '@id': `${url}/#organization` },
      },
      { '@type': 'FAQPage', inLanguage: locale, mainEntity: t.faq.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) },
    ],
  }
}

for (const locale of ['tr', 'en'] as const) {
  const t = homeMessages[locale]
  site.get(PATHS.home[locale], (c) => {
    c.header('Cache-Control', 'public, max-age=0, s-maxage=3600')
    return c.html(renderDocument({
      locale,
      title: t.metaTitle,
      script: 'src/home/main.tsx',
      head: (
        <>
          <meta name="description" content={t.metaDescription} />
          {alternates(PATHS.home, locale)}
          <meta property="og:type" content="website" />
          <meta property="og:title" content={t.metaTitle} />
          <meta property="og:description" content={t.metaDescription} />
          <meta property="og:url" content={appUrl() + PATHS.home[locale]} />
          <meta property="og:site_name" content="bpv.tr" />
          <meta property="og:locale" content={locale === 'tr' ? 'tr_TR' : 'en_GB'} />
          <meta property="og:image" content={`${appUrl()}/og.png`} />
          <meta name="twitter:card" content="summary_large_image" />
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(locale)).replaceAll('<', '\\u003c') }} />
        </>
      ),
      children: <div id="root"><HomePage locale={locale} /></div>,
    }))
  })

  site.get(PATHS.privacy[locale], (c) => {
    const { LEGAL_NAME: controller, LEGAL_EMAIL: contact } = process.env
    return c.html(renderDocument({
      locale,
      title: `${t.privacy} | bpv.tr`,
      // Taslak metin arama sonuçlarına girmez.
      head: <><meta name="robots" content="noindex" />{alternates(PATHS.privacy, locale)}</>,
      children: <PrivacyPage locale={locale} controller={controller} contact={contact} />,
    }))
  })
}

// Kart sayfaları taramaya açık kalır, çünkü link önizlemesi yapan uygulamalar da robots.txt'e bakar. Dizine girmemeleri X-Robots-Tag ile sağlanır.
site.get('/robots.txt', (c) => c.text(`User-agent: *\nDisallow: /api/\n\nSitemap: ${appUrl()}/sitemap.xml\n`))

site.get('/sitemap.xml', (c) => {
  const links = (['tr', 'en'] as const).map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${appUrl()}${PATHS.home[l]}"/>`).join('')
  const urls = (['tr', 'en'] as const).map((l) => `<url><loc>${appUrl()}${PATHS.home[l]}</loc>${links}</url>`).join('')
  return c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`, 200, { 'Content-Type': 'application/xml; charset=utf-8' })
})

site.get('/llms.txt', (c) => {
  const part = (locale: Locale) => {
    const t = homeMessages[locale]
    const section = (rows: string[][]) => rows.map(([a, b]) => `### ${a}\n${b}`).join('\n\n')
    return `## [${t.title}](${appUrl()}${PATHS.home[locale]})\n\n${t.metaDescription}\n\n${section([[t.shareTitle, t.shareText], [t.saveTitle, t.saveText], [t.printTitle, t.printText], ...t.team, ...t.faq])}`
  }
  return c.text(`# bpv.tr\n\n> ${homeMessages.en.metaDescription}\n\n${part('tr')}\n\n${part('en')}\n`)
})
