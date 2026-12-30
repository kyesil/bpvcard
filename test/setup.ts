import { cpSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Testler kayıt oluşturur ve günlük temizliği çalıştırır, canlı veritabanında çalışmamalı.
if (!['127.0.0.1', 'localhost'].includes(new URL(process.env.DATABASE_URL!).hostname)) throw new Error('Testler yalnızca yerel veritabanında çalışır.')

process.env.MAIL_DIR = mkdtempSync(join(tmpdir(), 'bpv-mail-'))
const uploads = mkdtempSync(join(tmpdir(), 'bpv-gorsel-'))
for (const name of ['tinikat-logo.png', 'tinikat-derya.jpg']) cpSync(join(process.env.UPLOAD_DIR!, name), join(uploads, name))
process.env.UPLOAD_DIR = uploads
process.env.CRON_SECRET = 'test-cron'
delete process.env.RESEND_API_KEY
