import { BLEED, H, type Picture } from './designs'
import ext400 from './fonts/source-sans-3-latin-ext-400.ttf?url'
import ext600 from './fonts/source-sans-3-latin-ext-600.ttf?url'
import ext700 from './fonts/source-sans-3-latin-ext-700.ttf?url'
import latin400 from './fonts/source-sans-3-latin-400.ttf?url'
import latin600 from './fonts/source-sans-3-latin-600.ttf?url'
import latin700 from './fonts/source-sans-3-latin-700.ttf?url'
import { createTypesetter } from './type'

async function font(url: string) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Yazı tipi yüklenemedi: ${res.status}`)
  // CommonJS olduğu için sunucu dosyasına statik giremez, yalnızca tarayıcıda gerektiğinde yüklenir.
  const { parse } = await import('opentype.js')
  return parse(await res.arrayBuffer())
}
const pair = (latin: string, ext: string) => Promise.all([font(latin), font(ext)])

export async function loadTypesetter() {
  const [a, b, c] = await Promise.all([pair(latin400, ext400), pair(latin600, ext600), pair(latin700, ext700)])
  return createTypesetter({ 400: a, 600: b, 700: c })
}

async function open(src: string) {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

export async function loadLogo(src: string): Promise<Picture> {
  const img = await open(src)
  return { src, width: img.naturalWidth, height: img.naturalHeight }
}

/** Kare fotoğrafı portre tasarımının taşma paylı dikey alanına kırpar. */
export async function loadPortrait(src: string): Promise<Picture> {
  const img = await open(src)
  const ratio = (30 + BLEED) / (H + BLEED * 2)
  const height = img.naturalHeight
  const width = Math.min(img.naturalWidth, Math.round(height * ratio))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - width) / 2, 0, width, height, 0, 0, width, height)
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), 'image/jpeg', 0.95))
  return { src: URL.createObjectURL(blob), width, height }
}
