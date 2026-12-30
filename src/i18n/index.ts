const tr = {
  call: 'Ara', email: 'E-posta', save: 'Rehbere kaydet', phone: 'Telefon', website: 'Web sitesi', address: 'Adres',
  birthday: 'Doğum günü', note: 'Not', directions: 'Haritada aç', details: 'İletişim bilgileri',
  until: (date: string) => `${date} tarihine kadar geçerli`,
  qrTitle: 'QR kodu', otherLanguage: 'English', madeWith: 'bpv.tr ile hazırlandı',
  pageMissingTitle: 'Sayfa bulunamadı', pageMissingText: 'Bu adreste bir sayfa yok. Linki kontrol edin veya anasayfaya dönün.', toHome: 'Anasayfaya dön',
  notFoundTitle: 'Kart bulunamadı', notFoundText: 'Linkteki harflerin büyük ve küçük yazımı önemlidir. Linki yeniden kontrol edin veya QR kodunu tekrar okutun.',
  pendingTitle: 'Bu kart henüz doğrulanmadı', pendingText: 'Kart, sahibinin e-posta adresi doğrulandıktan sonra burada görünecek.',
  verifyTitle: 'Kartınızı doğrulayın', verifyText: (name: string, org: string) => `${org}, ${name} adına bu e-posta adresiyle bir dijital kartvizit oluşturdu. Doğruladığınızda kart herkese açık olur.`,
  verifyAction: 'Kartı doğrula ve yayınla', verifyFailedTitle: 'Bu link artık geçerli değil', verifyFailedText: 'Kodun süresi dolmuş veya yeni bir kod gönderilmiş olabilir. Kartı oluşturan kişiden yeni kod göndermesini isteyin.',
  print: 'Basılı kartvizit hazırla', downloadQr: 'QR kodunu indir',
  cards: 'Kartlar', search: 'İsim, ünvan veya e-posta ara', person: 'Kişi', contact: 'İletişim', status: 'Durum', updated: 'Güncelleme',
  all: 'Tümü', published: 'Yayında', pending: 'Doğrulama bekliyor', temporary: 'Geçici notlu',
  daysLeft: (n: number) => (n > 0 ? `${n} gün sonra silinir` : 'Bugün silinir'), noteUntil: (date: string) => `Geçici not: ${date} tarihine kadar`,
  openCard: 'Kartı aç', copyLink: 'Linki kopyala', copied: 'Link kopyalandı', copyFailed: 'Link kopyalanamadı', actions: 'İşlemler',
  noMatch: 'Aramanızla eşleşen kart yok.', clear: 'Aramayı ve filtreyi temizle',
  loadError: 'Kartlar yüklenemedi.', retry: 'Yeniden dene', filter: 'Duruma göre süz', edit: 'Düzenle',
}

const en: typeof tr = {
  call: 'Call', email: 'Email', save: 'Save to contacts', phone: 'Phone', website: 'Website', address: 'Address',
  birthday: 'Birthday', note: 'Note', directions: 'Open in maps', details: 'Contact details',
  until: (date) => `Valid until ${date}`,
  qrTitle: 'QR code', otherLanguage: 'Türkçe', madeWith: 'Made with bpv.tr',
  pageMissingTitle: 'Page not found', pageMissingText: 'There is no page at this address. Check the link or go back to the home page.', toHome: 'Go to the home page',
  notFoundTitle: 'Card not found', notFoundText: 'Links are case-sensitive. Check the link again or rescan the QR code.',
  pendingTitle: 'This card is not verified yet', pendingText: 'The card will appear here once its owner’s email address is verified.',
  verifyTitle: 'Verify your card', verifyText: (name, org) => `${org} created a digital business card for ${name} with this email address. The card becomes public once you verify it.`,
  verifyAction: 'Verify and publish', verifyFailedTitle: 'This link is no longer valid', verifyFailedText: 'The code may have expired or a newer one was sent. Ask the person who created the card to send a new code.',
  print: 'Make a printed card', downloadQr: 'Download QR code',
  cards: 'Cards', search: 'Search name, title or email', person: 'Person', contact: 'Contact', status: 'Status', updated: 'Updated',
  all: 'All', published: 'Published', pending: 'Awaiting verification', temporary: 'With temporary note',
  daysLeft: (n) => (n > 1 ? `Deleted in ${n} days` : n === 1 ? 'Deleted in 1 day' : 'Deleted today'), noteUntil: (date) => `Temporary note until ${date}`,
  openCard: 'Open card', copyLink: 'Copy link', copied: 'Link copied', copyFailed: 'Could not copy the link', actions: 'Actions',
  noMatch: 'No cards match your search.', clear: 'Clear search and filter',
  loadError: 'Cards could not be loaded.', retry: 'Try again', filter: 'Filter by status', edit: 'Edit',
}

export const messages = { tr, en }
export type Locale = keyof typeof messages

/** Önce kullanıcının seçtiği dil, sonra tarayıcı dili. Türkçe dışındaki dillere İngilizce gösterilir. */
export function pickLocale(chosen: string | undefined, acceptLanguage: string | undefined): Locale {
  if (chosen === 'tr' || chosen === 'en') return chosen
  const ranked = (acceptLanguage ?? '').split(',').map((part) => {
    const [tag = '', ...options] = part.trim().toLowerCase().split(';')
    return { tag, q: Number(options.find((o) => o.trim().startsWith('q='))?.trim().slice(2) ?? 1) }
  }).filter((l) => l.tag && l.q > 0).sort((a, b) => b.q - a.q)
  const first = ranked[0]?.tag
  return !first || first === '*' || first.startsWith('tr') ? 'tr' : 'en'
}

export const formatDate = (iso: string | Date, locale: Locale, withYear = true) =>
  new Intl.DateTimeFormat(locale === 'tr' ? 'tr-TR' : 'en-GB', {
    day: 'numeric', month: 'long', ...(withYear && { year: 'numeric' as const }), timeZone: 'Europe/Istanbul',
  }).format(typeof iso === 'string' ? new Date(`${iso.slice(0, 10)}T12:00:00Z`) : iso)
