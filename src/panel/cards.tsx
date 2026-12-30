import { useQuery } from '@tanstack/react-query'
import { CircleCheck, Clock, EllipsisVertical, ExternalLink, Link2, Pencil, Plus, Printer, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import type { Vcard } from '../db/schema'
import { formatDate } from '../i18n'
import { Email } from '../pages/email'
import { displayPhone } from '../vcard/format'
import { imageUrl } from '../lib/image'
import { fullName, resolveVcard } from '../vcard/resolve'
import { call, locale, t, useOrganization } from './api'
import { notify } from './notice'
import { Button } from './ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'
import { Input } from './ui/input'
import { Skeleton } from './ui/skeleton'

export const useCards = () => {
  const { id } = useOrganization()
  return useQuery({ queryKey: ['cards', id], queryFn: () => call<Vcard[]>('GET', `/organizations/${id}/cards`) })
}

export const copyLink = (code: string) => navigator.clipboard.writeText(`${location.origin}/q/${code}`).then(() => notify(t.copied), () => notify(t.copyFailed))

const FILTERS = {
  all: () => true,
  published: (v: Vcard) => !!v.publishedAt,
  pending: (v: Vcard) => !v.publishedAt,
  temporary: (v: Vcard) => !!v.temporaryNote,
}
type Filter = keyof typeof FILTERS

/** Doğrulanmayan kart, beklemeye başladıktan 30 gün sonra silinir. */
const daysLeft = (v: Vcard) => Math.max(0, 30 - Math.floor((Date.now() - new Date(v.pendingSince ?? v.createdAt).getTime()) / 86_400_000))

const normalize = (s: string) => s.toLocaleLowerCase(locale).normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i')

function Status({ vcard }: { vcard: Vcard }) {
  const left = daysLeft(vcard)
  return vcard.publishedAt ? (
    <>
      <p className="flex items-center gap-1.5 font-medium text-success"><CircleCheck aria-hidden="true" className="size-4" />{t.published}</p>
      {vcard.temporaryNoteUntil && <p className="text-sm text-muted">{t.noteUntil(formatDate(vcard.temporaryNoteUntil, locale, false))}</p>}
    </>
  ) : (
    <>
      <p className="flex items-center gap-1.5 font-medium text-warning"><Clock aria-hidden="true" className="size-4" />{t.pending}</p>
      <p className={`text-sm ${left <= 7 ? 'mt-0.5 font-semibold text-danger' : 'text-muted'}`}>{t.daysLeft(left)}</p>
    </>
  )
}

function Actions({ vcard }: { vcard: Vcard }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="size-11" aria-label={`${t.actions}: ${fullName(vcard)}`}><EllipsisVertical className="size-5" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuItem asChild className="min-h-11 text-base"><Link to={String(vcard.id)}><Pencil />{t.edit}</Link></DropdownMenuItem>
        {vcard.publishedAt && (
          <>
            <DropdownMenuItem asChild className="min-h-11 text-base"><a href={`/q/${vcard.code}`} target="_blank" rel="noreferrer"><ExternalLink />{t.openCard}</a></DropdownMenuItem>
            <DropdownMenuItem className="min-h-11 text-base" onSelect={() => copyLink(vcard.code)}><Link2 />{t.copyLink}</DropdownMenuItem>
            <DropdownMenuItem asChild className="min-h-11 text-base"><a href={`/q/${vcard.code}/basim`} target="_blank" rel="noreferrer"><Printer />{t.printCard}</a></DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function Cards() {
  const organization = useOrganization()
  const { data, error, isPending, refetch } = useCards()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const filter: Filter = Object.hasOwn(FILTERS, params.get('durum') ?? '') ? (params.get('durum') as Filter) : 'all'

  const update = (next: { q?: string; durum?: Filter }) =>
    setParams((prev) => {
      const p = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(next)) value && value !== 'all' ? p.set(key, value) : p.delete(key)
      return p
    }, { replace: true })

  // Listede, kartta görünen değerler (organizasyondan gelenler dahil) yazılır ve aranır.
  const cards = (data ?? []).map((v) => resolveVcard(v, organization))
  const words = normalize(query).split(/\s+/)
  const shown = cards.filter((v) => {
    const text = normalize([fullName(v), v.title, v.department, v.email].filter(Boolean).join(' '))
    return FILTERS[filter](v) && words.every((w) => text.includes(w))
  })

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{t.cards}</h1>
        <Button asChild className="h-11 text-base"><Link to="yeni"><Plus aria-hidden="true" className="size-5" />{t.newCard}</Link></Button>
      </div>

      {/* Kart yokken arama ve filtre gösterilmez. */}
      <div hidden={!!data && !cards.length} className="mt-6 flex flex-col gap-4 [&[hidden]]:hidden xl:flex-row xl:items-center">
        <label className="relative md:max-w-md xl:w-80">
          <span className="sr-only">{t.search}</span>
          <Search aria-hidden="true" className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" />
          <Input type="search" value={query} onChange={(e) => update({ q: e.target.value })} placeholder={t.search} className="h-11 bg-surface pl-10 text-base shadow-none md:text-base" />
        </label>
        <div role="group" aria-label={t.filter} className="grid grid-cols-2 gap-2 sm:flex sm:gap-1">
          {(Object.keys(FILTERS) as Filter[]).map((key) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => update({ durum: key })}
              className="min-h-11 rounded-lg px-3 font-medium text-muted transition-colors max-sm:border max-sm:border-line max-sm:bg-surface max-sm:text-left max-sm:leading-tight max-sm:py-2 hover:bg-hover hover:text-ink aria-pressed:bg-action aria-pressed:text-on-action">
              {t[key]} {data && <span className="tabular-nums">{cards.filter(FILTERS[key]).length}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-line bg-surface">
        {isPending ? (
          <div className="divide-y divide-line" aria-busy="true">
            {[0, 1, 2, 3].map((i) => <div key={i} className="flex items-center gap-4 p-4"><Skeleton className="size-11 rounded-full" /><Skeleton className="h-5 w-56" /></div>)}
          </div>
        ) : error ? (
          <div className="p-8" role="alert">
            <p className="text-lg">{t.loadError}</p>
            <Button className="mt-4 h-11 text-base" onClick={() => refetch()}>{t.retry}</Button>
          </div>
        ) : shown.length === 0 ? (
          <div className="p-8">
            {cards.length ? (
              <>
                <p className="text-lg">{t.noMatch}</p>
                <Button variant="outline" className="mt-4 h-11 text-base" onClick={() => setParams({}, { replace: true })}>{t.clear}</Button>
              </>
            ) : (
              <>
                <h2 className="text-xl font-semibold">{t.emptyTitle}</h2>
                <p className="mt-1 text-muted">{t.emptyText}</p>
                <Button asChild className="mt-5 h-11 text-base"><Link to="yeni">{t.newCard}</Link></Button>
              </>
            )}
          </div>
        ) : (
          <table className="w-full text-left max-md:block">
            <thead className="text-sm text-muted max-md:sr-only">
              <tr className="border-b border-line">
                <th className="px-4 py-3 font-medium">{t.person}</th>
                <th className="px-4 py-3 font-medium max-lg:hidden">{t.contact}</th>
                <th className="px-4 py-3 font-medium">{t.status}</th>
                <th className="px-4 py-3 font-medium max-xl:hidden">{t.updated}</th>
                <th className="w-16"><span className="sr-only">{t.actions}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line max-md:block">
              {shown.map((v) => (
                <tr key={v.id} className="align-top transition-colors hover:bg-hover/60 max-md:grid max-md:grid-cols-[1fr_auto] max-md:py-2">
                  <td className="px-4 py-3">
                    <div className="flex items-start gap-3.5">
                      {v.photo ? (
                        <img src={imageUrl(v.photo)} alt="" className="size-11 shrink-0 rounded-full object-cover" />
                      ) : (
                        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-hover font-semibold text-muted">{v.firstName[0]}{v.lastName?.[0]}</span>
                      )}
                      <div className="min-w-0 pt-0.5">
                        <Link to={String(v.id)} className="rounded-sm leading-snug font-semibold wrap-anywhere underline-offset-4 hover:underline">{fullName(v)}</Link>
                        <p className="leading-snug text-muted wrap-anywhere">{v.title}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 leading-snug max-lg:hidden">
                    {v.email && <p className="wrap-anywhere"><Email>{v.email}</Email></p>}
                    {v.phone && <p className="text-muted tabular-nums">{displayPhone(v.phone)}</p>}
                  </td>
                  <td className="px-4 py-3.5 leading-snug max-md:col-start-1 max-md:pt-0 max-md:pl-18.5"><Status vcard={v} /></td>
                  <td className="px-4 py-3.5 leading-snug whitespace-nowrap text-muted max-xl:hidden">{formatDate(new Date(v.updatedAt), locale)}</td>
                  <td className="p-2 text-right max-md:col-start-2 max-md:row-start-1"><Actions vcard={v} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
