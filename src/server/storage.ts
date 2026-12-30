import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, NoSuchKey, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomId } from '../lib/id'

// Yerelde UPLOAD_DIR klasörü, canlıda S3 uyumlu depo kullanılır (S3_*).
const TYPES = { jpg: 'image/jpeg', png: 'image/png' } as const
const KEY = /^[A-Za-z0-9-]+\.(jpg|png)$/

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024

/** Bucket başka bir projeyle paylaşılırsa günlük temizlik onun dosyalarını görmez. */
const PREFIX = 'bpv/'

function required(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} tanımlı değil. Canlıda S3_* değerleri, yerelde UPLOAD_DIR gerekir.`)
  return value
}

let client: S3Client | undefined
const s3 = () => (client ??= new S3Client({
  region: process.env.S3_REGION || 'auto',
  endpoint: required('S3_ENDPOINT'),
  forcePathStyle: true,
  credentials: { accessKeyId: required('S3_ACCESS_KEY_ID'), secretAccessKey: required('S3_SECRET_ACCESS_KEY') },
  // S3 uyumlu bazı depolar SDK'nın yeni varsayılan sağlama toplamlarını kabul etmez.
  requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
}))
const object = (key: string) => ({ Bucket: required('S3_BUCKET'), Key: PREFIX + key })

/** Dosya türünü uzantıdan değil, içeriğin ilk baytlarından belirler. */
function detect(data: Uint8Array): keyof typeof TYPES | null {
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpg'
  if (Buffer.from(data.subarray(0, 8)).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  return null
}

/** Anahtar organizasyon kimliğiyle başlar, böylece bir organizasyon başkasının görselini silemez. */
export const ownsImage = (organizationId: string, key: string) => KEY.test(key) && key.startsWith(`${organizationId}-`)

export async function saveImage(organizationId: string, data: Uint8Array) {
  const extension = detect(data)
  if (!extension) return null
  const key = `${organizationId}-${randomId(16)}.${extension}`
  if (process.env.UPLOAD_DIR) {
    await mkdir(process.env.UPLOAD_DIR, { recursive: true })
    await writeFile(join(process.env.UPLOAD_DIR, key), data)
  } else {
    await s3().send(new PutObjectCommand({ ...object(key), Body: data, ContentType: TYPES[extension] }))
  }
  return key
}

export async function readImage(key: string | null | undefined) {
  const match = KEY.exec(key ?? '')
  if (!match) return null
  const type = TYPES[match[1] as keyof typeof TYPES]
  if (!process.env.UPLOAD_DIR) {
    try {
      const { Body } = await s3().send(new GetObjectCommand(object(match[0])))
      return Body ? { type, data: Buffer.from(await Body.transformToByteArray()) } : null
    } catch (error) {
      if (error instanceof NoSuchKey) return null
      throw error
    }
  }
  try {
    return { type, data: await readFile(join(process.env.UPLOAD_DIR, match[0])) }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export async function deleteImage(key: string | null) {
  if (!key || !KEY.test(key)) return
  if (process.env.UPLOAD_DIR) await rm(join(process.env.UPLOAD_DIR, key), { force: true })
  else await s3().send(new DeleteObjectCommand(object(key)))
}

/**
 * Formda seçilip kaydedilmeyen veya silinirken hata alan görseller geride kalır. Verilen tarihten
 * eski olup kullanılmayanları siler. Kullanılanlar listeden sonra okunur, arada kaydedilen görsel silinmez.
 */
export async function deleteUnusedImages(before: Date, usedKeys: () => Promise<Set<string>>) {
  const old: string[] = []
  if (process.env.UPLOAD_DIR) {
    for (const key of await readdir(process.env.UPLOAD_DIR).catch(() => [])) {
      if (KEY.test(key) && (await stat(join(process.env.UPLOAD_DIR, key))).mtime < before) old.push(key)
    }
  } else {
    let next: string | undefined
    do {
      const page = await s3().send(new ListObjectsV2Command({ Bucket: required('S3_BUCKET'), Prefix: PREFIX, ContinuationToken: next }))
      for (const { Key = '', LastModified } of page.Contents ?? []) {
        const key = Key.slice(PREFIX.length)
        if (KEY.test(key) && LastModified && LastModified < before) old.push(key)
      }
      next = page.NextContinuationToken
    } while (next)
  }
  const used = await usedKeys()
  for (const key of old.filter((k) => !used.has(k))) await deleteImage(key)
}
