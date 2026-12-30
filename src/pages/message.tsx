import type { ReactNode } from 'react'
import { Logo } from '../brand'

/** Tek mesajlık sayfa: bulunamayan veya henüz yayında olmayan kartlar. */
export function MessagePage({ title, text, children }: { title: string; text: ReactNode; children?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-12">
      <a href="/" className="self-start rounded-md"><Logo className="h-12" /></a>
      <h1 className="mt-10 text-3xl leading-tight font-bold tracking-tight">{title}</h1>
      <p className="mt-3 text-lg text-muted">{text}</p>
      {children}
    </main>
  )
}
