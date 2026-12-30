import QRCode from 'qrcode'

/**
 * QR modüllerini tek bir SVG yoluna çevirir. H düzeyi, ortadaki logonun kapattığı alanı tolere eder.
 * Logosuz baskıda M yeterlidir ve modüller daha büyük basılır.
 */
export function qrPath(text: string, errorCorrectionLevel: 'H' | 'M' = 'H') {
  const { modules } = QRCode.create(text, { errorCorrectionLevel })
  let path = ''
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (!modules.get(y, x)) continue
      let run = 1
      while (x + run < modules.size && modules.get(y, x + run)) run++
      path += `M${x} ${y}h${run}v1h-${run}z`
      x += run
    }
  }
  return { size: modules.size, path }
}

/** Logo plakasının modül cinsinden ölçüsü: geniş ama alçak, alanın yaklaşık %7'si. */
export function logoPlate(size: number) {
  const width = Math.round(size * 0.36)
  const height = Math.round(size * 0.2)
  return { width, height, x: (size - width) / 2, y: (size - height) / 2 }
}

/** Tek başına indirilen QR kodu. Çevresinde standart 4 modüllük boşluk vardır. */
export function qrSvg(url: string, logo: string | null) {
  const { size, path } = qrPath(url)
  const p = logoPlate(size)
  const image = logo
    ? `<rect x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}" fill="#fff"/><image href="${logo}" x="${p.x + 1}" y="${p.y + 1}" width="${p.width - 2}" height="${p.height - 2}"/>`
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${size + 8} ${size + 8}" width="1000" height="1000"><rect x="-4" y="-4" width="100%" height="100%" fill="#fff"/><path d="${path}" shape-rendering="crispEdges"/>${image}</svg>`
}
