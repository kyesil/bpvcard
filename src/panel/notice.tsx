import { useSyncExternalStore } from 'react'

let current = ''
let timer: ReturnType<typeof setTimeout>
const listeners = new Set<() => void>()
const set = (text: string) => {
  current = text
  for (const listener of listeners) listener()
}

/** Ekranın altında kısa süreliğine bir bilgi gösterir. */
export function notify(text: string) {
  clearTimeout(timer)
  set(text)
  timer = setTimeout(() => set(''), Math.max(2500, text.length * 60))
}

export function Notice() {
  const text = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => current)
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center">
      {text && <p className="rounded-lg bg-action px-4 py-2.5 font-medium text-on-action">{text}</p>}
    </div>
  )
}
