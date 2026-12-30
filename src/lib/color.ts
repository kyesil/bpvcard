const channel = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)

function luminance(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16)
  return (
    0.2126 * channel(((n >> 16) & 255) / 255) + 0.7152 * channel(((n >> 8) & 255) / 255) + 0.0722 * channel((n & 255) / 255)
  )
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

export const isHexColor = (v: string) => /^#[0-9a-f]{6}$/i.test(v)

/** Şirket rengi üzerinde WCAG AA (4.5:1) sağlayan metin rengi. Siyah veya beyazdan biri her zaman sağlar. */
export function inkOn(background: string) {
  return ['#FFFFFF', '#102F38', '#000000'].find((ink) => contrast(ink, background) >= 4.5) ?? '#000000'
}
