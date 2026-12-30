import { clip, cmyk, endPath, PDFDocument, popGraphicsState, pushGraphicsState, rectangle, rgb, type PDFImage, type PDFPage } from 'pdf-lib'
import { BLEED, H, W, type Picture, type Shape } from './designs'
import { rectPath } from './rect'

const PT = 72 / 25.4
/** Kesim işaretleri için kartın çevresinde kalan pay. */
const MARGIN = 10

const colorOf = (hex: string) => {
  // Siyah yalnızca K kanalıyla basılır, ince yazıda renk kayması olmaz.
  if (hex === '#000000') return cmyk(0, 0, 0, 1)
  if (hex.toUpperCase() === '#FFFFFF') return cmyk(0, 0, 0, 0)
  const n = Number.parseInt(hex.slice(1), 16)
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

function cropMarks(page: PDFPage) {
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    page.drawLine({ start: { x: x1 * PT, y: y1 * PT }, end: { x: x2 * PT, y: y2 * PT }, thickness: 0.25, color: cmyk(1, 1, 1, 1) })
  const [near, far] = [MARGIN - BLEED - 1, MARGIN - BLEED - 6]
  for (const x of [MARGIN, MARGIN + W]) {
    line(x, far, x, near)
    line(x, H + MARGIN * 2 - far, x, H + MARGIN * 2 - near)
  }
  for (const y of [MARGIN, MARGIN + H]) {
    line(far, y, near, y)
    line(W + MARGIN * 2 - far, y, W + MARGIN * 2 - near, y)
  }
}

/** Her yüz bir sayfa: 85 x 55 mm kesim, 3 mm taşma payı ve kesim işaretleri. */
export async function createPdf(faces: Shape[][], title: string) {
  const pdf = await PDFDocument.create()
  pdf.setTitle(title)
  pdf.setCreator('bpv.tr')
  const images = new Map<Picture, PDFImage>()
  const embed = async (picture: Picture) => {
    const known = images.get(picture)
    if (known) return known
    const bytes = await (await fetch(picture.src)).arrayBuffer()
    const png = new Uint8Array(bytes)[0] === 0x89
    const image = await (png ? pdf.embedPng(bytes) : pdf.embedJpg(bytes))
    images.set(picture, image)
    return image
  }

  for (const shapes of faces) {
    const [width, height] = [(W + MARGIN * 2) * PT, (H + MARGIN * 2) * PT]
    const page = pdf.addPage([width, height])
    page.setTrimBox(MARGIN * PT, MARGIN * PT, W * PT, H * PT)
    const bleed = [(MARGIN - BLEED) * PT, (MARGIN - BLEED) * PT, (W + BLEED * 2) * PT, (H + BLEED * 2) * PT] as const
    page.setBleedBox(...bleed)
    const x = (mm: number) => (mm + MARGIN) * PT
    const y = (mm: number) => height - (mm + MARGIN) * PT

    page.pushOperators(pushGraphicsState(), rectangle(...bleed), clip(), endPath())
    for (const s of shapes) {
      if (s.kind === 'rect') page.drawSvgPath(rectPath(s), { x: x(0), y: y(0), scale: PT, color: colorOf(s.fill) })
      else if (s.kind === 'path') page.drawSvgPath(s.d, { x: x(s.x ?? 0), y: y(s.y ?? 0), scale: (s.scale ?? 1) * PT, color: colorOf(s.fill) })
      else page.drawImage(await embed(s.image), { x: x(s.x), y: y(s.y + s.height), width: s.width * PT, height: s.height * PT })
    }
    page.pushOperators(popGraphicsState())
    cropMarks(page)
  }
  return pdf.save()
}
