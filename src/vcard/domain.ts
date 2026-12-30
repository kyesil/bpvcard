/** E-posta adresi web sitesinin alan adında (veya alt alan adında) mı? */
export function isOnDomain(email: string, website: string | null) {
  if (!website) return false
  const host = website.toLowerCase().replace(/^https?:\/\//, '').replace(/[/:?#].*$/, '').replace(/^www\./, '')
  const domain = email.toLowerCase().split('@').at(-1)!
  return host.includes('.') && (domain === host || domain.endsWith(`.${host}`))
}
