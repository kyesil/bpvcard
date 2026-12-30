import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { db } from '../db'
import * as schema from '../db/schema'
import type { Locale } from '../i18n'
import { sendAccountVerification, sendPasswordReset } from '../mail'
import { appUrl } from './env'

const localeOf = (user: object): Locale => ('locale' in user && user.locale === 'en' ? 'en' : 'tr')

if (!process.env.BETTER_AUTH_SECRET) throw new Error('BETTER_AUTH_SECRET tanımlı değil.')

export const auth = betterAuth({
  appName: 'bpv.tr',
  baseURL: appUrl(),
  basePath: '/api/auth',
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  user: { additionalFields: { locale: { type: ['tr', 'en'], required: false, defaultValue: 'tr' } } },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 3600,
    sendResetPassword: ({ user, url }) => sendPasswordReset(user.email, localeOf(user), url),
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: ({ user, url }) => sendAccountVerification(user.email, localeOf(user), url),
  },
  rateLimit: { enabled: process.env.NODE_ENV === 'production', storage: 'database' },
  advanced: { ipAddress: { ipAddressHeaders: ['x-vercel-forwarded-for', 'x-forwarded-for'] } },
})
