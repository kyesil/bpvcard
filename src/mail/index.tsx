import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Resend } from 'resend'
import type { Locale } from '../i18n'
import { appUrl } from '../server/env'

/** Maili gönderir. RESEND_API_KEY yoksa MAIL_DIR klasörüne .html olarak yazar. */
async function send(to: string, subject: string, html: string, text: string) {
  if (process.env.RESEND_API_KEY) {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({ from: process.env.MAIL_FROM ?? 'bpv.tr <kart@bpv.tr>', to, subject, html, text })
    if (error) throw new Error(`Mail gönderilemedi: ${error.name}`)
    return
  }
  if (!process.env.MAIL_DIR) throw new Error('RESEND_API_KEY veya MAIL_DIR tanımlı olmalı.')
  await mkdir(process.env.MAIL_DIR, { recursive: true })
  const name = `${Date.now()}-${to.replace(/[^a-z0-9.@-]/gi, '_')}.html`
  await writeFile(join(process.env.MAIL_DIR, name), `<!-- ${subject.replace(/--/g, '')} -->\n${html}`)
}

function template({ locale, title, lines, action, code }: { locale: Locale; title: string; lines: string[]; action?: { label: string; url: string }; code?: string }) {
  const font = "'Source Sans 3','Segoe UI',Helvetica,Arial,sans-serif"
  const p = (children: ReactNode, key: string | number) => <p key={key} style={{ margin: '0 0 16px', fontSize: 16, lineHeight: '24px' }}>{children}</p>
  const html = renderToStaticMarkup(
    <html lang={locale}>
      <body style={{ margin: 0, padding: '32px 16px', background: '#f4f7f8', color: '#102f38', fontFamily: font }}>
        <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}>
          <tbody><tr><td align="center">
            <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ maxWidth: 520, background: '#ffffff', borderRadius: 12 }}>
              <tbody><tr><td style={{ padding: 32 }}>
                <img src={`${appUrl()}/logo-mail.png`} alt="bpv" width={77} height={36} style={{ display: 'block', marginBottom: 28 }} />
                <h1 style={{ margin: '0 0 16px', fontSize: 24, lineHeight: '30px' }}>{title}</h1>
                {lines.map(p)}
                {code && <p style={{ margin: '0 0 24px', fontSize: 32, lineHeight: '40px', fontWeight: 700, letterSpacing: 2 }}>{code.slice(0, 4)} {code.slice(4)}</p>}
                {action && (
                  <>
                    <a href={action.url} style={{ display: 'inline-block', padding: '14px 24px', background: '#102f38', color: '#ffffff', borderRadius: 10, fontSize: 16, fontWeight: 600, textDecoration: 'none' }}>{action.label}</a>
                    <p style={{ margin: '20px 0 0', fontSize: 14, lineHeight: '20px', color: '#50646b', wordBreak: 'break-all' }}>{action.url}</p>
                  </>
                )}
              </td></tr></tbody>
            </table>
          </td></tr></tbody>
        </table>
      </body>
    </html>,
  )
  const text = [title, ...lines, code, action?.url].filter(Boolean).join('\n\n')
  return [`<!doctype html>${html}`, text] as const
}

const ignore = { tr: 'Bu isteği siz yapmadıysanız bu maili yok sayabilirsiniz.', en: 'If you did not request this, you can ignore this email.' }

export function sendAccountVerification(to: string, locale: Locale, url: string) {
  const tr = locale === 'tr'
  return send(to, tr ? 'E-posta adresinizi doğrulayın' : 'Verify your email address', ...template({
    locale, title: tr ? 'Hesabınızı açmak için adresinizi doğrulayın' : 'Verify your address to open your account',
    lines: [ignore[locale]], action: { label: tr ? 'Adresimi doğrula' : 'Verify my address', url },
  }))
}

export function sendPasswordReset(to: string, locale: Locale, url: string) {
  const tr = locale === 'tr'
  return send(to, tr ? 'Şifrenizi yenileyin' : 'Reset your password', ...template({
    locale, title: tr ? 'Yeni şifre belirleyin' : 'Set a new password',
    lines: [tr ? 'Link 1 saat geçerlidir.' : 'The link is valid for 1 hour.', ignore[locale]], action: { label: tr ? 'Şifremi yenile' : 'Reset my password', url },
  }))
}

export function sendInvitation(to: string, locale: Locale, organization: string, inviter: string, url: string) {
  const tr = locale === 'tr'
  return send(to, tr ? `${organization} organizasyonuna davet edildiniz` : `You are invited to ${organization}`, ...template({
    locale, title: tr ? `${organization} kartlarını birlikte yönetin` : `Manage ${organization} cards together`,
    lines: [
      tr ? `${inviter} sizi bpv.tr üzerinde ${organization} organizasyonuna yönetici olarak davet etti.` : `${inviter} invited you to ${organization} on bpv.tr as an admin.`,
      tr ? 'Davet 7 gün geçerlidir ve yalnızca bu e-posta adresiyle kabul edilebilir.' : 'The invitation is valid for 7 days and can only be accepted with this email address.',
    ], action: { label: tr ? 'Daveti aç' : 'Open invitation', url },
  }))
}

export function sendCardVerification(to: string, locale: Locale, name: string, organization: string, code: string, url: string) {
  const tr = locale === 'tr'
  return send(to, tr ? `Kartvizit doğrulama kodu: ${code.slice(0, 4)} ${code.slice(4)}` : `Card verification code: ${code.slice(0, 4)} ${code.slice(4)}`, ...template({
    locale, title: tr ? 'Dijital kartvizitinizi doğrulayın' : 'Verify your digital business card', code,
    lines: [
      tr ? `${organization}, ${name} adına bu e-posta adresiyle bir dijital kartvizit oluşturdu. Kart, siz doğruladıktan sonra yayınlanır.` : `${organization} created a digital business card for ${name} with this email address. It goes live after you verify it.`,
      tr ? 'Aşağıdaki düğmeyle doğrulayın veya kodu kartı oluşturan kişiye iletin. Kod 24 saat geçerlidir.' : 'Verify with the button below or pass the code to the person who created the card. The code is valid for 24 hours.',
      tr ? 'Bu kartı tanımıyorsanız bir şey yapmanız gerekmez, kart 30 gün içinde silinir.' : 'If you do not recognise this card, do nothing. It is deleted within 30 days.',
    ], action: { label: tr ? 'Kartımı doğrula' : 'Verify my card', url },
  }))
}

export function sendCardLink(to: string, locale: Locale, name: string, organization: string, url: string) {
  const tr = locale === 'tr'
  return send(to, tr ? 'Dijital kartvizitiniz hazır' : 'Your digital business card is ready', ...template({
    locale, title: tr ? `${name}, kartınız yayında` : `${name}, your card is live`,
    lines: [tr ? `${organization} sizin için bir dijital kartvizit oluşturdu. Linki paylaşın veya sayfanın altındaki QR kodunu okutun.` : `${organization} created a digital business card for you. Share the link or show the QR code at the bottom of the page.`],
    action: { label: tr ? 'Kartımı aç' : 'Open my card', url },
  }))
}
