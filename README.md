# bpv.tr

Dijital kartvizit portalı. React, Hono, Drizzle ORM, PostgreSQL. Vercel ve Neon üzerinde yayınlanmak üzere tasarlandı.

## Yerelde çalıştırma

Node 22+ ve Docker gerekir. Veritabanı dosyaları reponun dışında, üst klasördeki `data/` altındadır.

```sh
docker compose -f ../docker-compose.yml up -d --wait
npm install
cp .env.example .env
npm run db:migrate
npm run db:seed      # hayali şirket ve kartlar, yalnızca yerel veritabanına
npm run dev          # http://localhost:5173
```

Hazır kart: `/q/q7Mx2Kp9`, basılı hali: `/q/q7Mx2Kp9/basim`, panel: `/panel`. Yerelde mailler gönderilmez, `../data/mail` klasörüne HTML olarak yazılır.

## Komutlar

| Komut | İş |
|---|---|
| `npm test` | Testler (veritabanı ve yerel veri gerekir) |
| `npm run typecheck` | Tip denetimi |
| `npm run build` | Tarayıcı dosyalarını `public/` altına, sunucuyu kütüphaneleriyle `dist/server.mjs` dosyasına derler |
| `npm run build:vercel` | Derlemeden Vercel'in yayınladığı `.vercel/output` klasörünü hazırlar |
| `npm start` | Derlemeyi 4173 portunda çalıştırır |
| `npm run db:generate` | Şema değişikliğinden geçiş dosyası üretir |
| `npm run db:deploy` | Vercel derlemesinin son adımı: canlı yayında veritabanını günceller, önizlemede atlar |

## Yapı

- `src/db/schema`: tablolar ve bütün tipler (`InferSelectModel`)
- `src/routes.tsx`: sayfalar ve adresler, `src/api`: panel API'si
- `src/vcard`: kısa kod, organizasyondan alma, rehber dosyası, QR
- `src/pages`: sunucuda üretilen sayfalar, `src/home`: anasayfa, `src/panel`: panel uygulaması
- `src/print`: basılı kartvizit tasarımları, SVG ve PDF çıktısı
- `src/i18n`: Türkçe ve İngilizce metinler
- `static`: olduğu gibi sunulan dosyalar. `tanitim*.mp4` anasayfadaki filmlerdir, kaynakları depo dışındaki `film/` projesindedir

## Yayın

Vercel, depoyu `vercel.json` ayarlarıyla derler. Sunucu Frankfurt (`fra1`) bölgesinde çalışır, Neon veritabanı da orada açılmalıdır.

| Ortam değişkeni | Nereden gelir |
|---|---|
| `DATABASE_URL` | Neon'un havuzlu (`-pooler`) bağlantı adresi |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | S3 uyumlu depo. Bucket gizli kalabilir, görselleri uygulama sunar |
| `APP_URL` | `https://bpv.tr` |
| `BETTER_AUTH_SECRET`, `CRON_SECRET` | Birbirinden farklı, rastgele iki değer. Üretme komutu `.env.example` içinde |
| `RESEND_API_KEY`, `MAIL_FROM` | Resend. Gönderen adresin alan adı Resend'de doğrulanmış olmalı |
| `LEGAL_NAME`, `LEGAL_EMAIL` | Gizlilik sayfasındaki veri sorumlusu ve başvuru adresi |

`UPLOAD_DIR` ve `MAIL_DIR` canlıda tanımlanmaz.
