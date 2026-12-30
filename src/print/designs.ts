import { contrast, inkOn } from '../lib/color'
import { qrPath } from '../vcard/qr'
import type { Typesetter, Weight } from './type'

// Bütün ölçüler milimetredir. Kart 85 x 55 mm, taşma payı 3 mm, güvenli kenar 6 mm.
export const W = 85
export const H = 55
export const BLEED = 3
const M = 6
const PT = 0.3528
const BLACK = '#000000'
const WHITE = '#FFFFFF'
const NBSP = '\u00a0'
/** Sığmayan metinde sırayla denenen [ad, diğer satırlar] ölçekleri. */
const STEPS = [[1, 1], [0.88, 1], [0.76, 1], [0.7, 0.94], [0.65, 0.88], [0.65, 0.82], [0.65, 0.76]] as const

export type Picture = { src: string; width: number; height: number }

export type Shape =
  | { kind: 'rect'; x: number; y: number; width: number; height: number; fill: string; radius?: number }
  | { kind: 'path'; d: string; fill: string; x?: number; y?: number; scale?: number }
  | { kind: 'image'; x: number; y: number; width: number; height: number; image: Picture }

export type Content = {
  name: string
  title: string
  company: string
  /** Telefon, e-posta, web sitesi. Boş satırlar basılmaz. */
  lines: string[]
  address: string
  color: string
  url: string
  logo: Picture | null
  /** Taşma payı dahil 33 x 61 mm oranında kırpılmış fotoğraf. */
  portrait: Picture | null
  /** Ön yüzde QR kodu. */
  qr: boolean
}

type Item = { heading?: boolean; text: string; size: number; weight?: Weight; fill?: string; gap?: number }

function wrap(type: Typesetter, text: string, weight: Weight, size: number, width: number) {
  const lines: string[] = []
  for (const word of text.split(/[ \t\n]+/).filter(Boolean)) {
    const joined = lines.length ? `${lines.at(-1)} ${word}` : word
    if (lines.length && type.width(joined, weight, size) <= width) lines[lines.length - 1] = joined
    else lines.push(word)
  }
  return lines
}

/** Çizim yüzeyi: tasarımlar buraya şekil ekler, sığmayan metin `fits` değerini düşürür. */
function canvas(type: Typesetter) {
  const shapes: Shape[] = []
  let fits = true
  const rect = (x: number, y: number, width: number, height: number, fill: string, radius?: number) => shapes.push({ kind: 'rect', x, y, width, height, fill, radius })

  function measure(items: Item[], width: number, height: number, [heading, scale]: readonly [number, number]) {
    let total = 0
    let ok = true
    const lines = items.filter((i) => i.text.trim()).flatMap((item, index) => {
      const size = item.size * PT * (item.heading ? heading : scale)
      const weight = item.weight ?? 400
      if (index) total += (item.gap ?? 0) * scale
      return wrap(type, item.text, weight, size, width).map((line) => {
        const lineWidth = type.width(line, weight, size)
        if (lineWidth > width + 0.01) ok = false
        const top = total
        total += size * 1.24
        return { line, weight, size, lineWidth, top, fill: item.fill ?? BLACK }
      })
    })
    return { lines, total, ok: ok && total <= height + 0.01 }
  }

  /** Yan yana metin blokları birlikte küçülür, puntoları aynı kalır. Önce ad küçülür (en çok %35), yetmezse diğer satırlar da (en çok %24). */
  function text(blocks: { items: Item[]; x: number; width: number }[], y: number, height: number, { align = 'left', anchor = 'top' }: { align?: 'left' | 'center'; anchor?: 'top' | 'middle' | 'bottom' } = {}) {
    const all = (scale: readonly [number, number]) => blocks.map((b) => ({ ...b, ...measure(b.items, b.width, height, scale) }))
    const measured = STEPS.map(all).find((m) => m.every((b) => b.ok)) ?? all(STEPS.at(-1)!)
    if (!measured.every((b) => b.ok)) fits = false
    for (const { lines, total, x, width } of measured) {
      const start = anchor === 'top' ? y : anchor === 'middle' ? y - total / 2 : y - total
      for (const l of lines) {
        const left = align === 'center' ? x + (width - l.lineWidth) / 2 : x
        shapes.push({ kind: 'path', d: type.path(l.line, l.weight, l.size, left, start + l.top + l.size * 0.94), fill: l.fill })
      }
    }
  }

  /** Logo, yoksa şirket adı. Renkli zeminde logo beyaz plakaya oturur. */
  function brand(c: Content, x: number, y: number, width: number, height: number, { ground = WHITE, align = 'left' }: { ground?: string; align?: 'left' | 'center' | 'right' } = {}) {
    if (!c.logo) {
      text([{ items: [{ text: c.company, size: 11, weight: 600, fill: ground === WHITE ? BLACK : inkOn(ground) }], x, width }], y, height, { align: align === 'center' ? 'center' : 'left' })
      return
    }
    const pad = ground === WHITE ? 0 : 2
    const scale = Math.min((width - pad * 2) / c.logo.width, (height - pad * 2) / c.logo.height)
    const [w, h] = [c.logo.width * scale, c.logo.height * scale]
    const left = x + (align === 'left' ? 0 : (width - w - pad * 2) / (align === 'center' ? 2 : 1))
    if (pad) rect(left, y, w + pad * 2, h + pad * 2, WHITE, 1)
    shapes.push({ kind: 'image', x: left + pad, y: y + pad, width: w, height: h, image: c.logo })
  }

  /** QR kodu her zaman beyaz zeminde siyahtır, çevresinde 4 modüllük boşluk kalır. */
  function qr(url: string, x: number, y: number, size: number, ground = WHITE) {
    const code = qrPath(url, 'M')
    const module = size / code.size
    if (ground !== WHITE) rect(x - module * 4, y - module * 4, size + module * 8, size + module * 8, WHITE, 1)
    shapes.push({ kind: 'path', d: code.path, fill: BLACK, x, y, scale: module })
  }

  const image = (picture: Picture, x: number, y: number, width: number, height: number) => shapes.push({ kind: 'image', x, y, width, height, image: picture })

  return { rect, text, brand, qr, image, done: () => ({ shapes, fits }) }
}

type Canvas = ReturnType<typeof canvas>

const person = (c: Content, size: number, fill = BLACK, accent = fill, company = !!c.logo): Item[] => [
  { text: c.name, size, weight: 700, fill, heading: true },
  { text: c.title, size: 9, fill: accent, weight: 600, gap: 0.6 },
  // Logo yoksa şirket adı zaten logonun yerinde yazar.
  { text: company ? c.company : '', size: 8.5, fill, gap: 0.3 },
]
/** Telefon gibi satırlar ortasından bölünmez, adres bölünebilir. */
const contact = (c: Content, fill = BLACK): Item[] => c.lines.map((text) => ({ text: text.replaceAll(' ', NBSP), size: 8, fill, gap: 0.2 }))
const address = (c: Content, fill = BLACK): Item[] => [{ text: c.address, size: 8, fill, gap: 0.2 }]
/** Solda telefon, e-posta ve web sitesi, sağda adres. */
const columns = (c: Content, fill = BLACK) =>
  c.address ? [{ items: contact(c, fill), x: M, width: 38 }, { items: address(c, fill), x: M + 41, width: 32 }] : [{ items: contact(c, fill), x: M, width: W - M * 2 }]
/** Beyaz üzerinde okunuyorsa şirket rengi, yoksa siyah. */
const accentOf = (color: string) => (contrast(color, WHITE) >= 4.5 ? color : BLACK)

function letterhead(k: Canvas, c: Content) {
  k.brand(c, M, M, c.qr ? 46 : 50, 10)
  if (c.qr) k.qr(c.url, W - M - 18, M, 18)
  k.text([{ items: person(c, 15, BLACK, accentOf(c.color)), x: M, width: c.qr ? 50 : W - M * 2 }], 33.6, 16.4, { anchor: 'bottom' })
  k.rect(M, 35.4, W - M * 2, 0.35, c.color)
  k.text(columns(c), 37.4, 12)
}

function split(k: Canvas, c: Content) {
  const panel = 31
  k.rect(-BLEED, -BLEED, panel + BLEED, H + BLEED * 2, c.color)
  k.brand(c, 4, M, panel - 8, 16, { ground: c.color })
  if (c.qr) k.qr(c.url, (panel - 18) / 2, H - M - 20.5, 18, c.color)
  const [x, width] = [panel + 5, W - panel - 5 - M]
  k.text([{ items: person(c, 14, BLACK, accentOf(c.color)), x, width }], M - 0.6, 20)
  k.text([{ items: [...contact(c), ...address(c)], x, width }], H - M, 21, { anchor: 'bottom' })
}

function centre(k: Canvas, c: Content) {
  // İlk iki satır (telefonlar veya telefon ile e-posta) yan yana durur.
  const [first = '', second = '', ...rest] = c.lines
  const lines = [[first, second].filter(Boolean).join(NBSP.repeat(4)), ...rest]
  k.brand(c, 15, M, W - 30, 10, { align: 'center' })
  k.text([{ items: person(c, 15, BLACK, accentOf(c.color)), x: M, width: W - M * 2 }], 25.8, 16, { align: 'center', anchor: 'middle' })
  k.text([{ items: [...contact({ ...c, lines }), ...address(c)], x: M, width: W - M * 2 }], H - M, 14, { align: 'center', anchor: 'bottom' })
}

function baseline(k: Canvas, c: Content) {
  const top = 34.5
  k.rect(-BLEED, top, W + BLEED * 2, H - top + BLEED, c.color)
  if (c.qr) k.qr(c.url, W - M - 18, M, 18)
  k.brand(c, M, M, 46, 9)
  k.text([{ items: person(c, 17), x: M, width: c.qr ? 50 : W - M * 2 }], top - 2.5, 17, { anchor: 'bottom' })
  k.text(columns(c, inkOn(c.color)), top + 3, 12)
}

function portrait(k: Canvas, c: Content) {
  const edge = 30
  if (c.portrait) k.image(c.portrait, -BLEED, -BLEED, edge + BLEED, H + BLEED * 2)
  const [x, width] = [edge + 5, W - edge - 5 - M]
  k.brand(c, x, M, width, 8)
  k.text([{ items: person(c, 13.5, BLACK, accentOf(c.color)), x, width }], 15.4, 16.4)
  k.text([{ items: [...contact(c), ...address(c)], x, width }], H - M, 17, { anchor: 'bottom' })
}

function reverse(k: Canvas, c: Content) {
  const ink = inkOn(c.color)
  // QR kodu logonun yerini alınca şirket adı kişinin altında yazar.
  k.rect(-BLEED, -BLEED, W + BLEED * 2, H + BLEED * 2, c.color)
  k.text([{ items: person(c, 18, ink, ink, c.qr || !!c.logo), x: M, width: W - M * 2 }], M - 0.8, 21)
  if (c.qr) k.qr(c.url, W - M - 20.2, H - M - 20.2, 18, c.color)
  else k.brand(c, W - M - 28, H - M - 13, 28, 13, { ground: c.color, align: 'right' })
  k.text([{ items: [...contact(c, ink), ...address(c, ink)], x: M, width: c.qr ? 46 : 42 }], H - M, 21, { anchor: 'bottom' })
}

export const DESIGNS = {
  letterhead: { draw: letterhead, qr: true },
  split: { draw: split, qr: true },
  centre: { draw: centre, qr: false },
  baseline: { draw: baseline, qr: true },
  portrait: { draw: portrait, qr: false },
  reverse: { draw: reverse, qr: true },
}
export type Design = keyof typeof DESIGNS

export function drawFront(design: Design, content: Content, type: Typesetter) {
  const k = canvas(type)
  DESIGNS[design].draw(k, content)
  return k.done()
}

/** Logo ve QR kodlu arka yüz. Ön yüzü tümüyle renkli olan tasarımda zemin beyazdır. */
export function drawQrBack(design: Design, c: Content, type: Typesetter) {
  const k = canvas(type)
  const ground = design === 'reverse' ? WHITE : c.color
  if (ground !== WHITE) k.rect(-BLEED, -BLEED, W + BLEED * 2, H + BLEED * 2, ground)
  const size = 26
  const x = W - M - 5 - size
  k.brand(c, M, c.logo ? 19.5 : 23, 34, 16, { ground })
  k.qr(c.url, x, 10.5, size, ground)
  k.text([{ items: [{ text: c.url.replace(/^https?:\/\//, ''), size: 7.5, weight: 600, fill: ground === WHITE ? BLACK : inkOn(ground) }], x: x - 7, width: size + 14 }], 43.5, 5, { align: 'center' })
  return k.done()
}
