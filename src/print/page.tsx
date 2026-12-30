import { ArrowLeft, Download, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Logo } from '../brand'
import type { Organization, Vcard } from '../db/schema'
import type { Locale } from '../i18n'
import { printMessages } from '../i18n/print'
import { imageUrl } from '../lib/image'
import { Button } from '../panel/ui/button'
import { Input } from '../panel/ui/input'
import { addressLines, displayPhone, websiteLabel } from '../vcard/format'
import { fullName } from '../vcard/resolve'
import { loadLogo, loadPortrait, loadTypesetter } from './assets'
import { DESIGNS, drawFront, drawQrBack, type Design, type Picture, type Shape } from './designs'
import { Face } from './face'
import type { Typesetter } from './type'

const REARS = ['qr', 'other', 'blank'] as const

function download(data: BlobPart, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const dataUrl = async (src: string) => {
  const blob = await (await fetch(src)).blob()
  return new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.readAsDataURL(blob)
  })
}

function Choice<T extends string>({ legend, name, value, options, onChange }: { legend: string; name: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="flex min-h-11 cursor-pointer items-center rounded-lg border border-field bg-surface px-3.5 font-medium transition-colors hover:bg-hover has-checked:border-action has-checked:bg-action has-checked:text-on-action has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
            <input type="radio" name={name} className="sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />{o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const Check = ({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) => (
  <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3"><input type="checkbox" className="size-5 accent-action" checked={checked} onChange={(e) => onChange(e.target.checked)} />{children}</label>
)

export function PrintPage({ vcard, organization, locale, url }: { vcard: Vcard; organization: Pick<Organization, 'name' | 'logo' | 'color'>; locale: Locale; url: string }) {
  const t = printMessages[locale]
  const initial = {
    name: fullName(vcard), title: vcard.title ?? '', titleEn: vcard.titleEn ?? '', company: vcard.company ?? '',
    phone: vcard.phone ? displayPhone(vcard.phone) : '', phone2: vcard.morePhones[0] ? displayPhone(vcard.morePhones[0].value) : '',
    email: vcard.email ?? '', website: vcard.website ? websiteLabel(vcard.website) : '', address: vcard.addresses[0] ? addressLines(vcard.addresses[0]).join(', ') : '',
  }
  const [type, setType] = useState<Typesetter>()
  const [logo, setLogo] = useState<Picture | null>(null)
  const [portrait, setPortrait] = useState<Picture | null>(null)
  const [error, setError] = useState('')
  const [design, setDesign] = useState<Design>('letterhead')
  const [rear, setRear] = useState<(typeof REARS)[number]>('qr')
  const [language, setLanguage] = useState<Locale>(locale)
  const [frontQr, setFrontQr] = useState(false)
  const [bleed, setBleed] = useState(false)
  const [text, setText] = useState(initial)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([
      loadTypesetter(),
      organization.logo ? loadLogo(imageUrl(organization.logo)) : null,
      vcard.photo ? loadPortrait(imageUrl(vcard.photo)) : null,
    ]).then(([typesetter, mark, photo]) => {
      setLogo(mark)
      setPortrait(photo)
      setType(typesetter)
    }, () => setError(t.loadError))
  }, [])

  const drawing = useMemo(() => {
    if (!type) return null
    type.missing.clear()
    const content = (face: Locale) => ({
      name: text.name, title: (face === 'en' && text.titleEn) || text.title, company: text.company, address: text.address,
      lines: [text.phone, text.phone2, text.email, text.website].filter((line) => line.trim()),
      color: organization.color, url, logo, portrait, qr: frontQr && DESIGNS[design].qr,
    })
    const fronts = Object.fromEntries((Object.keys(DESIGNS) as Design[]).map((d) => [d, drawFront(d, content(language), type)])) as Record<Design, ReturnType<typeof drawFront>>
    const back = rear === 'qr' ? drawQrBack(design, content(language), type) : rear === 'other' ? drawFront(design, content(language === 'tr' ? 'en' : 'tr'), type) : { shapes: [] as Shape[], fits: true }
    return { fronts, back, fits: fronts[design].fits && back.fits, missing: [...type.missing].join(' ') }
  }, [type, logo, portrait, text, design, language, rear, frontQr])

  // Eksik veya taşan yazıyla baskıya giden kart bütün tirajı bozar, indirme bu yüzden kapanır.
  const problem = drawing && (!drawing.fits ? t.overflow : drawing.missing ? t.missing(drawing.missing) : '')
  const file = `${text.name.toLowerCase().replaceAll('ı', 'i').normalize('NFKD').replace(/[^a-z0-9 ]/g, '').trim().replace(/ +/g, '-') || 'kartvizit'}`
  const run = async (job: () => Promise<void>) => {
    setBusy(true)
    setError('')
    await job().catch((e) => {
      console.error(e)
      setError(t.failed)
    })
    setBusy(false)
  }
  const savePdf = () => run(async () => {
    const { createPdf } = await import('./pdf')
    const faces = [drawing!.fronts[design].shapes, ...(rear === 'blank' ? [] : [drawing!.back.shapes])]
    download((await createPdf(faces, text.name)) as Uint8Array<ArrayBuffer>, 'application/pdf', `${file}.pdf`)
  })
  const saveSvg = (shapes: Shape[], suffix: string) => run(async () => {
    const embedded = await Promise.all(shapes.map(async (s) => (s.kind === 'image' ? { ...s, image: { ...s.image, src: await dataUrl(s.image.src) } } : s)))
    download(renderToStaticMarkup(<Face shapes={embedded} bleed label={text.name} />), 'image/svg+xml', `${file}-${suffix}.svg`)
  })

  const field = (key: keyof typeof text, label: string, wide = false) => (
    <label className={wide ? 'sm:col-span-2' : ''}><span className="mb-1.5 block font-medium">{label}</span>
      <Input value={text[key]} maxLength={160} onChange={(e) => setText((prev) => ({ ...prev, [key]: e.target.value }))} className="h-11 bg-surface text-base shadow-none md:text-base" />
    </label>
  )
  const sheet = 'h-auto w-full bg-white'

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-8">
      <header className="flex items-center justify-between gap-4">
        <a href="/" className="rounded-md"><Logo className="h-8" /></a>
        <a href={`?lang=${locale === 'tr' ? 'en' : 'tr'}`} lang={locale === 'tr' ? 'en' : 'tr'} className="flex min-h-11 items-center rounded-md px-2 font-semibold underline decoration-field underline-offset-4 hover:decoration-ink">{t.otherLanguage}</a>
      </header>
      <a href={`/q/${vcard.code}`} className="mt-5 -ml-2 inline-flex min-h-11 items-center gap-2 rounded-md px-2 font-medium text-muted hover:text-ink"><ArrowLeft aria-hidden="true" className="size-5" />{t.back}</a>
      <h1 className="text-3xl font-bold tracking-tight">{t.title}</h1>
      <p className="mt-1 text-lg text-muted">{t.intro}</p>

      {!drawing ? (
        <p role="status" className="mt-10 text-lg">{error || t.loading}</p>
      ) : (
        <main className="mt-5 grid gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <section aria-label={t.design} className="min-w-0">
            <div className="grid grid-cols-2 gap-3 sm:gap-5">
              {([[t.front, drawing.fronts[design].shapes], [t.rear, drawing.back.shapes]] as const).map(([label, shapes]) => (
                <figure key={label}>
                  <div className="relative border border-line">
                    <Face shapes={shapes} bleed={bleed} label={`${label}: ${text.name}`} className={sheet} />
                    {bleed && <div aria-hidden="true" className="absolute inset-x-[3.297%] inset-y-[4.918%] outline-1 outline-dashed outline-orange" />}
                  </div>
                  <figcaption className="mt-1.5 text-sm text-muted">{label}</figcaption>
                </figure>
              ))}
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-6">
              <Check checked={bleed} onChange={setBleed}>{t.bleed}</Check>
              <p className="text-sm text-muted">{t.size}</p>
            </div>

            <fieldset className="mt-7">
              <legend className="text-xl font-semibold">{t.design}</legend>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
                {(Object.keys(DESIGNS) as Design[]).map((d) => {
                  const disabled = d === 'portrait' && !portrait
                  return (
                    <label key={d} className={`group ${disabled ? 'text-muted' : 'cursor-pointer'}`}>
                      <input type="radio" name="tasarim" className="peer sr-only" checked={design === d} disabled={disabled} onChange={() => setDesign(d)} />
                      <span className="block border border-line transition-shadow group-hover:border-field peer-checked:outline-3 peer-checked:outline-offset-3 peer-checked:outline-action peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-orange">
                        <Face shapes={drawing.fronts[d].shapes} label={t.designs[d]} className={`${sheet} ${disabled ? 'opacity-40' : ''}`} />
                      </span>
                      <span className="mt-2 block leading-tight font-medium">{t.designs[d]}</span>
                      {disabled && <span className="block text-sm">{t.needsPhoto}</span>}
                    </label>
                  )
                })}
              </div>
            </fieldset>
          </section>

          <aside className="space-y-7">
            <div className="space-y-5">
              {text.titleEn && <Choice legend={t.frontLanguage} name="dil" value={language} onChange={setLanguage} options={[{ value: 'tr', label: t.turkish }, { value: 'en', label: t.english }]} />}
              <Choice legend={t.rear} name="arka" value={rear} onChange={setRear} options={REARS.filter((r) => r !== 'other' || text.titleEn).map((r) => ({ value: r, label: t.rearOptions[r] }))} />
              {DESIGNS[design].qr ? <Check checked={frontQr} onChange={setFrontQr}>{t.frontQr}</Check> : <p className="text-sm text-muted">{t.noFrontQr}</p>}
            </div>

            <section>
              <h2 className="text-xl font-semibold">{t.text}</h2>
              <p className="mt-1 text-sm text-muted">{t.textHint}</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {field('name', t.name, true)}
                {field('title', t.jobTitle, true)}
                {vcard.titleEn && field('titleEn', t.jobTitleEn, true)}
                {field('company', t.company, true)}
                {field('phone', t.phone)}
                {field('phone2', t.phone2)}
                {field('email', t.email, true)}
                {field('website', t.website, true)}
                {field('address', t.address, true)}
              </div>
              <Button variant="ghost" className="mt-3 -ml-3 h-11 text-base" onClick={() => setText(initial)}>{t.reset}</Button>
            </section>

            <div>
              {problem && <p role="alert" className="mb-3 flex gap-3 rounded-xl bg-hover px-4 py-3 font-medium text-warning"><TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />{problem}</p>}
              <Button className="h-13 w-full text-lg" disabled={busy || !!problem} onClick={savePdf}><Download aria-hidden="true" className="size-5" />{busy ? t.preparing : t.pdf}</Button>
              <p className="mt-2 text-sm text-muted">{t.pdfHint}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" className="h-11 bg-surface text-base shadow-none" disabled={busy || !!problem} onClick={() => saveSvg(drawing.fronts[design].shapes, 'on')}>{t.svg}: {t.front}</Button>
                {rear !== 'blank' && <Button variant="outline" className="h-11 bg-surface text-base shadow-none" disabled={busy || !!problem} onClick={() => saveSvg(drawing.back.shapes, 'arka')}>{t.svg}: {t.rear}</Button>}
              </div>
              <p className="mt-2 text-sm text-muted">{t.svgHint}</p>
              <p role="alert" className={error ? 'mt-2 font-medium text-danger' : 'hidden'}>{error}</p>
            </div>
          </aside>
        </main>
      )}
    </div>
  )
}
