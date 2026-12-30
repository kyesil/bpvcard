import { useEffect, useRef, useState } from 'react'
import { Logo } from '../brand'
import type { Organization } from '../db/schema'
import type { Locale } from '../i18n'
import { homeMessages } from '../i18n/home'
import { inkOn } from '../lib/color'
import { CardPage } from '../pages/card'
import type { Design } from '../print/designs'
import { Face } from '../print/face'
import { blank } from '../vcard/blank'
import { Film } from './film'

const COLORS = ['#006B65', '#7A1F2B', '#1F4B99', '#F2C230', '#22262A']
const PHONE = '+90 570 246 83 71'
const LINK = 'bpv.tr/q/q7Mx2Kp9'
const DESIGN_KEYS: Design[] = ['letterhead', 'split', 'centre', 'baseline', 'portrait', 'reverse']

const primary = 'inline-flex min-h-13 items-center rounded-xl bg-action px-6 text-lg font-semibold text-on-action transition-opacity hover:opacity-90'
const textLink = 'flex min-h-11 items-center rounded-md px-2 font-semibold underline decoration-field underline-offset-4 hover:decoration-ink'
const h2 = 'text-3xl leading-tight font-bold tracking-tight md:text-4xl'

type Person = { name: string; title: string; company: string; color: string }

/** Basılı tasarımlar. Yazı tipleri ve çizim kodu, bölüm ekrana yaklaşınca yüklenir. */
function PrintDesigns({ person, locale }: { person: Person; locale: Locale }) {
  const t = homeMessages[locale]
  const box = useRef<HTMLDivElement>(null)
  const [draw, setDraw] = useState<(p: Person) => Record<string, ReturnType<typeof import('../print/designs').drawFront>>>()

  useEffect(() => {
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry?.isIntersecting) return
      observer.disconnect()
      const [{ loadTypesetter }, { drawFront, drawQrBack }] = await Promise.all([import('../print/assets'), import('../print/designs')])
      const type = await loadTypesetter()
      setDraw(() => (p: Person) => {
        const content = { ...p, lines: [PHONE, t.sample.email, t.sample.website], address: t.sample.address, url: 'https://bpv.tr', logo: null, portrait: null, qr: false }
        return { ...Object.fromEntries(DESIGN_KEYS.map((d) => [d, drawFront(d, { ...content, qr: d === 'split' }, type)])), portrait: drawQrBack('split', content, type) }
      })
    }, { rootMargin: '600px' })
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const drawn = draw?.(person)
  return (
    <div ref={box} aria-label={t.printTitle} role="group" className="mt-10 grid grid-cols-2 gap-3 md:mt-14 md:grid-cols-3 md:gap-6">
      {/* Fotoğraf isteyen Portre yerine arka yüz gösterilir. */}
      {DESIGN_KEYS.map((d) => (
        <div key={d} className="aspect-85/55 bg-white">{drawn && <Face shapes={drawn[d]!.shapes} label={`${t.printTitle}: ${person.name}`} className="h-auto w-full" />}</div>
      ))}
    </div>
  )
}

export function HomePage({ locale }: { locale: Locale }) {
  const t = homeMessages[locale]
  const [typed, setTyped] = useState({ name: '', title: '', company: '' })
  const [color, setColor] = useState(COLORS[0]!)
  const person: Person = { name: typed.name.trim() || t.sample.name, title: typed.title.trim() || t.sample.title, company: typed.company.trim() || t.sample.company, color }
  const ink = inkOn(color)
  const initials = person.name.split(/\s+/).map((w) => w[0]).filter((_, i, all) => i === 0 || i === all.length - 1).join('').toLocaleUpperCase(locale)
  const lang = `?lang=${locale}`
  const other = locale === 'tr' ? { href: '/en', lang: 'en' } : { href: '/', lang: 'tr' }

  const organization: Organization = { id: '', name: person.company, logo: null, website: t.sample.website, email: null, phone: null, address: null, color, personal: false, plan: 'free', cardLimit: null, createdAt: new Date(0) }
  const vcard = { ...blank(''), firstName: person.name, title: person.title, company: person.company, email: t.sample.email, phone: PHONE, website: t.sample.website, temporaryNote: t.sample.note }

  const field = (key: keyof typeof typed, label: string, className: string) => (
    <input
      aria-label={label} placeholder={t.sample[key]} value={typed[key]} maxLength={48} autoComplete="off" spellCheck={false}
      onChange={(e) => setTyped((prev) => ({ ...prev, [key]: e.target.value }))}
      className={`block w-full min-w-0 border-b border-dashed border-current/55 bg-transparent placeholder:text-current placeholder:opacity-100 hover:border-current focus-visible:border-solid focus-visible:border-current focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current ${className}`}
      style={{ caretColor: ink }}
    />
  )

  return (
    <>
      <header className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 px-5 pt-5 md:px-8 md:pt-7">
        <a href={locale === 'tr' ? '/' : '/en'} className="mr-auto rounded-md"><Logo className="h-9 md:h-10" /></a>
        <a href={other.href} hrefLang={other.lang} lang={other.lang} className={textLink}>{t.otherLanguage}</a>
        <a href={`/panel${lang}`} className={textLink}>{t.signIn}</a>
        <a href={`/panel/kayit${lang}`} className="flex min-h-11 items-center rounded-lg bg-action px-4 font-semibold text-on-action transition-opacity hover:opacity-90 max-sm:hidden">{t.signUp}</a>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 pt-10 md:px-8 md:pt-14">
          <div className="grid grid-cols-[minmax(0,1fr)] items-end gap-x-14 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="pb-12 md:pb-16">
              <h1 className="text-4xl leading-[1.08] font-bold tracking-tight md:text-6xl">{t.title}</h1>
              <p className="mt-4 max-w-2xl text-lg text-muted md:text-xl">{t.lead}</p>
              <p id="dene" className="mt-8 mb-3 text-lg font-semibold">{t.tryIt}</p>
              <div role="group" aria-labelledby="dene" className="flex flex-col justify-between gap-8 p-6 transition-colors duration-300 md:aspect-85/55 md:p-10" style={{ backgroundColor: color, color: ink }}>
                {field('company', t.company, 'h-11 text-lg font-semibold md:max-w-[60%] md:text-2xl')}
                <div>
                  {field('name', t.name, 'h-13 text-3xl font-bold tracking-tight md:h-18 md:text-5xl')}
                  {field('title', t.jobTitle, 'mt-1 h-11 text-lg md:mt-2 md:max-w-[75%] md:text-2xl')}
                </div>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-5">
                <fieldset className="flex items-center gap-1">
                  <legend className="sr-only">{t.color}</legend>
                  {COLORS.map((c) => (
                    <label key={c} className="grid size-11 cursor-pointer place-items-center rounded-full has-focus-visible:outline-3 has-focus-visible:outline-ink">
                      <input type="radio" name="renk" value={c} checked={color === c} onChange={() => setColor(c)} aria-label={`${t.color} ${c}`} className="peer sr-only" />
                      <span className="size-8 rounded-full outline-offset-3 outline-ink peer-checked:outline-2 dark:ring-1 dark:ring-field" style={{ backgroundColor: c }} />
                    </label>
                  ))}
                  <label className="ml-2 flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 font-medium has-focus-visible:outline-3 has-focus-visible:outline-ink">
                    <input type="color" value={color.toLowerCase()} onChange={(e) => setColor(e.target.value.toUpperCase())} className="h-8 w-10 cursor-pointer rounded-md border border-field bg-surface p-0.5" />{t.otherColor}
                  </label>
                </fieldset>
                <a href={`/panel/kayit${lang}`} className={`${primary} md:ml-auto`}>{t.signUp}</a>
              </div>
              <p className="mt-3 text-sm text-muted">{t.tryNote}</p>
            </div>

            {/* Yazılanların dijital kartta görünüşü. Etkileşimsiz bir örnektir. */}
            <div role="img" aria-label={t.previewLabel} className="mx-auto h-136 w-full max-w-88 overflow-hidden rounded-t-[2rem] border-8 border-b-0 border-ink bg-surface dark:border-line lg:h-190">
              <div inert aria-hidden="true" className="[&>main]:my-0 [&>main]:rounded-none"><CardPage vcard={vcard} organization={organization} locale={locale} url="https://bpv.tr" /></div>
            </div>
          </div>
        </section>

        <section className="border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-5 pt-16 md:px-8 md:pt-24">
            <h2 className={h2}>{t.filmTitle}</h2>
            <p className="mt-4 max-w-3xl text-lg text-muted">{t.filmText}</p>
            <Film src="/tanitim.mp4" poster="/tanitim.jpg" width={1920} height={1080} label={t.filmLabel} play={t.filmPlay} duration="2:46" className="mt-8 md:mt-10" />
          </div>
          <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-16 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-2">
            <div>
              <h2 className={h2}>{t.shareTitle}</h2>
              <p className="mt-4 max-w-xl text-lg text-muted">{t.shareText}</p>
              <figure aria-label={t.shareLabel} className="mt-8 max-w-md rounded-2xl rounded-tr-sm bg-bubble p-2">
                <div className="flex overflow-hidden rounded-xl bg-bubble-inner">
                  <span aria-hidden="true" className="grid w-24 shrink-0 place-items-center text-3xl font-bold transition-colors duration-300" style={{ backgroundColor: color, color: ink }}>{initials}</span>
                  <div className="min-w-0 px-4 py-3 leading-snug">
                    <p className="font-semibold wrap-anywhere">{person.name} - {person.company}</p>
                    <p className="text-sm wrap-anywhere">{person.title} - {person.company}</p>
                    <p className="mt-1 text-sm">bpv.tr</p>
                  </div>
                </div>
                <figcaption className="px-2 pt-2 pb-1">{t.message}<br /><span className="font-medium text-link underline">{LINK}</span></figcaption>
              </figure>
            </div>

            <div>
              <h2 className={h2}>{t.saveTitle}</h2>
              <p className="mt-4 max-w-xl text-lg text-muted">{t.saveText}</p>
              <figure aria-label={t.contactLabel} className="mt-8 max-w-md rounded-2xl bg-workspace p-6">
                <div className="flex items-center gap-4">
                  <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-full bg-action text-2xl font-semibold text-on-action">{initials}</span>
                  <div className="min-w-0 leading-snug">
                    <p className="text-xl font-semibold wrap-anywhere">{person.name}</p>
                    <p className="text-muted wrap-anywhere">{person.title}, {person.company}</p>
                  </div>
                </div>
                <dl className="mt-5 divide-y divide-line border-t border-line">
                  {[[t.mobile, PHONE], [t.work, t.sample.email], [t.noteLabel, t.sample.note]].map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[4rem_1fr] gap-3 py-2.5"><dt className="text-muted">{label}</dt><dd className="font-medium wrap-anywhere">{value}</dd></div>
                  ))}
                </dl>
              </figure>
            </div>
          </div>
        </section>

        <section className="bg-navy text-white">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
            <h2 className={h2}>{t.printTitle}</h2>
            <p className="mt-4 max-w-3xl text-lg text-white/85">{t.printText}</p>
            <PrintDesigns person={person} locale={locale} />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
          <h2 className={h2}>{t.teamTitle}</h2>
          <dl className="mt-10 border-t border-ink">
            {t.team.map(([term, text]) => (
              <div key={term} className="grid gap-x-12 gap-y-1 border-b border-line py-6 md:grid-cols-[2fr_3fr]"><dt className="text-xl leading-snug font-semibold">{term}</dt><dd className="max-w-2xl text-lg text-muted">{text}</dd></div>
            ))}
          </dl>
        </section>

        <section className="border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
            <h2 className={h2}>{t.faqTitle}</h2>
            <div className="mt-10 grid gap-x-16 gap-y-9 md:grid-cols-2">
              {t.faq.map(([question, answer]) => <div key={question}><h3 className="text-xl leading-snug font-semibold">{question}</h3><p className="mt-2 text-lg text-muted">{answer}</p></div>)}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-12 px-5 py-16 md:grid-cols-[minmax(0,1fr)_20rem] md:px-8 md:py-24">
          <div>
            <h2 className={h2}>{t.ctaTitle}</h2>
            <p className="mt-3 max-w-2xl text-lg text-muted">{t.ctaText}</p>
            <a href={`/panel/kayit${lang}`} className={`mt-7 ${primary}`}>{t.signUp}</a>
          </div>
          <Film src="/tanitim-dikey.mp4" poster="/tanitim-dikey.jpg" width={720} height={1280} label={t.shortLabel} play={t.shortPlay} duration="0:58" className="mx-auto w-full max-w-96" />
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-6 md:px-8">
          <Logo className="h-7" /><p className="mr-auto text-muted">{t.footer}</p>
          <a href={locale === 'tr' ? '/gizlilik' : '/en/privacy'} className={textLink}>{t.privacy}</a>
          <a href={other.href} hrefLang={other.lang} lang={other.lang} className={textLink}>{t.otherLanguage}</a>
        </div>
      </footer>
    </>
  )
}
