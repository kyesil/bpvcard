import type { Locale } from './index'
import type { Design } from '../print/designs'

const tr = {
  title: 'Basılı kartvizit', intro: 'Bir tasarım seçin, dosyayı indirip matbaaya gönderin.', back: 'Dijital karta dön', loading: 'Tasarımlar hazırlanıyor', loadError: 'Tasarımlar yüklenemedi. Sayfayı yenileyin.',
  design: 'Tasarım', designs: { letterhead: 'Antet', split: 'Bölünmüş', centre: 'Orta', baseline: 'Taban çizgisi', portrait: 'Portre', reverse: 'Ters' } as Record<Design, string>,
  needsPhoto: 'Kartta fotoğraf olmalı', front: 'Ön yüz', rear: 'Arka yüz', frontLanguage: 'Ön yüzün dili', turkish: 'Türkçe', english: 'İngilizce',
  rearOptions: { qr: 'Logo ve QR kodu', other: 'Diğer dil', blank: 'Boş' }, frontQr: 'Ön yüze de QR kodu koy', noFrontQr: 'Bu tasarımda QR kodu yalnızca arka yüzde yer alır.',
  text: 'Karttaki yazılar', textHint: 'Buradaki değişiklikler yalnızca indirdiğiniz dosyada kalır, dijital kart değişmez.', name: 'Ad soyad', jobTitle: 'Ünvan', jobTitleEn: 'Ünvan (İngilizce)', company: 'Şirket', phone: 'Telefon', phone2: 'İkinci telefon', email: 'E-posta', website: 'Web sitesi', address: 'Adres', reset: 'Karttaki bilgilere dön',
  bleed: 'Taşma payını göster', overflow: 'Yazılar bu tasarıma sığmıyor. Metni kısaltın veya başka bir tasarım seçin.', missing: (chars: string) => `Bu harfler yazı tipinde yok ve basılmaz: ${chars}`,
  pdf: 'PDF indir', pdfHint: 'Matbaa için. 85 × 55 mm, 3 mm taşma payı ve kesim işaretleri. Yazılar çizgiye çevrilidir, siyah yalnızca K kanalındadır. Şirket rengi RGB’dir, matbaadan CMYK renk provası isteyin.', svg: 'SVG', svgHint: 'Tasarım programında düzenlemek için.', preparing: 'Hazırlanıyor', failed: 'Dosya hazırlanamadı. Yeniden deneyin.', otherLanguage: 'English', size: 'Gerçek ölçü: 85 × 55 mm',
}

const en: typeof tr = {
  title: 'Printed business card', intro: 'Choose a design, download the file and send it to a print shop.', back: 'Back to the digital card', loading: 'Preparing designs', loadError: 'The designs could not be loaded. Refresh the page.',
  design: 'Design', designs: { letterhead: 'Letterhead', split: 'Split', centre: 'Centre', baseline: 'Baseline', portrait: 'Portrait', reverse: 'Reverse' },
  needsPhoto: 'Needs a photo on the card', front: 'Front', rear: 'Back', frontLanguage: 'Front language', turkish: 'Turkish', english: 'English',
  rearOptions: { qr: 'Logo and QR code', other: 'Other language', blank: 'Blank' }, frontQr: 'Put a QR code on the front too', noFrontQr: 'This design only has room for the QR code on the back.',
  text: 'Text on the card', textHint: 'Changes here only affect the file you download. The digital card stays the same.', name: 'Full name', jobTitle: 'Job title (Turkish)', jobTitleEn: 'Job title', company: 'Company', phone: 'Phone', phone2: 'Second phone', email: 'Email', website: 'Website', address: 'Address', reset: 'Restore card details',
  bleed: 'Show bleed area', overflow: 'The text does not fit this design. Shorten it or choose another design.', missing: (chars) => `These characters are not in the typeface and will not print: ${chars}`,
  pdf: 'Download PDF', pdfHint: 'For print shops. 85 × 55 mm with 3 mm bleed and crop marks. Text is outlined and black uses the K channel only. The company colour is RGB, so ask the printer for a CMYK colour proof.', svg: 'SVG', svgHint: 'For editing in a design program.', preparing: 'Preparing', failed: 'The file could not be prepared. Try again.', otherLanguage: 'Türkçe', size: 'Actual size: 85 × 55 mm',
}

export const printMessages: Record<Locale, typeof tr> = { tr, en }
