import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import type { Invitation, Member, User } from '../db/schema'
import { formatDate } from '../i18n'
import { Email } from '../pages/email'
import { ApiError, call, errorText, locale, t, useMe, useOrganization } from './api'
import { Confirm, TextField } from './fields'
import { notify } from './notice'
import { Button } from './ui/button'
import { Skeleton } from './ui/skeleton'

export function Managers() {
  const org = useOrganization()
  const me = useMe().data!.user
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const base = `/organizations/${org.id}`
  const { data, error: loadError, refetch } = useQuery({
    queryKey: ['members', org.id],
    queryFn: () => call<{ members: (Pick<Member, 'id' | 'userId' | 'role'> & Pick<User, 'name' | 'email'>)[]; invitations: Pick<Invitation, 'email' | 'expiresAt'>[] }>('GET', `${base}/members`),
  })
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<{ id: string; name: string; me: boolean }>()

  const invite = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await call('POST', `${base}/invitations`, { email })
      setEmail('')
      notify(t.invited)
    } catch (problem) {
      setError(problem instanceof ApiError ? (problem.fields.email ?? problem.code) : 'unknown')
    }
    await refetch()
    setBusy(false)
  }
  const revoke = async (address: string) => {
    await call('DELETE', `${base}/invitations/${encodeURIComponent(address)}`).catch((e) => notify(errorText(e)))
    refetch()
  }
  const remove = async () => {
    try {
      await call('DELETE', `${base}/members/${removing!.id}`)
      if (removing!.me) {
        await queryClient.invalidateQueries({ queryKey: ['me'] })
        navigate('/')
      } else await refetch()
    } catch (e) {
      notify(errorText(e))
    }
    setRemoving(undefined)
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight">{t.managers}</h1>
      <p className="mt-2 text-muted">{t.managersText}</p>

      <form onSubmit={invite} className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-start">
        <TextField label={t.inviteEmail} type="email" required value={email} onChange={setEmail} error={error} className="flex-1" />
        <Button type="submit" disabled={busy} className="h-11 text-base sm:mt-7.5">{t.invite}</Button>
      </form>

      {loadError ? (
        <div role="alert" className="mt-8"><p>{t.errors.unknown}</p><Button className="mt-3 h-11 text-base" onClick={() => refetch()}>{t.retry}</Button></div>
      ) : (
        <ul className="mt-8 divide-y divide-line rounded-xl border border-line bg-surface">
          {!data && <li className="p-4" aria-busy="true"><Skeleton className="h-6 w-64" /></li>}
          {data?.members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
              <div className="min-w-0 flex-1 basis-52">
                <p className="font-semibold wrap-anywhere">{m.name}{m.userId === me.id && <span className="font-normal text-muted"> ({t.you})</span>}</p>
                <p className="leading-snug text-muted wrap-anywhere"><Email>{m.email}</Email></p>
              </div>
              {m.role === 'owner' ? <p className="text-muted">{t.owner}</p> : <Button variant="ghost" className="h-11 text-base" onClick={() => setRemoving({ id: m.id, name: m.name, me: m.userId === me.id })}>{m.userId === me.id ? t.leave : t.removeManager}</Button>}
            </li>
          ))}
        </ul>
      )}

      {!!data?.invitations.length && (
        <>
          <h2 className="mt-9 text-xl font-semibold">{t.pendingInvites}</h2>
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-surface">
            {data.invitations.map((i) => (
              <li key={i.email} className="flex flex-wrap items-center gap-x-4 px-4 py-3">
                <div className="min-w-0 flex-1 basis-52">
                  <p className="font-medium wrap-anywhere"><Email>{i.email}</Email></p>
                  <p className="text-sm text-muted">{new Date(i.expiresAt) < new Date() ? t.expired : t.validUntil(formatDate(new Date(i.expiresAt), locale))}</p>
                </div>
                <Button variant="ghost" className="h-11 text-base" onClick={() => revoke(i.email)}>{t.revoke}</Button>
              </li>
            ))}
          </ul>
        </>
      )}
      {removing && <Confirm title={removing.me ? `${t.leave}: ${org.name}` : t.removeTitle(removing.name)} text={t.removeText} action={removing.me ? t.leave : t.removeManager} onConfirm={remove} onClose={() => setRemoving(undefined)} />}
    </div>
  )
}
