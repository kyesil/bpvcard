import { useQueryClient } from '@tanstack/react-query'
import { Building2, Check, ChevronsUpDown, CircleUser, IdCard, Languages, LogOut, Plus, Users } from 'lucide-react'
import { useEffect } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router'
import { Logo } from '../brand'
import { MessagePage } from '../pages/message'
import { ApiError, call, locale, t, useMe } from './api'
import { Button } from './ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu'

const LAST = 'bpv.organizasyon'
const item = 'min-h-11 text-base'

/** Beklenmeyen bir hatada gösterilen sayfa. */
export const Crash = () => (
  <MessagePage title={t.crashTitle} text={t.errors.unknown}>
    <Button className="mt-8 h-13 text-lg" onClick={() => location.assign('/panel')}>{t.retry}</Button>
  </MessagePage>
)

/** Son açılan organizasyon, yoksa kişisel organizasyon açılır. */
export function Home() {
  const { organizations } = useMe().data!
  const last = localStorage.getItem(LAST)
  const target = organizations.find((o) => o.id === last) ?? organizations[0]!
  return <Navigate to={`/o/${target.id}/kartlar`} replace />
}

export function OrganizationLayout() {
  const { org } = useParams()
  const known = useMe().data!.organizations.some((o) => o.id === org)
  useEffect(() => {
    if (known) localStorage.setItem(LAST, org!)
  }, [known, org])
  // Organizasyon değişince sayfadaki form ve arama durumu sıfırlanır.
  return known ? <Outlet key={org} /> : <Navigate to="/" replace />
}

function Switcher() {
  const { organizations } = useMe().data!
  const { org } = useParams()
  const navigate = useNavigate()
  const current = organizations.find((o) => o.id === org)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`${t.switchOrganization}: ${current?.name ?? ''}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg bg-white/10 px-3 text-left font-medium text-white transition-colors hover:bg-white/16 focus-visible:outline-white md:flex-none">
        <span className="flex-1 truncate">{current?.name ?? t.newOrganization}</span>
        <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-white/80" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-[70vh] w-72">
        {organizations.map((o) => (
          <DropdownMenuItem key={o.id} className={item} onSelect={() => navigate(`/o/${o.id}/kartlar`)}>
            <Check className={o.id === org ? '' : 'invisible'} />
            <span className="min-w-0 flex-1">
              <span className="block font-medium wrap-anywhere">{o.name}</span>
              <span className="block text-sm text-muted">{[o.personal && t.personal, t.cardCount(o.cards)].filter(Boolean).join(', ')}</span>
            </span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem className={item} onSelect={() => navigate('/yeni-organizasyon')}><Plus />{t.newOrganization}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Account() {
  const { user } = useMe().data!
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const other = locale === 'tr' ? 'en' : 'tr'
  const signOut = async () => {
    await call('POST', '/auth/sign-out', {})
    queryClient.clear()
    navigate('/giris')
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`${t.account}: ${user.name}`} className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-left font-medium text-white/80 transition-colors hover:text-white focus-visible:outline-white">
        <CircleUser aria-hidden="true" className="size-5 shrink-0" /><span className="min-w-0 truncate max-md:sr-only">{user.name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-base wrap-anywhere">{user.name}<span className="block text-sm font-normal text-muted">{user.email}</span></DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className={item}><a href={`?lang=${other}`} lang={other}><Languages />{t.language}</a></DropdownMenuItem>
        <DropdownMenuItem className={item} onSelect={signOut}><LogOut />{t.signOut}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function Shell() {
  const { data, error, refetch } = useMe()
  const { org } = useParams()
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  if (error instanceof ApiError && error.status === 401) return <Navigate to={`/giris${pathname === '/' ? '' : `?sonra=${encodeURIComponent(pathname)}`}`} replace />
  if (!data) {
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        {error ? <div role="alert"><p className="text-lg">{t.errors.unknown}</p><Button className="mt-4 h-11 text-base" onClick={() => refetch()}>{t.retry}</Button></div> : <p role="status" className="text-muted">{t.loading}</p>}
      </div>
    )
  }
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[16rem_1fr]">
      <aside className="bg-sidebar px-3 py-2.5 text-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:gap-6 md:px-4 md:py-6">
        <div className="flex items-center gap-2 md:flex-col md:items-stretch md:gap-7">
          <a href="/" className="shrink-0 rounded-md px-1.5 focus-visible:outline-white md:self-start"><Logo className="h-8 md:h-11" /></a>
          <Switcher />
          <div className="md:hidden"><Account /></div>
        </div>
        {org && (
          <nav className="mt-2 flex gap-1 md:mt-0 md:flex-col" aria-label="Panel">
            {([['kartlar', t.cards, IdCard], ['organizasyon', t.organization, Building2], ['yoneticiler', t.managers, Users]] as const).map(([to, label, Icon]) => (
              <NavLink key={to} to={`/o/${org}/${to}`} className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium text-white/80 transition-colors hover:text-white focus-visible:outline-white aria-[current=page]:bg-white/14 aria-[current=page]:text-white">
                <Icon aria-hidden="true" className="size-5 max-md:hidden" />{label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="mt-auto flex flex-col max-md:hidden"><Account /></div>
      </aside>
      <main className="min-w-0 px-4 py-6 md:px-10 md:py-9"><Outlet /></main>
    </div>
  )
}
