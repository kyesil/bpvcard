import type { Font, Path } from 'opentype.js'

export const WEIGHTS = [400, 600, 700] as const
export type Weight = (typeof WEIGHTS)[number]

/** Kütüphanenin toPathData'sı piksel ölçüsü varsayar, milimetrede 1'den kısa kenarları atıp harfleri bozar. */
const pathData = (path: Path) =>
  path.commands.map((c) => {
    const points = c.type === 'Z' ? [] : c.type === 'C' ? [c.x1, c.y1, c.x2, c.y2, c.x, c.y] : c.type === 'Q' ? [c.x1, c.y1, c.x, c.y] : [c.x, c.y]
    return c.type + points.map((n) => Number(n.toFixed(4))).join(' ')
  }).join('')

/**
 * Yazıyı çizgiye (path) çevirir. Matbaada yazı tipi gerekmez.
 * Türkçe harfler ayrı bir alt kümede olduğu için her ağırlıkta iki dosya vardır: latin ve latin-ext.
 */
export function createTypesetter(fonts: Record<Weight, Font[]>) {
  const missing = new Set<string>()

  /** Metni, harfleri içeren yazı tipine göre parçalara böler. */
  function runs(text: string, weight: Weight) {
    const result: { font: Font; text: string }[] = []
    for (const char of text) {
      const font = fonts[weight].find((f) => f.charToGlyphIndex(char) > 0)
      if (!font) {
        missing.add(char)
        continue
      }
      const last = result.at(-1)
      if (last?.font === font) last.text += char
      else result.push({ font, text: char })
    }
    return result
  }

  return {
    missing,
    width: (text: string, weight: Weight, size: number) => runs(text, weight).reduce((sum, r) => sum + r.font.getAdvanceWidth(r.text, size), 0),
    /** Taban çizgisi (x, y) olan yazının SVG yolu. */
    path(text: string, weight: Weight, size: number, x: number, y: number) {
      let d = ''
      for (const r of runs(text, weight)) {
        d += pathData(r.font.getPath(r.text, x, y, size))
        x += r.font.getAdvanceWidth(r.text, size)
      }
      return d
    },
  }
}

export type Typesetter = ReturnType<typeof createTypesetter>
