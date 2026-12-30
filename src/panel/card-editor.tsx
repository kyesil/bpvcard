import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Eye, ExternalLink, Link2, Plus, Printer, X } from 'lucide-react'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import type { Vcard } from '../db/schema'
import { CardPage } from '../pages/card'
import { blank } from '../vcard/blank'
import { isOnDomain } from '../vcard/domain'
import { fullName, resolveVcard } from '../vcard/resolve'
import { ApiError, call, errorText, locale, t, useOrganization } from './api'
import { copyLink, useCards } from './cards'
import { Confirm, ImageField, InheritField, TextArea, TextField } from './fields'
import { focusError, SaveBar, useUnsaved } from './form'
import { notify } from './notice'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'

const NAME_EXTRAS = ['prefix', 'middleName', 'suffix', 'nickname', 'phoneticFirstName', 'phoneticLastName'] as const
const CONTACT_LISTS = ['morePhones', 'moreEmails', 'moreWebsites', 'socials'] as const
const MORE_LISTS = ['dates', 'relations', 'customFields'] as const
type TextKey = (typeof NAME_EXTRAS)[number] | 'firstName' | 'lastName' | 'title' | 'titleEn' | 'department' | 'whatsapp' | 'birthday' | 'temporaryNoteUntil'
type ListKey = (typeof CONTACT_LISTS)[number] | (typeof MORE_LISTS)[number]

const INPUT_TYPE: Partial<Record<ListKey, string>> = { morePhones: 'tel', moreEmails: 'email', moreWebsites: 'url', socials: 'url', dates: 'date' }
const VALUE_LABEL: Partial<Record<ListKey, string>> = { morePhones: t.phone, moreEmails: t.email, moreWebsites: t.link, socials: t.link, dates: t.date }

function Section({ title, children, add }: { title: string; children: ReactNode; add?: ReactNode }) {
  return (
    <section className="border-b border-line p-5 last:border-0 md:p-7">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="mt-5 grid gap-x-5 gap-y-5 sm:grid-cols-2">{children}</div>
      {add}
    </section>
  )
}

function AddMenu({ options, onAdd }: { options: readonly (readonly [string, string])[]; onAdd: (key: string) => void }) {
  if (!options.length) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button type="button" variant="outline" className="mt-5 h-11 bg-surface text-base shadow-none"><Plus aria-hidden="true" className="size-5" />{t.addField}</Button></DropdownMenuTrigger>
      {/* Menü kapanınca odak düğmeye değil, yeni açılan alana gider. */}
      <DropdownMenuContent align="start" className="min-w-56" onCloseAutoFocus={(e) => e.preventDefault()}>
        {options.map(([key, label]) => <DropdownMenuItem key={key} className="min-h-11 text-base" onSelect={() => onAdd(key)}>{label}</DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const RemoveButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button type="button" variant="ghost" aria-label={`${t.remove}: ${label}`} className="size-11 shrink-0" onClick={onClick}><X aria-hidden="true" className="size-5" /></Button>
)

/** Doğrulama bekleyen kartın üstünde: kod girişi ve yeniden gönderme. */
function Verification({ card, email, base, onVerified }: { card: Vcard; email: string; base: string; onVerified: (card: Vcard) => void }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const act = async (path: 'verify' | 'resend') => {
    setError('')
    try {
      const result = await call<{ card: Vcard; mailed: boolean }>('POST', `${base}/${card.id}/${path}`, { code })
      onVerified(result.card)
      notify(!result.mailed ? t.mailFailed : path === 'verify' ? t.cardLive : t.resent)
    } catch (e) {
      if (path === 'verify' && e instanceof ApiError) setError(e.code)
      else notify(errorText(e))
    }
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); act('verify') }} className="mt-6 rounded-xl bg-hover p-5 md:p-7">
      <h2 className="text-xl font-semibold">{t.verifyTitle}</h2>
      <p className={`mt-1 wrap-anywhere ${card.verificationSentAt ? '' : 'font-medium text-danger'}`}>{card.verificationSentAt ? t.verifyText(email) : t.verifyNotSent(email)}</p>
      <div className="mt-4 flex flex-wrap items-start gap-3">
        <TextField label={t.code} inputMode="numeric" autoComplete="one-time-code" required maxLength={9} value={code} onChange={setCode} error={error} className="w-44" />
        <Button type="submit" className="h-11 text-base sm:mt-7.5">{t.verify}</Button>
        <Button type="button" variant="ghost" className="h-11 text-base sm:mt-7.5" onClick={() => act('resend')}>{t.resend}</Button>
      </div>
    </form>
  )
}

/** Kart yayında ama profil linki kişiye ulaşmadı. */
function Undelivered({ card, email, base, onSent }: { card: Vcard; email: string; base: string; onSent: (card: Vcard) => void }) {
  const send = async () => {
    try {
      const result = await call<{ card: Vcard; mailed: boolean }>('POST', `${base}/${card.id}/resend`)
      onSent(result.card)
      notify(result.mailed ? t.linkSent : t.errors.mail!)
    } catch (e) {
      notify(errorText(e))
    }
  }
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-hover p-5">
      <p className="font-medium wrap-anywhere">{t.linkNotSent(email)}</p>
      <Button type="button" variant="outline" className="h-11 bg-surface text-base shadow-none" onClick={send}>{t.sendLink}</Button>
    </div>
  )
}

function Editor({ card }: { card?: Vcard }) {
  const { role, cards: count, ...organization } = useOrganization()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const base = `/organizations/${organization.id}/cards`
  const [saved, setSaved] = useState(() => card ?? blank(organization.id))
  const [values, setValues] = useState(saved)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [added, setAdded] = useState<string[]>([])
  const [deleting, setDeleting] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(saved), [values, saved])
  const { dialog, allow } = useUnsaved(dirty)

  const set = (next: Partial<Vcard>) => setValues((prev) => ({ ...prev, ...next }))
  const text = (key: TextKey) => ({ value: values[key], error: errors[key], autoFocus: added.at(-1) === key, onChange: (v: string) => set({ [key]: v || null }) })
  const inherit = (key: 'company' | 'email' | 'phone' | 'website', orgValue: string | null) => ({
    value: values[key], error: errors[key], orgValue, onChange: (v: string) => set({ [key]: v || null }),
    fromOrg: values[`${key}FromOrg`], onFromOrg: (v: boolean) => set({ [`${key}FromOrg`]: v }),
  })
  const cache = (next: Vcard) => {
    setSaved(next)
    queryClient.setQueryData<Vcard[]>(['cards', organization.id], (list) => [next, ...(list ?? []).filter((c) => c.id !== next.id)])
    queryClient.invalidateQueries({ queryKey: ['me'] })
  }
  const store = (next: Vcard) => {
    cache(next)
    setValues(next)
  }
  /** Doğrulama ve yeniden gönderme yalnızca yayın durumunu değiştirir, formda yazılanlar kalır. */
  const mergeStatus = (next: Vcard) => {
    cache(next)
    const { publishedAt, pendingSince, verifiedEmail, verificationSentAt, verificationExpiresAt, verificationAttempts, linkSentTo, updatedAt } = next
    set({ publishedAt, pendingSince, verifiedEmail, verificationSentAt, verificationExpiresAt, verificationAttempts, linkSentTo, updatedAt })
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      const result = await call<{ card: Vcard; mailed: boolean }>(card ? 'PATCH' : 'POST', card ? `${base}/${card.id}` : base, values, card && saved.updatedAt)
      store(result.card)
      notify(result.mailed ? t.saved : t.mailFailed)
      if (!card) {
        allow()
        navigate(`/o/${organization.id}/kartlar/${result.card.id}`, { replace: true })
      }
    } catch (problem) {
      if (problem instanceof ApiError && problem.status === 422) {
        setErrors(problem.fields)
        notify(t.fixErrors)
        focusError()
      } else notify(errorText(problem))
    }
    setBusy(false)
  }
  const remove = async () => {
    try {
      await call('DELETE', `${base}/${card!.id}`)
      allow()
      queryClient.setQueryData<Vcard[]>(['cards', organization.id], (list) => list?.filter((c) => c.id !== card!.id))
      queryClient.invalidateQueries({ queryKey: ['me'] })
      navigate(`/o/${organization.id}/kartlar`)
    } catch (e) {
      notify(errorText(e))
      setDeleting(false)
    }
  }

  const addTo = (key: string) => {
    if (key === 'addresses') set({ addresses: [...values.addresses, { label: t.labels.addresses[0]! }] })
    else if (CONTACT_LISTS.includes(key as never) || MORE_LISTS.includes(key as never)) set({ [key]: [...values[key as ListKey], { label: t.labels[key as ListKey][0]!, value: '' }] })
    setAdded((prev) => [...prev.filter((k) => k !== key), key])
  }

  /** Etiketi ve değeri olan tekrarlı alanlar. */
  const list = (key: ListKey) =>
    values[key].map((entry, i) => {
      const change = (next: Partial<typeof entry>) => set({ [key]: values[key].map((e, j) => (j === i ? { ...e, ...next } : e)) })
      return (
        <div key={`${key}-${i}`} role="group" aria-label={`${t[key]} ${i + 1}`} className="flex items-start gap-2 sm:col-span-2">
          <div className="grid flex-1 gap-3 sm:grid-cols-[11rem_1fr] sm:gap-5">
            <TextField label={t.label} maxLength={60} list={`etiket-${key}`} value={entry.label} error={errors[`${key}.${i}.label`]} onChange={(label) => change({ label })} />
            <TextField label={VALUE_LABEL[key] ?? t.value} type={INPUT_TYPE[key]} autoFocus={added.at(-1) === key && i === values[key].length - 1} value={entry.value} error={errors[`${key}.${i}.value`]} onChange={(value) => change({ value })} />
          </div>
          <div className="mt-7.5"><RemoveButton label={`${t[key]} ${i + 1}`} onClick={() => set({ [key]: values[key].filter((_, j) => j !== i) })} /></div>
        </div>
      )
    })

  const resolved = resolveVcard(values, organization)
  const savedEmail = resolveVcard(saved, organization).email ?? ''
  const email = resolved.email?.trim().toLowerCase()
  const willVerify = !!email && /.@.+\../.test(email) && !isOnDomain(email, organization.website) && email !== values.verifiedEmail && !(saved.id && savedEmail === email)
  const shows = (key: (typeof NAME_EXTRAS)[number] | 'birthday') => values[key] !== null || added.includes(key)
  const preview = (
    <CardPage vcard={{ ...resolved, firstName: resolved.firstName || (resolved.lastName ? '' : t.previewName) }} organization={organization} locale={locale} url={`${location.origin}/q/${values.code}`} />
  )

  return (
    <div className="mx-auto grid max-w-6xl gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0">
        <Link to={`/o/${organization.id}/kartlar`} className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-md px-2 font-medium text-muted hover:text-ink"><ArrowLeft aria-hidden="true" className="size-5" />{t.backToCards}</Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h1 className="text-3xl font-bold tracking-tight wrap-anywhere">{card ? fullName(saved) : t.newCard}</h1>
          {saved.publishedAt && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="h-11 bg-surface text-base shadow-none" onClick={() => copyLink(saved.code)}><Link2 aria-hidden="true" />{t.copyLink}</Button>
              <Button asChild={!dirty} disabled={dirty} variant="outline" className="h-11 bg-surface text-base shadow-none">{dirty ? <><ExternalLink aria-hidden="true" />{t.openCard}</> : <a href={`/q/${saved.code}`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" />{t.openCard}</a>}</Button>
              <Button asChild={!dirty} disabled={dirty} variant="outline" className="h-11 bg-surface text-base shadow-none">{dirty ? <><Printer aria-hidden="true" />{t.printCard}</> : <a href={`/q/${saved.code}/basim`} target="_blank" rel="noreferrer"><Printer aria-hidden="true" />{t.printCard}</a>}</Button>
            </div>
          )}
        </div>

        {saved.publishedAt && dirty && <p className="mt-3 text-muted">{t.openSavesFirst}</p>}
        {card && !saved.publishedAt && <Verification card={saved} email={savedEmail} base={base} onVerified={mergeStatus} />}
        {card && saved.publishedAt && saved.linkSentTo !== savedEmail && <Undelivered card={saved} email={savedEmail} base={base} onSent={mergeStatus} />}

        <form onSubmit={save} noValidate>
          {[...CONTACT_LISTS, ...MORE_LISTS, 'addresses' as const].map((key) => <datalist key={key} id={`etiket-${key}`}>{t.labels[key].map((l) => <option key={l} value={l} />)}</datalist>)}
          <div className="mt-6 rounded-xl border border-line bg-surface">
            <Section title={t.person} add={<AddMenu options={NAME_EXTRAS.filter((k) => !shows(k)).map((k) => [k, t[k]] as const)} onAdd={addTo} />}>
              <div className="sm:col-span-2"><ImageField kind="photo" label={t.photo} organizationId={organization.id} value={values.photo} error={errors.photo} onChange={(photo) => set({ photo })} /></div>
              {shows('prefix') && <TextField label={t.prefix} {...text('prefix')} />}
              <TextField label={t.firstName} required {...text('firstName')} onChange={(firstName) => set({ firstName })} />
              {shows('middleName') && <TextField label={t.middleName} {...text('middleName')} />}
              <TextField label={t.lastName} {...text('lastName')} />
              {(['suffix', 'nickname', 'phoneticFirstName', 'phoneticLastName'] as const).filter(shows).map((k) => <TextField key={k} label={t[k]} {...text(k)} />)}
            </Section>

            <Section title={t.work}>
              <InheritField label={t.company} {...inherit('company', organization.name)} />
              <TextField label={t.jobTitle} {...text('title')} />
              <TextField label={t.jobTitleEn} hint={t.jobTitleEnHint} {...text('titleEn')} />
              <TextField label={t.department} {...text('department')} />
            </Section>

            <Section title={t.contactSection} add={<AddMenu options={([...CONTACT_LISTS, 'addresses'] as const).map((k) => [k, t[k]] as const)} onAdd={addTo} />}>
              <InheritField label={t.email} type="email" hint={willVerify ? t.emailWillVerify : t.emailHint} {...inherit('email', organization.email)} />
              <InheritField label={t.phone} type="tel" {...inherit('phone', organization.phone)} />
              <InheritField label={t.website} type="url" {...inherit('website', organization.website)} />
              <TextField label={t.whatsapp} type="tel" hint={t.whatsappHint} {...text('whatsapp')} />
              {CONTACT_LISTS.map(list)}
              {values.addresses.map((a, i) => {
                const change = (next: Partial<typeof a>) => set({ addresses: values.addresses.map((e, j) => (j === i ? { ...e, ...next } : e)) })
                return (
                  <div key={`adres-${i}`} role="group" aria-label={`${t.addresses} ${i + 1}`} className="grid gap-x-5 gap-y-3 rounded-lg bg-workspace p-4 sm:col-span-2 sm:grid-cols-6">
                    <div className="flex items-start gap-2 sm:col-span-6">
                      <TextField label={t.label} list="etiket-addresses" maxLength={60} value={a.label} onChange={(label) => change({ label })} className="w-44" />
                      <div className="mt-7.5 ml-auto"><RemoveButton label={`${t.addresses} ${i + 1}`} onClick={() => set({ addresses: values.addresses.filter((_, j) => j !== i) })} /></div>
                    </div>
                    <TextField label={t.street} autoFocus={added.at(-1) === 'addresses' && i === values.addresses.length - 1} value={a.street} error={errors[`addresses.${i}.street`]} onChange={(street) => change({ street })} className="sm:col-span-6" />
                    <TextField label={t.district} value={a.district} onChange={(district) => change({ district })} className="sm:col-span-3" />
                    <TextField label={t.city} value={a.city} onChange={(city) => change({ city })} className="sm:col-span-3" />
                    <TextField label={t.postalCode} value={a.postalCode} onChange={(postalCode) => change({ postalCode })} className="sm:col-span-3" />
                    <TextField label={t.country} value={a.country} onChange={(country) => change({ country })} className="sm:col-span-3" />
                  </div>
                )
              })}
              {!values.addresses.length && organization.address && <p className="text-sm text-muted sm:col-span-2">{t.addresses}. {t.fallback(organization.address)}</p>}
            </Section>

            <Section title={t.more} add={<AddMenu options={([...(shows('birthday') ? [] : ['birthday' as const]), ...MORE_LISTS] as const).map((k) => [k, t[k]] as const)} onAdd={addTo} />}>
              {shows('birthday') && <TextField label={t.birthday} type="date" {...text('birthday')} />}
              {MORE_LISTS.map(list)}
            </Section>

            <Section title={t.notes}>
              <div className="sm:col-span-2"><TextArea label={t.note} hint={t.noteHint} error={errors.note} value={values.note} onChange={(v) => set({ note: v || null })} /></div>
              <div className="sm:col-span-2"><TextArea label={t.temporaryNote} hint={t.temporaryNoteHint} error={errors.temporaryNote} value={values.temporaryNote} onChange={(v) => set({ temporaryNote: v || null })} /></div>
              {values.temporaryNote && <TextField label={t.temporaryNoteUntil} type="date" hint={t.temporaryNoteUntilHint} {...text('temporaryNoteUntil')} />}
            </Section>
          </div>

          {card && <Button type="button" variant="ghost" className="mt-6 h-11 px-0 text-base text-danger hover:bg-transparent hover:text-danger hover:underline" onClick={() => setDeleting(true)}>{t.deleteCard}</Button>}
          <SaveBar dirty={dirty} busy={busy} action={t.save}>
            <Button type="button" variant="outline" className="h-11 bg-surface text-base shadow-none xl:hidden" onClick={() => setPreviewing(true)}><Eye aria-hidden="true" />{t.preview}</Button>
          </SaveBar>
        </form>
      </div>

      <aside className="max-xl:hidden" aria-label={t.preview}>
        <div className="sticky top-9 max-h-[calc(100dvh-4.5rem)] overflow-y-auto rounded-2xl border border-line [scrollbar-width:thin]" tabIndex={0}>
          <div inert className="[&>main]:my-0 [&>main]:rounded-none">{preview}</div>
        </div>
      </aside>

      {previewing && (
        <Dialog open onOpenChange={setPreviewing}>
          <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto bg-surface p-0 sm:max-w-md" showCloseButton={false} aria-describedby={undefined}>
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-2">
              <DialogTitle className="text-lg">{t.preview}</DialogTitle>
              <DialogDescription className="sr-only">{t.preview}</DialogDescription>
              <Button variant="ghost" aria-label={t.cancel} className="size-11" onClick={() => setPreviewing(false)}><X className="size-5" /></Button>
            </div>
            <div inert className="[&>main]:my-0 [&>main]:rounded-none">{preview}</div>
          </DialogContent>
        </Dialog>
      )}
      {deleting && <Confirm title={t.deleteCard} text={t.deleteCardText(fullName(saved))} action={t.deleteCard} onConfirm={remove} onClose={() => setDeleting(false)} />}
      {dialog}
    </div>
  )
}

export function CardEditor() {
  const { id, org } = useParams()
  const { data, error, refetch } = useCards()
  if (id === 'yeni') return <Editor key="yeni" />
  if (error && !data) return <div role="alert"><p className="text-lg">{t.loadError}</p><Button className="mt-4 h-11 text-base" onClick={() => refetch()}>{t.retry}</Button></div>
  if (!data) return <p role="status" className="text-muted">{t.loading}</p>
  const card = data.find((c) => String(c.id) === id)
  return card ? <Editor key={card.id} card={card} /> : <Navigate to={`/o/${org}/kartlar`} replace />
}
