import { readFileSync } from 'node:fs'
import { join } from 'node:path'

type Manifest = Record<string, { file: string; css?: string[]; imports?: string[] }>

export const isDev = process.env.NODE_ENV === 'development'

let manifest: Manifest | undefined
const load = () => (manifest ??= JSON.parse(readFileSync(join(process.cwd(), 'public/manifest.json'), 'utf8')) as Manifest)

/** Kaynak dosyanın adresini verir: geliştirmede Vite'tan, canlıda derleme çıktısından. */
export function assetUrl(source: string) {
  if (isDev) return `/${source}`
  const entry = load()[source]
  if (!entry) throw new Error(`Derleme çıktısında yok: ${source}`)
  return `/${entry.file}`
}
