import { useEffect, useMemo, useRef, useState } from 'react'
import AttackPanel from './AttackPanel'
import DeedCanvas from './DeedCanvas'
import { SAMPLES } from '../lib/samples'
import { computeAudit, type CheckStatus } from '../lib/audit'
import { maskValue } from '../lib/pii'
import { stageIndex, type Item, type Method, type PrintItem, type Stage } from '../lib/types'

const STEPS: { stage: Stage; name: string; detail: (m: Method) => string }[] = [
  { stage: 'ocr', name: 'OCR & numeral normalisation', detail: () => 'eng + ben + hin. Bengali and Devanagari numerals mapped to 0–9 before any pattern match.' },
  { stage: 'detect', name: 'Detection', detail: () => 'YOLO detector plus a ridge-texture second opinion. Anything scoring 0.30 or more is masked.' },
  {
    stage: 'mask',
    name: 'Masking',
    detail: (m) =>
      m === 'fill' ? 'Opaque fill with 12% padding. Page re-rasterised, hidden layers and metadata stripped.' : 'Gaussian blur, σ 2.3. Shown only as an unsafe baseline for comparison.',
  },
  { stage: 'audit', name: 'Leakage audit', detail: () => 'Measured: match, deblur attack, edge leakage, ID re-scan. Planned: NFIQ2, SourceAFIS, PDF forensics.' },
]

const SAMPLE_GROUPS = [
  ['Synthetic deeds', SAMPLES.filter((s) => !s.page)],
  ['Real government form, synthetic data', SAMPLES.filter((s) => s.page)],
] as const

const statusStyle: Record<CheckStatus, string> = {
  pass: 'bg-safe/10 text-safe',
  fail: 'bg-seal/10 text-seal',
  warn: 'bg-amber/10 text-amber',
}

function kindLabel(i: Item) {
  if (i.kind === 'print') return 'Fingerprint'
  if (i.kind === 'aadhaar') return 'Aadhaar'
  if (i.kind === 'vid') return 'VID'
  if (i.kind === 'pan') return 'PAN'
  if (i.kind === 'qr') return 'Secure QR'
  return 'Ignored'
}

export default function Workbench() {
  const [sampleId, setSampleId] = useState(SAMPLES[0].id)
  const [stage, setStage] = useState<Stage>('idle')
  const [method, setMethod] = useState<Method>('fill')
  const [showBoxes, setShowBoxes] = useState(true)
  const [split, setSplit] = useState(50)
  const timers = useRef<number[]>([])
  const sample = SAMPLES.find((s) => s.id === sampleId)!
  const si = stageIndex(stage)
  const audit = useMemo(() => computeAudit(sample, method), [sample, method])
  const running = si > 0 && stage !== 'done'

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }
  useEffect(() => clear, [])

  function run() {
    clear()
    const seq: [Stage, number][] = [
      ['ocr', 0],
      ['detect', 1100],
      ['mask', 2000],
      ['audit', 2700],
      ['done', 3700],
    ]
    seq.forEach(([s, t]) => timers.current.push(window.setTimeout(() => setStage(s), t)))
  }

  function pick(id: string) {
    clear()
    setSampleId(id)
    setStage('idle')
  }

  function downloadAudit() {
    const report = {
      document: sample.file,
      generatedAt: new Date().toISOString(),
      method: method === 'fill' ? 'opaque-fill' : 'gaussian-blur (baseline)',
      verdict: audit.verdict,
      findings: sample.items.map((i) =>
        i.kind === 'ignored'
          ? { kind: 'ignored', label: i.label, reason: i.reason }
          : { kind: i.kind, label: i.label, confidence: i.conf, action: i.kind === 'print' && i.review ? 'masked+review' : 'masked', output: 'text' in i ? maskValue(i.text) : undefined },
      ),
      checks: audit.checks.map(({ name, tool, status, detail, measured }) => ({ name, tool, status, detail, source: measured ? 'computed' : 'illustrative' })),
      note: 'Checks with source "computed" were measured in the browser on a synthetic print. "illustrative" checks need the backend.',
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${sample.file.split(' ')[0].replace('.tif', '')}_audit.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const findings = sample.items
  const printSeed = sample.items.find((i): i is PrintItem => i.kind === 'print')?.seed ?? 11

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <section aria-label="Document" className="min-w-0">
        <div data-tour="samples" className="mb-5 space-y-4">
          {SAMPLE_GROUPS.map(([heading, group]) => (
            <div key={heading}>
              <h2 className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">{heading}</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
                {group.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => pick(s.id)}
                    aria-pressed={s.id === sampleId}
                    className={`rounded-md border px-3 py-2.5 text-left transition sm:px-4 sm:py-3 ${
                      s.id === sampleId ? 'border-ink bg-ink text-paper' : 'border-rule bg-white/50 hover:border-ink/40'
                    }`}
                  >
                    <span className="block text-sm leading-snug font-medium">{s.title}</span>
                    <span className={`mt-1 hidden text-xs leading-snug sm:block ${s.id === sampleId ? 'text-paper/70' : 'text-muted'}`}>{s.subtitle}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted">
          <span>{sample.file}</span>
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={showBoxes} onChange={(e) => setShowBoxes(e.target.checked)} className="accent-ink" />
            Show detections
          </label>
        </div>

        <div data-tour="viewer" className="relative mx-auto max-w-[680px] overflow-hidden rounded-sm border border-rule bg-white shadow-[0_1px_0_#d9d1c3,0_18px_40px_-24px_rgba(27,26,23,0.45)]">
          <DeedCanvas sample={sample} layer="before" stage={stage} method={method} showBoxes={false} />
          <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
            <DeedCanvas sample={sample} layer="after" stage={stage} method={method} showBoxes={showBoxes} />
          </div>
          <div className="pointer-events-none absolute inset-y-0 w-px bg-ink" style={{ left: `${split}%` }}>
            <div className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-ink bg-paper font-mono text-[11px]">
              ⇆
            </div>
          </div>
          <span className="absolute top-3 left-3 rounded-sm bg-ink/85 px-2 py-1 font-mono text-[10px] tracking-wider text-paper">BEFORE · AS PUBLISHED</span>
          <span className="absolute top-3 right-3 rounded-sm bg-safe px-2 py-1 font-mono text-[10px] tracking-wider text-paper">
            AFTER · {si >= stageIndex('mask') ? (method === 'fill' ? 'MASKED' : 'BLURRED') : 'NOT YET RUN'}
          </span>
        </div>
        <div className="mx-auto mt-3 max-w-[680px]">
          <input
            type="range"
            min={0}
            max={100}
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            aria-label="Compare before and after"
            className="w-full accent-ink"
          />
        </div>
      </section>

      <aside className="flex flex-col gap-6">
        <div data-tour="pipeline" className="rounded-md border border-rule bg-white/60 p-5">
          <h2 className="font-display text-2xl leading-none">Pipeline</h2>
          <fieldset className="mt-4">
            <legend className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">Masking method</legend>
            <div className="grid grid-cols-2 gap-1 rounded-md bg-ink/5 p-1">
              {(
                [
                  ['fill', 'Opaque fill'],
                  ['blur', 'Blur (unsafe)'],
                ] as [Method, string][]
              ).map(([m, l]) => (
                <button
                  key={m}
                  onClick={() => setMethod(m)}
                  aria-pressed={method === m}
                  className={`rounded px-3 py-1.5 text-sm transition ${method === m ? 'bg-white font-medium shadow-sm' : 'text-muted hover:text-ink'}`}
                >
                  {l}
                </button>
              ))}
            </div>
          </fieldset>
          <button
            data-tour="run"
            data-stage={stage}
            onClick={run}
            disabled={running}
            className="mt-4 w-full rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper transition hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
          >
            {running ? 'Running…' : stage === 'done' ? 'Run again' : 'Run pipeline'}
          </button>
          <ol className="mt-5 space-y-3">
            {STEPS.map((s, n) => {
              const k = stageIndex(s.stage)
              const state = si > k ? 'done' : si === k ? 'active' : 'pending'
              return (
                <li key={s.stage} className="flex gap-3">
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] ${
                      state === 'done' ? 'bg-safe text-paper' : state === 'active' ? 'animate-pulse bg-ink text-paper' : 'border border-rule text-muted'
                    }`}
                  >
                    {state === 'done' ? '✓' : n + 1}
                  </span>
                  <div>
                    <p className={`text-sm font-medium ${state === 'pending' ? 'text-muted' : ''}`}>{s.name}</p>
                    <p className="text-xs leading-snug text-muted">{s.detail(method)}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        </div>

        {si >= stageIndex('detect') && (
          <div className="rounded-md border border-rule bg-white/60 p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-2xl leading-none">Findings</h2>
              <span className="font-mono text-[11px] text-muted">
                {audit.counts.prints} prints · {audit.counts.ids + audit.counts.regions} IDs · {audit.counts.ignored} ignored
              </span>
            </div>
            <ul className="mt-3 max-h-64 divide-y divide-rule overflow-y-auto pr-1 text-sm">
              {findings.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate">
                      <span className="text-muted">{kindLabel(i)} · </span>
                      {i.label}
                    </p>
                    {i.kind === 'ignored' ? (
                      <p className="text-xs text-muted">{i.reason}</p>
                    ) : (
                      i.note && <p className="text-xs text-muted">{i.note}</p>
                    )}
                    {'text' in i && typeof i.text === 'string' && si >= stageIndex('mask') && <p className="font-mono text-xs text-safe">{maskValue(i.text)}</p>}
                  </div>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      i.kind === 'ignored' ? 'bg-ink/5 text-muted' : i.kind === 'print' && i.review ? 'bg-amber/10 text-amber' : 'bg-seal/10 text-seal'
                    }`}
                  >
                    {i.kind === 'ignored' ? 'kept' : `${i.conf.toFixed(2)}${i.kind === 'print' && i.review ? ' · review' : ''}`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {si >= stageIndex('audit') && (
          <div data-tour={stage === 'done' ? 'audit' : undefined} className="rounded-md border border-rule bg-white/60 p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-2xl leading-none">Leakage audit</h2>
              {stage === 'done' && (
                <span className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium ${audit.verdict === 'safe' ? 'bg-safe text-paper' : 'bg-seal text-paper'}`}>
                  {audit.verdict === 'safe' ? 'SAFE TO PUBLISH' : 'DO NOT PUBLISH'}
                </span>
              )}
            </div>
            {stage === 'audit' ? (
              <p className="mt-4 animate-pulse text-sm text-muted">Re-matching masked regions against originals…</p>
            ) : (
              <>
                <ul className="mt-3 space-y-2.5">
                  {audit.checks.map((c) => (
                    <li key={c.id} className="flex items-start gap-3">
                      <span className={`mt-0.5 w-11 shrink-0 rounded py-0.5 text-center font-mono text-[10px] uppercase ${statusStyle[c.status]}`}>{c.status}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          {c.name}
                          {c.measured && <span className="ml-1.5 rounded bg-ink/5 px-1 font-mono text-[9px] font-normal text-muted">LIVE</span>}
                        </p>
                        <p className="text-xs text-muted">
                          {c.detail} <span className="font-mono text-[10px]">· {c.tool}</span>
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                {method === 'blur' && (
                  <p className="mt-4 rounded-md border border-seal/25 bg-seal/5 p-3 text-xs leading-relaxed text-seal">
                    A blurred print can pass a casual look and a direct match test, then be restored by a deblurring model. That is why masking must be an opaque fill.
                  </p>
                )}
                <p className="mt-4 text-[11px] leading-relaxed text-muted">
                  Checks marked LIVE are measured in your browser on a synthetic print. The rest are illustrative until the backend runs the detector, NFIQ2 and SourceAFIS.
                </p>
                <button onClick={downloadAudit} className="mt-3 text-sm font-medium underline decoration-rule underline-offset-4 hover:decoration-ink">
                  Download audit report (JSON)
                </button>
              </>
            )}
          </div>
        )}

        {stage === 'done' && <AttackPanel seed={printSeed} />}
      </aside>
    </div>
  )
}
