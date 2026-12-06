import { useEffect, useRef } from 'react'
import { MATCH_LIMIT, runAttack, type Img } from '../lib/attack'

function Tile({ img, label, score }: { img: Img; label: string; score?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const data = ctx.createImageData(img.n, img.n)
    img.px.forEach((v, i) => {
      const g = Math.round(255 * (1 - Math.min(1, Math.max(0, v))))
      data.data.set([g, g, g, 255], i * 4)
    })
    ctx.putImageData(data, 0, 0)
  }, [img])
  const bad = score !== undefined && score >= MATCH_LIMIT
  return (
    <figure className="min-w-0">
      <canvas ref={ref} width={img.n} height={img.n} className="aspect-square w-full rounded-sm border border-rule bg-white [image-rendering:pixelated]" />
      <figcaption className="mt-1 text-[11px] leading-tight">
        {label}
        {score !== undefined && <span className={`block font-mono ${bad ? 'text-seal' : 'text-safe'}`}>match {score.toFixed(2)}</span>}
      </figcaption>
    </figure>
  )
}

export default function AttackPanel({ seed }: { seed: number }) {
  const r = runAttack(seed)
  return (
    <div className="rounded-md border border-rule bg-white/60 p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-2xl leading-none">Attack test</h2>
        <span className="rounded bg-ink/5 px-1 font-mono text-[9px] text-muted">MEASURED</span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        We try to undo each mask on a synthetic print, then measure how much of the original ridge pattern comes back.
      </p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        <Tile img={r.images.original} label="Original" />
        <Tile img={r.images.blurred} label="Blurred" score={r.blurred} />
        <Tile img={r.images.restored} label="Blur, attacked" score={r.blurredRestored} />
        <Tile img={r.images.filled} label="Fill, attacked" score={r.filledRestored} />
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-muted">
        Match ≥ {MATCH_LIMIT} means the ridge pattern is recoverable. For scale, a different person's print scores {r.unrelated.toFixed(2)}. Attack: Richardson–Lucy
        deconvolution, assuming the attacker guesses the blur strength (σ {r.sigma}).
      </p>
    </div>
  )
}
