import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL tanımlı değil. .env.example dosyasını .env olarak kopyalayın.')

export const pool = new Pool({ connectionString: url, max: 5 })
export const db = drizzle(pool, { schema })
