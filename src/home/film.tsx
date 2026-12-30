import { Play } from 'lucide-react'
import { useRef, useState } from 'react'

/** Tıklanınca oynayan film. Video dosyası oynatılmadan indirilmez. */
export function Film({ src, poster, width, height, label, play, duration, className = '' }: {
  src: string; poster: string; width: number; height: number; label: string; play: string; duration: string; className?: string
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  return (
    <div className={`relative overflow-hidden bg-navy ${className}`} style={{ aspectRatio: `${width} / ${height}` }}>
      <video
        ref={video} src={src} poster={poster} width={width} height={height} aria-label={label} preload="none" playsInline controls={started} tabIndex={started ? 0 : -1}
        className="size-full"
        onPlay={() => {
          setStarted(true)
          // Sayfadaki iki filmin sesi üst üste binmez.
          for (const other of document.querySelectorAll('video')) if (other !== video.current) other.pause()
        }}
      />
      {!started && (
        <button
          type="button" aria-label={`${play}: ${label}, ${duration}`} className="group absolute inset-0 flex items-end p-3 focus-visible:-outline-offset-4 focus-visible:outline-white md:p-6"
          onClick={() => { setStarted(true); video.current!.focus(); video.current!.play().catch(() => {}) }}
        >
          <span className="flex min-h-11 items-center gap-2 rounded-xl bg-surface px-3 md:min-h-13 md:gap-3 md:px-5 md:text-lg font-semibold text-ink transition-colors group-hover:bg-hover">
            <Play aria-hidden="true" className="size-4 fill-current md:size-5" />{play}<span className="font-normal text-muted tabular-nums">{duration}</span>
          </span>
        </button>
      )}
    </div>
  )
}
