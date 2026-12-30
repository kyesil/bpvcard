import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import type { Invitation } from '../db/schema'
import { MessagePage } from '../pages/message'
import { ApiError, call, errorText, locale, t, useMe } from './api'
import { TextField } from './fields'
import { notify } from './notice'
import { Button } from './ui/button'

const link = 'rounded-sm font-semibold underline decoration-field underline-offset-4 hover:decoration-ink'

/** Oturum açtıktan sonra dönülecek panel adresi. */
const useNext = () => {
  const [params] = useSearchParams()
  const next = params.get('sonra') ?? '/'
  return { next: next.startsWith('/') ? next : '/', invitationId: next.match(/^\/davet\/(\w+)$/)?.[1], suffix: params.has('sonra') ? `?sonra=${encodeURIComponent(next)}` : '', error: params.get('error') }
}

const useInvitation = (id?: string) =>
  useQuery({ queryKey: ['invitation', id], queryFn: () => call<Pick<Invitation, 'email'> & { organization: string }>('GET', `/invitations/${id}`), retry: false, enabled: Boolean(id) })

/** Davet linkinden gelen kişi giriş ve kayıt ekranında neden orada olduğunu görür. */
const InvitationNote = ({ organization }: { organization?: string }) =>
  organization ? <p className="mt-6 rounded-xl bg-hover px-4 py-3 font-medium">{t.inviteNote(organization)}</p> : null

const authError = (error: unknown) => {
  if (!(error instanceof ApiError)) return t.failed
  if (error.status === 429) return t.tooMany
  if (error.code === 'INVALID_EMAIL_OR_PASSWORD') return t.wrongPassword
  if (error.code === 'EMAIL_NOT_VERIFIED') return t.notVerified
  if (error.code.startsWith('INVALID_TOKEN')) return t.resetInvalid
  if (error.code.startsWith('PASSWORD_TOO')) return t.passwordHint
  if (error.code.includes('EMAIL')) return t.errors.email!
  return t.failed
}

function Form({ action, onSubmit, children, initialError = '' }: { action: string; onSubmit: () => Promise<unknown>; children: ReactNode; initialError?: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    await onSubmit().catch((problem) => setError(authError(problem)))
    setBusy(false)
  }
  return (
    <form onSubmit={submit} className="mt-7 space-y-5">
      {children}
      <p role="alert" className={error ? 'font-medium text-danger' : 'hidden'}>{error}</p>
      <Button type="submit" disabled={busy} className="h-13 w-full text-lg">{action}</Button>
    </form>
  )
}

function LanguageLink() {
  const [params] = useSearchParams()
  const other = locale === 'tr' ? 'en' : 'tr'
  const query = new URLSearchParams(params)
  query.set('lang', other)
  return <a href={`?${query}`} lang={other} className={`mt-10 self-start py-2 ${link}`}>{t.language}</a>
}

const CheckMail = ({ text }: { text: string }) => (
  <MessagePage title={t.checkMailTitle} text={text}>
    <p className="mt-3 text-muted">{t.checkSpam}</p>
    <Link to="/giris" className={`mt-8 self-start ${link}`}>{t.backToSignIn}</Link>
  </MessagePage>
)

export function SignIn() {
  const { next, suffix, error, invitationId } = useNext()
  const invitation = useInvitation(invitationId).data
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [typedEmail, setEmail] = useState<string>()
  const email = typedEmail ?? invitation?.email ?? ''
  const [password, setPassword] = useState('')
  const submit = async () => {
    await call('POST', '/auth/sign-in/email', { email: email.trim(), password, callbackURL: `/panel${next}` })
    queryClient.clear()
    navigate(next, { replace: true })
  }
  return (
    <MessagePage title={t.signInTitle} text={<>{t.noAccount} <Link to={`/kayit${suffix}`} className={`text-ink ${link}`}>{t.signUpAction}</Link></>}>
      <InvitationNote organization={invitation?.organization} />
      <Form action={t.signInAction} onSubmit={submit} initialError={error ? t.resetInvalid : ''}>
        <TextField label={t.emailLabel} type="email" autoComplete="email" required value={email} onChange={setEmail} />
        <TextField label={t.password} type="password" autoComplete="current-password" required value={password} onChange={setPassword} />
      </Form>
      <Link to="/sifre-unuttum" className={`mt-5 self-start py-2 ${link}`}>{t.forgot}</Link>
      <LanguageLink />
    </MessagePage>
  )
}

export function SignUp() {
  const { next, suffix, invitationId } = useNext()
  const invitation = useInvitation(invitationId).data
  const [name, setName] = useState('')
  const [typedEmail, setEmail] = useState<string>()
  const email = typedEmail ?? invitation?.email ?? ''
  const [password, setPassword] = useState('')
  const [sent, setSent] = useState(false)
  if (sent) return <CheckMail text={t.checkMailText(email.trim())} />
  const submit = async () => {
    await call('POST', '/auth/sign-up/email', { name: name.trim(), email: email.trim(), password, locale, callbackURL: `/panel${next}` })
    setSent(true)
  }
  return (
    <MessagePage title={t.signUpTitle} text={<>{t.haveAccount} <Link to={`/giris${suffix}`} className={`text-ink ${link}`}>{t.signInAction}</Link></>}>
      <InvitationNote organization={invitation?.organization} />
      <Form action={t.signUpAction} onSubmit={submit}>
        <TextField label={t.name} autoComplete="name" required maxLength={120} value={name} onChange={setName} />
        <TextField label={t.emailLabel} type="email" autoComplete="email" required value={email} onChange={setEmail} />
        <TextField label={t.password} type="password" autoComplete="new-password" required minLength={8} maxLength={128} hint={t.passwordHint} value={password} onChange={setPassword} />
      </Form>
      <p className="mt-4 text-sm text-muted">{t.signUpConsent} <a href={locale === 'tr' ? '/gizlilik' : '/en/privacy'} target="_blank" rel="noreferrer" className={link}>{t.privacy}</a></p>
      <LanguageLink />
    </MessagePage>
  )
}

export function Forgot() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  if (sent) return <CheckMail text={t.checkResetText(email.trim())} />
  const submit = async () => {
    await call('POST', '/auth/request-password-reset', { email: email.trim(), redirectTo: '/panel/sifre-yenile' })
    setSent(true)
  }
  return (
    <MessagePage title={t.forgotTitle} text={t.forgotText}>
      <Form action={t.forgotAction} onSubmit={submit}>
        <TextField label={t.emailLabel} type="email" autoComplete="email" required value={email} onChange={setEmail} />
      </Form>
      <Link to="/giris" className={`mt-6 self-start ${link}`}>{t.backToSignIn}</Link>
    </MessagePage>
  )
}

export function Reset() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  if (!token) return <MessagePage title={t.resetTitle} text={t.resetInvalid}><Link to="/sifre-unuttum" className={`mt-8 self-start ${link}`}>{t.forgotAction}</Link></MessagePage>
  const submit = async () => {
    await call('POST', '/auth/reset-password', { token, newPassword: password })
    notify(t.resetDone)
    navigate('/giris', { replace: true })
  }
  return (
    <MessagePage title={t.resetTitle} text={t.passwordHint}>
      <Form action={t.resetAction} onSubmit={submit}>
        <TextField label={t.newPassword} type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={setPassword} />
      </Form>
    </MessagePage>
  )
}

export function Invite() {
  const { id } = useParams()
  const me = useMe()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const invite = useInvitation(id)

  if (invite.isPending || me.isPending) return <p role="status" className="p-10 text-center text-muted">{t.loading}</p>
  if (!invite.data) return <MessagePage title={t.inviteInvalidTitle} text={t.inviteInvalidText}><Link to="/" className={`mt-8 self-start ${link}`}>{t.backToCards}</Link></MessagePage>
  if (!me.data) return <Navigate to={`/kayit?sonra=${encodeURIComponent(`/davet/${id}`)}`} replace />

  const mine = me.data.user.email.toLowerCase() === invite.data.email
  const accept = async () => {
    try {
      const { organizationId } = await call<{ organizationId: string }>('POST', `/invitations/${id}/accept`)
      await queryClient.invalidateQueries({ queryKey: ['me'] })
      navigate(`/o/${organizationId}/kartlar`, { replace: true })
    } catch (e) {
      setError(errorText(e))
    }
  }
  const switchAccount = async () => {
    await call('POST', '/auth/sign-out', {})
    queryClient.clear()
    navigate(`/giris?sonra=${encodeURIComponent(`/davet/${id}`)}`)
  }
  return (
    <MessagePage title={t.inviteTitle(invite.data.organization)} text={mine ? t.inviteText : t.inviteOther(invite.data.email)}>
      <p role="alert" className={error ? 'mt-4 font-medium text-danger' : 'hidden'}>{error}</p>
      {mine ? <Button className="mt-8 h-13 text-lg" onClick={accept}>{t.accept}</Button> : <Button className="mt-8 h-13 text-lg" onClick={switchAccount}>{t.signOut}</Button>}
    </MessagePage>
  )
}
