/** Dosyayı tarayıcıda açar. SVG dahil <img> ile açılabilen her tür kabul edilir. */
export async function openImage(file: File) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    // Boyutu belirtilmemiş SVG'ler 0 bildirebilir.
    return { img, width: img.naturalWidth || 800, height: img.naturalHeight || 400 }
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
}

export const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), type, 0.88))

/** Logoyu en fazla 900x450 piksellik, saydamlığı korunan PNG'ye çevirir. */
export async function prepareLogo(file: File) {
  const { img, width, height } = await openImage(file)
  const vector = file.type === 'image/svg+xml'
  const fit = Math.min(900 / width, 450 / height)
  const scale = vector ? fit : Math.min(1, fit)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  return toBlob(canvas, 'image/png')
}
