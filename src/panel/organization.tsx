import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import type { Organization } from '../db/schema'
import { inkOn, isHexColor } from '../lib/color'
import { ApiError, call, errorText, t, useOrganization } from './api'
import { Confirm, ImageField, TextField } from './fields'
import { focusError, SaveBar, useUnsaved } from './form'
import { notify } from './notice'
import { Button } from './ui/button'

const EMPTY: Pick<Organization, 'name' | 'logo' | 'website' | 'email' | 'phone' | 'address' | 'color'> = { name: '', logo: null, website: null, email: null, phone: null, address: null, color: '#0B5C6B' }

function ColorField({ value, name, error, onChange }: { value: string; name: string; error?: string; onChange: (v: string) => void }) {
  const valid = isHexColor(value)
  const color = valid ? value : EMPTY.color
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
      <div className="flex items-start gap-3">
        <input type="color" aria-label={t.color} value={color.toLowerCase()} onChange={(e) => onChange(e.target.value.toUpperCase())} className="mt-7.5 h-11 w-14 cursor-pointer rounded-md border border-field bg-surface p-1" />
        <TextField label={t.color} hint={t.colorHint} error={error} value={value} maxLength={7} onChange={(v) => onChange(v.startsWith('#') ? v : `#${v}`)} className="max-w-64" />
      </div>
      <div aria-hidden="true" className="flex aspect-85/55 w-44 flex-col justify-between rounded-lg p-3.5" style={{ backgroundColor: color, color: inkOn(color) }}>
        <span className="truncate text-sm font-semibold">{name || t.orgName}</span>
        <span><span className="block text-lg leading-tight font-bold">{t.previewName}</span><span className="block text-sm">{t.jobTitle}</span></span>
      </div>
    </div>
  )
}

function OrganizationForm({ organization }: { organization?: Organization }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [saved, setSaved] = useState(organization ?? EMPTY)
  const [values, setValues] = useState(saved)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [affected, setAffected] = useState(0)
  const dirty = JSON.stringify(values) !== JSON.stringify(saved)
  const { dialog, allow } = useUnsaved(dirty)
  const field = (key: 'name' | 'website' | 'email' | 'phone' | 'address') => ({ value: values[key], error: errors[key], onChange: (v: string) => setValues((prev) => ({ ...prev, [key]: v })) })

  const save = async (confirmed = false) => {
    setBusy(true)
    setErrors({})
    try {
      const next = organization
        ? await call<Organization>('PATCH', `/organizations/${organization.id}${confirmed ? '?onay=1' : ''}`, values)
        : await call<Organization>('POST', '/organizations', values)
      setSaved(next)
      setValues(next)
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['me'] }), queryClient.invalidateQueries({ queryKey: ['cards', next.id] })])
      notify(t.saved)
      if (!organization) {
        allow()
        navigate(`/o/${next.id}/organizasyon`, { replace: true })
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'affectsCards') setAffected(e.count)
      else if (e instanceof ApiError && e.status === 422) {
        setErrors(e.fields)
        notify(t.fixErrors)
        focusError()
      } else notify(errorText(e))
    }
    setBusy(false)
  }

  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); save() }} noValidate>
      <div className="mt-6 space-y-6 rounded-xl border border-line bg-surface p-5 md:p-7">
        <TextField label={t.orgName} required maxLength={160} {...field('name')} />
        {organization && <ImageField kind="logo" label={t.logo} hint={t.logoHint} organizationId={organization.id} value={values.logo} error={errors.logo} onChange={(logo) => setValues((prev) => ({ ...prev, logo }))} />}
        <ColorField value={values.color} name={values.name} error={errors.color} onChange={(color) => setValues((prev) => ({ ...prev, color }))} />
      </div>
      <h2 className="mt-9 text-xl font-semibold">{t.orgDefaults}</h2>
      <p className="mt-1 text-muted">{t.orgDefaultsHint}</p>
      <div className="mt-4 grid gap-x-5 gap-y-6 rounded-xl border border-line bg-surface p-5 md:grid-cols-2 md:p-7">
        <TextField label={t.website} type="url" inputMode="url" hint={t.orgWebsiteHint} {...field('website')} />
        <TextField label={t.email} type="email" {...field('email')} />
        <TextField label={t.phone} type="tel" {...field('phone')} />
        <TextField label={t.address} {...field('address')} />
      </div>
      <SaveBar dirty={dirty} busy={busy} action={organization ? t.save : t.create} />
      {dialog}
      {affected > 0 && <Confirm title={t.affectsTitle} text={t.affectsText(affected)} action={t.affectsAction} danger={false} onConfirm={async () => { await save(true); setAffected(0) }} onClose={() => setAffected(0)} />}
    </form>
  )
}

export const NewOrganization = () => (
  <div className="mx-auto max-w-3xl">
    <h1 className="text-3xl font-bold tracking-tight">{t.newOrganization}</h1>
    <OrganizationForm />
  </div>
)

export function OrganizationSettings() {
  const { role, cards, ...organization } = useOrganization()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const remove = async () => {
    try {
      await call('DELETE', `/organizations/${organization.id}`)
      await queryClient.invalidateQueries({ queryKey: ['me'] })
      navigate('/')
    } catch (e) {
      notify(errorText(e))
      setDeleting(false)
    }
  }
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight">{t.organization}</h1>
      <OrganizationForm organization={organization} />
      {role === 'owner' && !organization.personal && <Button variant="ghost" className="mt-8 h-11 px-0 text-base text-danger hover:bg-transparent hover:text-danger hover:underline" onClick={() => setDeleting(true)}>{t.deleteOrg}</Button>}
      {deleting && <Confirm title={t.deleteOrg} text={t.deleteOrgText(organization.name, cards)} action={t.deleteOrg} onConfirm={remove} onClose={() => setDeleting(false)} />}
    </div>
  )
}
