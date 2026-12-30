import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import type { Member, Organization, User } from '../db/schema'
import { messages, type Locale } from '../i18n'
import { panelMessages } from '../i18n/panel'

export const locale: Locale = document.documentElement.lang === 'en' ? 'en' : 'tr'
export const t = { ...messages[locale], ...panelMessages[locale] }

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, readonly fields: Record<string, string> = {}, readonly count = 0) {
    super(code)
  }
}

export const errorText = (error: unknown) => t.errors[error instanceof ApiError ? error.code : ''] ?? t.errors.unknown!

export async function call<T>(method: string, path: string, body?: unknown, version?: string | Date): Promise<T> {
  const raw = body instanceof Blob
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'x-locale': locale, ...(version && { 'x-surum': String(version) }), ...(body !== undefined && { 'content-type': raw ? body.type : 'application/json' }) },
    body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
  })
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  // Kendi API'miz { error }, Better Auth { code } döndürür.
  if (!res.ok) throw new ApiError(res.status, data?.error ?? data?.code ?? 'unknown', data?.fields, data?.count)
  return data as T
}

export type MyOrganization = Organization & Pick<Member, 'role'> & { cards: number }

export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: () => call<{ user: Pick<User, 'id' | 'name' | 'email'>; organizations: MyOrganization[] }>('GET', '/me'),
    retry: (n, error) => !(error instanceof ApiError && error.status === 401) && n < 2,
  })

/** Adresteki organizasyon. Yalnızca organizasyon sayfalarının içinde kullanılır. */
export function useOrganization() {
  const { org } = useParams()
  return useMe().data!.organizations.find((o) => o.id === org)!
}
