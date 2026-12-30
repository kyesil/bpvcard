import type { Locale } from './index'

const tr = {
  metaTitle: 'Dijital kartvizit ve QR kodlu kartvizit oluşturma | bpv.tr',
  metaDescription: 'Dijital kartvizitinizi hazırlayın, tek link ve QR koduyla paylaşın. Karşınızdaki kişi sizi fotoğrafınızla rehberine kaydeder. Basılı kartvizit dosyası da hazır gelir.',
  signIn: 'Giriş yap', signUp: 'Ücretsiz hesap aç', panel: 'Panel', otherLanguage: 'English',
  title: 'Dijital kartvizitinizi tek linkle paylaşın', lead: 'Linki açan veya QR kodunu okutan kişi sizi rehberine kaydeder, uygulama indirmesi gerekmez. Bütün ekibinizin kartını tek yerden yönetirsiniz.',
  tryIt: 'Kartın üzerine kendi bilgilerinizi yazın', name: 'Ad soyad', jobTitle: 'Ünvan', company: 'Şirket', color: 'Kart rengi', otherColor: 'Başka renk', tryNote: 'Yazdıklarınız kaydedilmez, bu sayfadan dışarı çıkmaz.',
  sample: { name: 'Derya Başaran', title: 'Satış Müdürü', company: 'Tınıkat Akustik', email: 'derya.basaran@tinikat.com.tr', website: 'tinikat.com.tr', address: 'Mekikçiler Cad. No: 24, Arnavutköy, İstanbul', note: 'Fuarda 3. salonda, B24 numaralı stanttayım.' },
  previewLabel: 'Dijital kart önizlemesi',
  filmTitle: 'Kartınız hazırlanırken ve paylaşılırken', filmText: 'Bilgilerin girilmesi, linkin gönderilmesi, fuarda okutulan QR kodu, basılı kart ve ekip kartlarının güncellenmesi bu filmde.', filmLabel: 'bpv.tr tanıtım filmi', filmPlay: 'Filmi izleyin', shortLabel: 'bpv.tr kısa tanıtım videosu', shortPlay: 'Kısa özet',
  shareTitle: 'Linki gönderdiğinizde kim olduğunuz görünür', shareText: 'WhatsApp, LinkedIn ve benzeri uygulamalarda link; adınız, ünvanınız, şirketiniz ve fotoğrafınızla görünür. QR kodu da aynı linki açar.', message: 'Merhaba, kartvizitim:', shareLabel: 'Mesajdaki link önizlemesi',
  saveTitle: 'Rehbere eksiksiz kaydedilir', saveText: 'Telefon, e-posta, adres, web sitesi, fotoğraf ve not tek seferde iPhone veya Android rehberine geçer.', contactLabel: 'Rehber kaydı', mobile: 'cep', work: 'iş', noteLabel: 'not',
  printTitle: 'Aynı bilgilerle basılı kartvizit', printText: 'Altı tasarımdan birini seçin. 85 × 55 mm PDF dosyası taşma payı ve kesim işaretleriyle iner, matbaaya olduğu gibi gönderilir. Arka yüzdeki QR kodu dijital kartınızı açar.', printLoading: 'Tasarımlar yükleniyor',
  teamTitle: 'Bütün ekibin kartı tek yerden yönetilir',
  team: [
    ['Ortak bilgiler bir kez girilir', 'Şirket adı, telefon, e-posta ve web sitesi organizasyondan gelir. Birini değiştirdiğinizde bütün kartlar güncellenir, basılmış QR kodları çalışmaya devam eder.'],
    ['Şirket dışı e-postalar doğrulanır', 'Kartın e-postası organizasyonun web sitesiyle aynı alan adında değilse, o adrese giden kod girilmeden kart yayınlanmaz.'],
    ['Geçici not kendiliğinden kalkar', 'Fuar standı veya izin tarihleri gibi bir not ekleyin, son gününü seçin. O günden sonra kartta görünmez.'],
    ['Yönetimi paylaşırsınız', 'E-postayla davet ettiğiniz kişiler yönetici olarak kart ekler ve düzenler. Birden fazla organizasyonunuz olabilir.'],
  ],
  faqTitle: 'Sık sorulan sorular',
  faq: [
    ['Dijital kartvizit nedir?', 'Dijital kartvizit, iletişim bilgilerinizin yer aldığı ve linkle açılan bir web sayfasıdır. bpv.tr kartını açan kişi sizi arayabilir, WhatsApp’tan yazabilir, e-posta gönderebilir ve bilgilerinizi rehberine kaydedebilir.'],
    ['bpv.tr ücretli mi?', 'bpv.tr şu anda ücretsizdir. İleride ücretli paketler eklenebilir.'],
    ['Karşımdaki kişinin uygulama indirmesi gerekir mi?', 'Hayır. Kart telefonun tarayıcısında açılır. “Rehbere kaydet” düğmesi iPhone ve Android’in desteklediği vCard dosyasını verir.'],
    ['Kartvizitimi bastırdıktan sonra bilgilerim değişirse ne olur?', 'QR kodu ve link aynı kalır. Bilgilerinizi panelden değiştirdiğinizde, eski karttaki QR kodunu okutan kişi de yeni bilgileri görür.'],
    ['QR kodunda şirket logosu olur mu?', 'Evet. Dijital kartın altındaki QR kodunun ortasında şirket logonuz, altında adınız ve şirketiniz yer alır. QR kodunu SVG olarak indirebilirsiniz.'],
    ['Kartım neden doğrulama bekliyor?', 'E-posta adresi organizasyonun web sitesiyle aynı alan adında değilse o adrese 8 haneli bir kod gönderilir. Kart, kod girildikten sonra yayınlanır. 30 gün içinde doğrulanmayan kart silinir.'],
    ['Kart sayfam Google’da çıkar mı?', 'Hayır. Kart sayfaları arama motorlarına kapalıdır. Kartınızı yalnızca linki veya QR kodu olan kişiler açar.'],
    ['Kart hangi dillerde görünür?', 'Kart, ziyaretçinin telefon diline göre Türkçe veya İngilizce açılır. Ünvanınızı iki dilde de girebilirsiniz.'],
  ],
  ctaTitle: 'Kartınızı birkaç dakikada hazırlayın', ctaText: 'Hesabınızı e-posta adresinizle açın, bilgilerinizi girin, linkinizi paylaşın.', privacy: 'Gizlilik', footer: 'Dijital ve basılı kartvizit',
}

const en: typeof tr = {
  metaTitle: 'Digital business cards with a link and QR code | bpv.tr',
  metaDescription: 'Create your digital business card and share it with one link and a QR code. People save you to their contacts, photo included. A print-ready card comes with it.',
  signIn: 'Sign in', signUp: 'Create a free account', panel: 'Panel', otherLanguage: 'Türkçe',
  title: 'Share your digital business card with one link', lead: 'Whoever opens the link or scans the QR code saves you to their contacts, with no app to install. Manage your whole team’s cards in one place.',
  tryIt: 'Type your own details on the card', name: 'Full name', jobTitle: 'Job title', company: 'Company', color: 'Card colour', otherColor: 'Another colour', tryNote: 'What you type is not saved and never leaves this page.',
  sample: { name: 'Derya Başaran', title: 'Sales Manager', company: 'Tınıkat Acoustics', email: 'derya.basaran@tinikat.com.tr', website: 'tinikat.com.tr', address: 'Mekikçiler Cad. No: 24, Arnavutköy, Istanbul', note: 'Meet me at the fair, hall 3, stand B24.' },
  previewLabel: 'Digital card preview',
  filmTitle: 'See a card being made and shared', filmText: 'The film covers entering the details, sending the link, scanning the QR code at a trade fair, printing the card and updating the whole team. On-screen text is in Turkish.', filmLabel: 'bpv.tr product film', filmPlay: 'Watch the film', shortLabel: 'bpv.tr short product video', shortPlay: 'Short version',
  shareTitle: 'Your link shows who you are', shareText: 'In WhatsApp, LinkedIn and similar apps, the link appears with your name, title, company and photo. The QR code opens the same link.', message: 'Hello, here is my card:', shareLabel: 'Link preview in a message',
  saveTitle: 'Saved to contacts in full', saveText: 'Phone, email, address, website, photo and note go into iPhone or Android contacts in one step.', contactLabel: 'Contact record', mobile: 'mobile', work: 'work', noteLabel: 'note',
  printTitle: 'A printed card with the same details', printText: 'Choose one of six designs. The 85 × 55 mm PDF comes with bleed and crop marks, ready to send to a print shop. The QR code on the back opens your digital card.', printLoading: 'Loading designs',
  teamTitle: 'Manage your whole team’s cards in one place',
  team: [
    ['Enter shared details once', 'Company name, phone, email and website come from the organisation. Change one and every card is updated, while printed QR codes keep working.'],
    ['Outside email addresses are verified', 'If a card’s email is not on the same domain as the organisation’s website, the card is not published until the code sent to that address is entered.'],
    ['Temporary notes remove themselves', 'Add a note such as a trade fair stand or leave dates and choose its last day. After that day it no longer appears.'],
    ['Share the admin work', 'People you invite by email can add and edit cards as admins. You can have more than one organisation.'],
  ],
  faqTitle: 'Frequently asked questions',
  faq: [
    ['What is a digital business card?', 'A digital business card is a web page with your contact details that opens from a link. Anyone who opens a bpv.tr card can call you, write on WhatsApp, send an email and save your details to their contacts.'],
    ['Is bpv.tr free?', 'bpv.tr is currently free. Paid plans may be added later.'],
    ['Does the other person need an app?', 'No. The card opens in the phone’s browser. The “Save to contacts” button provides a vCard file, which iPhone and Android both support.'],
    ['What if my details change after I print my cards?', 'The QR code and link stay the same. Once you update your details in the panel, anyone who scans an old card sees the new details.'],
    ['Can the QR code include our logo?', 'Yes. The QR code at the bottom of the digital card has your company logo in its centre, with your name and company below. You can download the QR code as an SVG.'],
    ['Why is my card awaiting verification?', 'If the email address is not on the same domain as the organisation’s website, an 8-digit code is sent to it. The card is published once the code is entered. Cards not verified within 30 days are deleted.'],
    ['Will my card page appear on Google?', 'No. Card pages are closed to search engines. Only people with the link or QR code can open your card.'],
    ['Which languages does the card support?', 'The card opens in Turkish or English depending on the visitor’s phone language. You can enter your job title in both.'],
  ],
  ctaTitle: 'Your card is ready in a few minutes', ctaText: 'Open an account with your email address, enter your details and share your link.', privacy: 'Privacy', footer: 'Digital and printed business cards',
}

export const homeMessages: Record<Locale, typeof tr> = { tr, en }
