import { Logo } from '../brand'
import type { Locale } from '../i18n'

// Hukuki inceleme görmemiş taslaktır. Veri sorumlusu bilgisi ortam değişkenlerinden gelir.
const content = {
  tr: {
    title: 'Gizlilik ve kişisel verilerin korunması', draft: 'Bu metin taslaktır, hukuki incelemeden geçmemiştir.', controller: 'Veri sorumlusu', missing: 'Yayından önce eklenecek.', contact: 'Başvuru adresi',
    sections: [
      ['Hangi veriler işlenir', ['Hesap açan kişinin adı, e-posta adresi ve şifresinin özeti. Şifrenin kendisi saklanmaz.', 'Yöneticilerin kartlara girdiği bilgiler: ad, ünvan, şirket, telefon, e-posta, adres, fotoğraf, not ve eklenen diğer alanlar.', 'Oturum güvenliği için IP adresi ve tarayıcı bilgisi.']],
      ['Neden işlenir', ['Hesabı açmak ve güvenliğini sağlamak.', 'Kartı yayınlamak, linkini kart sahibine göndermek ve e-posta adresini doğrulamak.', 'Yayındaki kart, linki veya QR kodu olan herkese açıktır. Arama motorlarına kapalıdır.']],
      ['Kimlerle paylaşılır', ['Site barındırma ve görsel saklama: Vercel. Veritabanı: Neon. E-posta gönderimi: Resend. Bu hizmetler yurt dışında veri işleyebilir.', 'Veriler reklam amacıyla kullanılmaz ve satılmaz.']],
      ['Ne kadar saklanır', ['Kart silindiğinde bilgileri ve fotoğrafı da silinir.', '30 gün içinde doğrulanmayan kartlar kendiliğinden silinir.', 'Organizasyon silindiğinde bütün kartları silinir.']],
      ['Çerezler', ['Yalnızca oturum ve dil tercihi için zorunlu çerezler kullanılır. İzleme veya reklam çerezi yoktur.']],
      ['Haklarınız', ['KVKK’nın 11. maddesi uyarınca verilerinize erişmeyi, düzeltilmesini veya silinmesini isteyebilirsiniz. Adınıza açılmış bir kartın kaldırılmasını da isteyebilirsiniz.']],
    ],
  },
  en: {
    title: 'Privacy and personal data', draft: 'This text is a draft and has not had a legal review.', controller: 'Data controller', missing: 'To be added before launch.', contact: 'Contact',
    sections: [
      ['What we process', ['The account holder’s name, email address and a hash of the password. The password itself is not stored.', 'Details admins enter on cards: name, title, company, phone, email, address, photo, notes and any extra fields.', 'IP address and browser details, for session security.']],
      ['Why we process it', ['To open the account and keep it secure.', 'To publish the card, send its link to the card holder and verify the email address.', 'A published card is open to anyone with its link or QR code. It is closed to search engines.']],
      ['Who it is shared with', ['Hosting and image storage: Vercel. Database: Neon. Email delivery: Resend. These services may process data outside Türkiye.', 'Data is not used for advertising and is not sold.']],
      ['How long it is kept', ['When a card is deleted, its details and photo are deleted too.', 'Cards not verified within 30 days are deleted automatically.', 'Deleting an organisation deletes all of its cards.']],
      ['Cookies', ['Only essential cookies are used, for the session and language choice. There are no tracking or advertising cookies.']],
      ['Your rights', ['Under article 11 of the Turkish data protection law (KVKK) you can ask to access, correct or delete your data. You can also ask for a card created in your name to be removed.']],
    ],
  },
} satisfies Record<Locale, unknown>

export function PrivacyPage({ locale, controller, contact }: { locale: Locale; controller?: string; contact?: string }) {
  const t = content[locale]
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 md:py-16">
      <a href={locale === 'tr' ? '/' : '/en'} className="inline-block rounded-md"><Logo className="h-9" /></a>
      <h1 className="mt-10 text-4xl leading-tight font-bold tracking-tight">{t.title}</h1>
      <p className="mt-4 rounded-xl bg-hover px-4 py-3 font-medium">{t.draft}</p>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-lg"><dt className="text-muted">{t.controller}</dt><dd>{controller || t.missing}</dd><dt className="text-muted">{t.contact}</dt><dd>{contact || t.missing}</dd></dl>
      {t.sections.map(([heading, items]) => (
        <section key={heading as string} className="mt-10"><h2 className="text-2xl font-semibold">{heading}</h2>{(items as string[]).map((item) => <p key={item} className="mt-3 text-lg">{item}</p>)}</section>
      ))}
    </main>
  )
}
