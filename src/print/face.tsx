import { BLEED, H, W, type Shape } from './designs'
import { rectPath } from './rect'

/** Bir yüzün SVG'si. Ölçüsü milimetredir, indirilen dosya da bundan üretilir. */
export function Face({ shapes, bleed, label, className }: { shapes: Shape[]; bleed?: boolean; label: string; className?: string }) {
  const b = bleed ? BLEED : 0
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`${-b} ${-b} ${W + b * 2} ${H + b * 2}`} width={`${W + b * 2}mm`} height={`${H + b * 2}mm`} role="img" aria-label={label} className={className}>
      <rect x={-BLEED} y={-BLEED} width={W + BLEED * 2} height={H + BLEED * 2} fill="#fff" />
      {shapes.map((s, i) =>
        s.kind === 'rect' ? <path key={i} d={rectPath(s)} fill={s.fill} />
        : s.kind === 'path' ? <path key={i} d={s.d} fill={s.fill} transform={s.scale ? `translate(${s.x} ${s.y}) scale(${s.scale})` : undefined} />
        : <image key={i} href={s.image.src} x={s.x} y={s.y} width={s.width} height={s.height} preserveAspectRatio="none" />,
      )}
    </svg>
  )
}
