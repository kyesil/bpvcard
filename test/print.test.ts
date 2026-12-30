import opentype from 'opentype.js'
import { readFileSync } from 'node:fs'
import { PDFDocument } from 'pdf-lib'
import { describe, expect, test } from 'vitest'
import { DESIGNS, drawFront, drawQrBack, H, W, type Design, type Shape } from '../src/print/designs'
import { createPdf } from '../src/print/pdf'
import { createTypesetter, WEIGHTS, type Weight } from '../src/print/type'

const load = (subset: string, weight: number) => {
  const file = readFileSync(`src/print/fonts/source-sans-3-${subset}-${weight}.ttf`)
  return opentype.parse(new Uint8Array(file).buffer)
}
const type = createTypesetter(Object.fromEntries(WEIGHTS.map((w) => [w, [load('latin', w), load('latin-ext', w)]])) as Record<Weight, opentype.Font[]>)
const content = {
  name: 'Işıl Çağrı Güneş', title: 'Satış Müdürü', company: 'Tınıkat Akustik', lines: ['+90 570 246 83 71', '+90 212 046 81 35', 'isil.gunes@tinikat.com.tr', 'tinikat.com.tr'],
  address: 'Ömerli Mah. Mekikçiler Cad. No: 24, 34555 Arnavutköy, İstanbul, Türkiye', color: '#006B65', url: 'https://bpv.tr/q/q7Mx2Kp9', logo: null, portrait: null, qr: false,
}
const designs = Object.keys(DESIGNS) as Design[]

/** Yazı ve QR yollarının sınırları. */
function bounds(shape: Extract<Shape, { kind: 'path' }>) {
  if (shape.scale) return null
  const xs: number[] = []
  const ys: number[] = []
  for (const command of shape.d.matchAll(/[MLQC]([^MLQCZ]+)/g)) command[1]!.trim().split(' ').map(Number).forEach((n, i) => (i % 2 ? ys : xs).push(n))
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
}

describe('basılı kart', () => {
  test.each(designs)('%s: bütün yazılar güvenli alanda kalır', (design) => {
    for (const qr of [false, true]) {
      const { shapes, fits } = drawFront(design, { ...content, qr: qr && DESIGNS[design].qr }, type)
      expect(fits).toBe(true)
      for (const s of shapes) {
        const b = s.kind === 'path' && bounds(s)
        if (!b) continue
        expect(b.left).toBeGreaterThan(3)
        expect(b.right).toBeLessThan(W - 5)
        expect(b.top).toBeGreaterThan(5)
        expect(b.bottom).toBeLessThan(H - 5)
      }
    }
  })
  test('Türkçe harflerin hepsi yazı tipinde var, olmayan harf bildirilir', () => {
    type.missing.clear()
    type.width('ığüşöçİĞÜŞÖÇâîû€@&', 700, 3)
    expect([...type.missing]).toEqual([])
    type.width('Ω', 400, 3)
    expect([...type.missing]).toEqual(['Ω'])
    type.missing.clear()
  })
  test('uzun ad ve ünvan sığar, en dar tasarım olan Portre sığmadığını bildirir', () => {
    const long = { ...content, name: 'Prof. Dr. Ayşe Nur Büyükçağlayangil Karaosmanoğlu', title: 'Araştırma ve Ürün Geliştirme Direktörü', logo: { src: '', width: 420, height: 120 } }
    expect(designs.filter((d) => !drawFront(d, long, type).fits)).toEqual(['portrait'])
  })
  test('QR kodu logonun yerini alınca şirket adı kaybolmaz', () => {
    const paths = (company: string) => drawFront('reverse', { ...content, company, qr: true }, type).shapes.length
    expect(paths('Tınıkat')).toBeGreaterThan(paths(''))
  })
  test('sığmayan metin sessizce taşmaz', () => {
    expect(drawFront('split', { ...content, name: 'Uzunisim '.repeat(24) }, type).fits).toBe(false)
  })
  test('PDF iki sayfadır, kesim ve taşma kutuları doğru ölçüdedir', async () => {
    const pdf = await PDFDocument.load(await createPdf([drawFront('split', content, type).shapes, drawQrBack('split', content, type).shapes], 'Test'))
    expect(pdf.getPageCount()).toBe(2)
    const mm = (pt: number) => Math.round((pt * 25.4) / 72 * 10) / 10
    const { width, height } = pdf.getPage(0).getTrimBox()
    const bleed = pdf.getPage(0).getBleedBox()
    expect([mm(width), mm(height), mm(bleed.width), mm(bleed.height)]).toEqual([85, 55, 91, 61])
  })
})
