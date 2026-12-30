import { ImagePlus, Loader2 } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { imageUrl } from '../lib/image'
import { ApiError, call, errorText, t } from './api'
import { openImage, prepareLogo, toBlob } from './image'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from './ui/dialog'
import { Input } from './ui/input'
import { Switch } from './ui/switch'
import { Textarea } from './ui/textarea'

const control = 'bg-surface text-base shadow-none disabled:bg-hover disabled:text-muted disabled:opacity-100 md:text-base'

export function Field({ label, hint, error, className, children }: { label: string; hint?: ReactNode; error?: string; className?: string; children: (props: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId()
  const message = error && (t.errors[error] ?? t.errors.unknown)
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-medium">{label}</label>
      {children({ id, ...(error && { 'aria-invalid': true as const }), ...((message || hint) && { 'aria-describedby': `${id}-h` }) })}
      {(message || hint) && <p id={`${id}-h`} className={`mt-1.5 text-sm ${message ? 'font-medium text-danger' : 'text-muted'}`}>{message || hint}</p>}
    </div>
  )
}

type TextProps = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & { label: string; hint?: ReactNode; error?: string; value: string | null | undefined; onChange: (v: string) => void }

export function TextField({ label, hint, error, className, value, onChange, ...props }: TextProps) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(field) => <Input {...props} {...field} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={`h-11 ${control}`} />}
    </Field>
  )
}

export function TextArea({ label, hint, error, value, onChange }: { label: string; hint?: string; error?: string; value: string | null; onChange: (v: string) => void }) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(field) => <Textarea {...field} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={`min-h-24 ${control}`} />}
    </Field>
  )
}

/** Değeri organizasyondan alınabilen alan. Alınıyorsa organizasyondaki değer salt okunur görünür. */
export function InheritField({ fromOrg, onFromOrg, orgValue, hint, value, ...props }: TextProps & { fromOrg: boolean; onFromOrg: (v: boolean) => void; orgValue: string | null }) {
  const id = useId()
  return (
    <div>
      <TextField {...props} value={fromOrg ? (orgValue ?? '') : value} disabled={fromOrg} placeholder={fromOrg ? t.orgEmpty : undefined} hint={hint ?? (!fromOrg && !value && orgValue ? t.fallback(orgValue) : undefined)} />
      <label htmlFor={id} className="mt-1 flex min-h-11 w-fit items-center gap-2.5 text-sm">
        <Switch id={id} aria-label={`${props.label}: ${t.fromOrg}`} checked={fromOrg} onCheckedChange={onFromOrg} />{t.fromOrg}
      </label>
    </div>
  )
}

/** Fotoğrafı kare olarak yerleştirme penceresi. */
function CropDialog({ file, onClose, onDone }: { file: File; onClose: () => void; onDone: (blob: Blob) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [source, setSource] = useState<Awaited<ReturnType<typeof openImage>>>()
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 })
  const SIZE = 640

  useEffect(() => {
    openImage(file).then(setSource)
  }, [file])

  const limit = (next: typeof view) => {
    if (!source) return next
    const scale = (SIZE / Math.min(source.width, source.height)) * next.zoom
    const clamp = (v: number, size: number) => Math.max(-(size * scale - SIZE) / 2, Math.min((size * scale - SIZE) / 2, v))
    return { ...next, x: clamp(next.x, source.width), y: clamp(next.y, source.height) }
  }

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !source) return
    const scale = (SIZE / Math.min(source.width, source.height)) * view.zoom
    const [w, h] = [source.width * scale, source.height * scale]
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source.img, (SIZE - w) / 2 + view.x, (SIZE - h) / 2 + view.y, w, h)
  }, [source, view])

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-surface sm:max-w-md" showCloseButton={false}>
        <DialogTitle className="text-xl">{t.cropTitle}</DialogTitle>
        <DialogDescription className="text-base">{t.cropHint}</DialogDescription>
        <canvas
          ref={canvas} width={SIZE} height={SIZE} tabIndex={0} aria-label={t.cropTitle}
          className="mx-auto w-full max-w-80 cursor-grab touch-none rounded-full active:cursor-grabbing"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
            const ratio = SIZE / e.currentTarget.clientWidth
            setView((v) => limit({ ...v, x: v.x + e.movementX * ratio, y: v.y + e.movementY * ratio }))
          }}
          onKeyDown={(e) => {
            const step = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key]
            if (!step) return
            e.preventDefault()
            setView((v) => limit({ ...v, x: v.x + step[0]!, y: v.y + step[1]! }))
          }}
        />
        <label className="flex items-center gap-3 font-medium">{t.zoom}
          <input type="range" min={1} max={3} step={0.01} value={view.zoom} onChange={(e) => setView((v) => limit({ ...v, zoom: Number(e.target.value) }))} className="h-11 flex-1 accent-action" />
        </label>
        <DialogFooter>
          <Button variant="outline" className="h-11 text-base" onClick={onClose}>{t.cancel}</Button>
          <Button className="h-11 text-base" disabled={!source} onClick={async () => onDone(await toBlob(canvas.current!, 'image/jpeg'))}>{t.useImage}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ImageField({ kind, label, hint, organizationId, value, error, onChange }: { kind: 'photo' | 'logo'; label: string; hint?: string; organizationId: string; value: string | null; error?: string; onChange: (key: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const upload = async (make: () => Promise<Blob> | Blob) => {
    setBusy(true)
    setProblem('')
    try {
      onChange((await call<{ key: string }>('POST', `/organizations/${organizationId}/images`, await make())).key)
    } catch (e) {
      setProblem(e instanceof ApiError ? errorText(e) : t.errors.image!)
    } finally {
      setBusy(false)
    }
  }

  const message = problem || (error && t.errors[error])
  return (
    <div>
      <p className="mb-1.5 font-medium">{label}</p>
      <div className="flex items-center gap-4">
        {value ? (
          <img src={imageUrl(value)} alt="" className={kind === 'photo' ? 'size-20 rounded-full object-cover' : 'h-16 max-w-48 rounded-lg border border-line bg-white object-contain p-2'} />
        ) : (
          <span aria-hidden="true" className={`grid place-items-center bg-hover text-muted ${kind === 'photo' ? 'size-20 rounded-full' : 'h-16 w-28 rounded-lg'}`}>{busy ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}</span>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="h-11 bg-surface text-base shadow-none" disabled={busy} onClick={() => input.current?.click()}>{busy ? t.uploading : value ? t.changeImage : t.chooseImage}</Button>
          {value && <Button type="button" variant="ghost" className="h-11 text-base" onClick={() => onChange(null)}>{t.removeImage}</Button>}
        </div>
        <input
          ref={input} type="file" accept="image/*" hidden aria-label={label}
          onChange={async (e) => {
            const picked = e.target.files?.[0]
            e.target.value = ''
            if (!picked) return
            if (kind === 'logo') return upload(() => prepareLogo(picked))
            setProblem('')
            await openImage(picked).then(() => setFile(picked), () => setProblem(t.errors.image!))
          }}
        />
      </div>
      {(message || hint) && <p className={`mt-1.5 text-sm ${message ? 'font-medium text-danger' : 'text-muted'}`} role={message ? 'alert' : undefined}>{message || hint}</p>}
      {file && <CropDialog file={file} onClose={() => setFile(undefined)} onDone={(blob) => { setFile(undefined); upload(() => blob) }} />}
    </div>
  )
}

export function Confirm({ title, text, action, danger = true, cancel = t.cancel, onConfirm, onClose }: { title: string; text: string; action: string; danger?: boolean; cancel?: string; onConfirm: () => unknown; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-surface" showCloseButton={false}>
        <DialogTitle className="text-xl leading-snug">{title}</DialogTitle>
        <DialogDescription className="text-base text-ink">{text}</DialogDescription>
        <DialogFooter>
          <Button variant="outline" className="h-11 text-base" onClick={onClose}>{cancel}</Button>
          <Button variant={danger ? 'destructive' : 'default'} className="h-11 text-base" disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm() } finally { setBusy(false) } }}>{action}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
