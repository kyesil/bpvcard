import type { ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import type { Locale } from '../i18n'
import { assetUrl, isDev } from './assets'

const REFRESH = `import R from '/@react-refresh';R.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>(t)=>t;window.__vite_plugin_react_preamble_installed__=true`

/** Bütün sayfaların HTML iskeleti. */
export function renderDocument({ locale, title, head, themeColor = '#102F38', script, children }: {
  locale: Locale
  title: string
  head?: ReactNode
  themeColor?: string
  script?: string
  children: ReactNode
}) {
  return `<!doctype html>${renderToString(
    <html lang={locale}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>{title}</title>
        <meta name="color-scheme" content="light dark" />
        <meta name="theme-color" content={themeColor} />
        <meta name="format-detection" content="telephone=no" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="stylesheet" href={assetUrl('src/styles.css')} />
        {head}
        {script && isDev && <script type="module" dangerouslySetInnerHTML={{ __html: REFRESH }} />}
        {script && <script type="module" src={assetUrl(script)} />}
      </head>
      <body>{children}</body>
    </html>,
  )}`
}
