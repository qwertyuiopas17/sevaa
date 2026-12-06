import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

export type TourTab = 'workbench' | 'citizen'

type Step = {
  target?: string // data-tour value; none = centred welcome card
  tab?: TourTab
  title: string
  body: string
  waiting?: string // shown while the target hasn't rendered yet
  next?: string
  onNext?: () => void
}

export const TOUR_KEY = 'anguli-tour:v1'

const STEPS: Step[] = [
  {
    title: 'Fingerprints are leaking from public deeds',
    body: 'Anyone can download a registered deed, lift the thumb prints and clone them to empty Aadhaar-linked bank accounts. Anguli masks the prints, then proves the mask can’t be undone. This tour takes about a minute.',
    next: 'Show me around',
  },
  {
    target: 'samples',
    tab: 'workbench',
    title: 'Pick a document',
    body: 'Three synthetic deeds, plus two pages of a real government sale-deed form filled with fake data. Every name, number and print here is made up.',
  },
  {
    target: 'pipeline',
    tab: 'workbench',
    title: 'Run the pipeline',
    body: 'Opaque fill is the safe method. Blur is there to show why blurring fails. Press Run pipeline, or press Next and we’ll run it for you.',
    next: 'Run it',
    onNext: () => {
      const b = document.querySelector<HTMLButtonElement>('[data-tour="run"]')
      if (b && b.dataset.stage === 'idle') b.click()
    },
  },
  {
    target: 'viewer',
    tab: 'workbench',
    title: 'Before and after',
    body: 'Left of the line is the page as it sits online today. Right is the masked copy. Drag the slider under the page to compare.',
  },
  {
    target: 'audit',
    tab: 'workbench',
    title: 'The audit decides',
    body: 'A page goes public only if every check passes. Checks marked LIVE are measured in your browser, including a real attempt to undo the mask.',
    waiting: 'Waiting for the pipeline to finish. If it hasn’t started, press Run pipeline.',
  },
  {
    target: 'citizen',
    tab: 'citizen',
    title: 'Already exposed? Get a refund kit',
    body: 'Masking can’t recall old downloads. Try deed I‑1603‑04182 / 2019 with any 10-digit mobile number; the OTP is shown on screen. You get a certificate and a bank letter. Replay this tour from Tour in the header.',
    next: 'Finish',
  },
]

type Rect = { top: number; left: number; width: number; height: number }
const PAD = 8
const CARD_W = 340

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Tour({ onClose, setTab }: { onClose: () => void; setTab: (t: TourTab) => void }) {
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)
  const [cardH, setCardH] = useState(200)
  const card = useRef<HTMLDivElement>(null)
  const primary = useRef<HTMLButtonElement>(null)
  const scrolled = useRef(-1)
  const step = STEPS[i]
  const counted = STEPS.length - 1

  useEffect(() => {
    if (step.tab) setTab(step.tab)
    primary.current?.focus({ preventScroll: true })
  }, [i, step.tab, setTab])

  // Follow the target every frame: it can appear late (the audit) and move as panels open.
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const el = step.target ? document.querySelector(`[data-tour="${step.target}"]`) : null
      if (!el) setRect(null)
      else {
        if (scrolled.current !== i) {
          scrolled.current = i
          const narrow = window.innerWidth < 640
          el.scrollIntoView({ block: narrow ? 'start' : 'center', behavior: reduced() ? 'auto' : 'smooth' })
        }
        const r = el.getBoundingClientRect()
        setRect((p) => (p && p.top === r.top && p.left === r.left && p.width === r.width && p.height === r.height ? p : { top: r.top, left: r.left, width: r.width, height: r.height }))
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [i, step.target])

  useLayoutEffect(() => {
    if (card.current) setCardH(card.current.offsetHeight)
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function next() {
    step.onNext?.()
    if (i === STEPS.length - 1) onClose()
    else setI(i + 1)
  }

  const vw = window.innerWidth
  const vh = window.innerHeight
  const narrow = vw < 640
  let pos: CSSProperties
  if (!step.target) pos = { left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 'min(440px, calc(100vw - 24px))' }
  else if (narrow) pos = { left: 12, right: 12, bottom: 12 }
  else if (!rect) pos = { left: '50%', bottom: 24, transform: 'translateX(-50%)', width: CARD_W }
  else {
    const left = Math.min(Math.max(12, rect.left), vw - CARD_W - 12)
    const below = rect.top + rect.height + PAD + 12
    const above = rect.top - PAD - 12 - cardH
    // Tall targets (the deed, the pipeline card): sit the card beside them instead.
    const right = rect.left + rect.width + PAD + 16
    const leftSide = rect.left - PAD - 16 - CARD_W
    const sideTop = Math.max(12, Math.min(vh - cardH - 12, rect.top + 24))
    if (below + cardH < vh - 12) pos = { left, top: below, width: CARD_W }
    else if (above > 12) pos = { left, top: above, width: CARD_W }
    else if (right + CARD_W < vw - 12) pos = { left: right, top: sideTop, width: CARD_W }
    else if (leftSide > 12) pos = { left: leftSide, top: sideTop, width: CARD_W }
    else pos = { left, bottom: 24, width: CARD_W }
  }

  const ease = reduced() ? undefined : 'top 260ms cubic-bezier(0.16,1,0.3,1), left 260ms cubic-bezier(0.16,1,0.3,1), width 260ms cubic-bezier(0.16,1,0.3,1), height 260ms cubic-bezier(0.16,1,0.3,1)'

  return (
    <>
      {/* Dim everything except the target. Clicks pass through, so the real controls stay usable. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40">
        {rect ? (
          <div
            className="absolute rounded-lg ring-2 ring-paper"
            style={{
              top: rect.top - PAD,
              left: rect.left - PAD,
              width: rect.width + PAD * 2,
              height: rect.height + PAD * 2,
              boxShadow: '0 0 0 200vmax rgba(27,26,23,0.55)',
              transition: ease,
            }}
          />
        ) : (
          <div className="absolute inset-0 bg-ink/55" />
        )}
      </div>

      <div
        ref={card}
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="tour-card fixed z-50 rounded-md border border-ink bg-paper p-5 shadow-[0_24px_48px_-20px_rgba(27,26,23,0.6)]"
        style={{ ...pos, transition: ease }}
      >
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-mono text-[11px] text-muted">{i === 0 ? 'Quick tour' : `${i} of ${counted}`}</p>
          {i > 0 && i < STEPS.length - 1 && (
            <button onClick={onClose} className="text-xs text-muted underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-ink">
              Skip tour
            </button>
          )}
        </div>
        <h2 id="tour-title" className={`mt-1 font-display leading-tight text-balance ${i === 0 ? 'text-3xl' : 'text-2xl'}`}>
          {step.title}
        </h2>
        <p id="tour-body" aria-live="polite" className="mt-2 text-sm leading-relaxed text-ink/80">
          {step.target && !rect && step.waiting ? step.waiting : step.body}
        </p>
        {i > 0 && (
          <div className="mt-4 flex gap-1" aria-hidden="true">
            {STEPS.slice(1).map((_, n) => (
              <span key={n} className={`h-1 flex-1 rounded-full ${n < i ? 'bg-ink' : 'bg-rule'}`} />
            ))}
          </div>
        )}
        <div className="mt-4 flex items-center justify-between gap-3">
          {i === 0 ? (
            <button onClick={onClose} className="text-sm text-muted underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-ink">
              Skip, I’ll explore
            </button>
          ) : (
            <button onClick={() => setI(i - 1)} className="text-sm text-muted hover:text-ink">
              Back
            </button>
          )}
          <button ref={primary} onClick={next} className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90">
            {step.next ?? 'Next'}
          </button>
        </div>
      </div>
    </>
  )
}
