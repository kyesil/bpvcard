import { useEffect, useRef, type ReactNode } from 'react'
import { useBlocker } from 'react-router'
import { t } from './api'
import { Confirm } from './fields'
import { Button } from './ui/button'

/** Kaydedilmemiş değişiklik varken sayfadan ayrılmayı sorar. */
export function useUnsaved(dirty: boolean) {
  const allowed = useRef(false)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !allowed.current && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [dirty])
  return {
    /** Kayıttan hemen sonraki yönlendirme sorulmaz. */
    allow: () => { allowed.current = true },
    dialog: blocker.state === 'blocked' && <Confirm title={t.leaveTitle} text={t.leaveText} action={t.leaveAction} cancel={t.stay} onConfirm={() => blocker.proceed()} onClose={() => blocker.reset()} />,
  }
}

/** Hatalar çizildikten sonra ilk hatalı alana gider. */
export const focusError = () => setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 50)

export function SaveBar({ dirty, busy, action, children }: { dirty: boolean; busy: boolean; action: string; children?: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-8 flex items-center gap-3 border-t border-line bg-workspace px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:-mx-10 md:px-10">
      <Button type="submit" disabled={busy || !dirty} className="h-11 min-w-32 text-base">{busy ? t.saving : action}</Button>
      <p className="min-w-0 flex-1 text-sm text-muted max-sm:invisible">{dirty && !busy && t.unsaved}</p>
      {children}
    </div>
  )
}
