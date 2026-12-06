import { useEffect, useRef, useState } from 'react'
import { TESTS, type Result } from '../lib/tests'

export default function TestSuite() {
  const [results, setResults] = useState<Record<string, Result>>({})
  const [running, setRunning] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const runnable = TESTS.filter((t) => t.run)
  function runAll() {
    setResults({})
    setRunning(true)
    let i = 0
    const next = async () => {
      const t = runnable[i]
      if (!t) {
        setRunning(false)
        return
      }
      let r: Result
      try {
        r = await t.run!()
      } catch (e) {
        r = { pass: false, detail: String(e) }
      }
      setResults((s) => ({ ...s, [t.id]: r }))
      i++
      timer.current = window.setTimeout(next, 60)
    }
    next()
  }

  const passed = Object.values(results).filter((r) => r.pass).length
  const failed = Object.values(results).filter((r) => !r.pass).length
  const backend = TESTS.length - runnable.length
  const groups = [...new Set(TESTS.map((t) => t.group))]

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="font-display text-4xl leading-tight">Test suite</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Identifier, attack, bank and refund tests run here against the same code the app uses. Detector tests need the detection model and run on the backend with the synthetic deed set.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <p className="font-mono text-xs text-muted">
            <span className="text-safe">{passed} passed</span> · <span className={failed ? 'text-seal' : ''}>{failed} failed</span> · {backend} need backend
          </p>
          <button onClick={runAll} disabled={running} className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-60">
            {running ? 'Running…' : 'Run all'}
          </button>
        </div>
      </div>

      {groups.map((g) => (
        <section key={g}>
          <h3 className="mb-2 text-sm font-medium tracking-wide text-muted uppercase">{g}</h3>
          <div className="overflow-x-auto rounded-md border border-rule">
            <table className="w-full min-w-[640px] text-sm">
              <tbody className="divide-y divide-rule">
                {TESTS.filter((t) => t.group === g).map((t) => {
                  const r = results[t.id]
                  return (
                    <tr key={t.id} className="align-top">
                      <td className="w-20 px-4 py-2.5 font-mono text-[11px] text-muted">{t.id}</td>
                      <td className="px-4 py-2.5">
                        <p className="break-all">{t.name}</p>
                        {r && <p className="mt-0.5 font-mono text-[11px] break-all text-muted">{r.detail}</p>}
                      </td>
                      <td className="w-56 px-4 py-2.5 text-xs text-muted">{t.expect}</td>
                      <td className="w-36 px-4 py-2.5 text-right">
                        {!t.run ? (
                          <span className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[10px] text-muted">NEEDS BACKEND</span>
                        ) : r ? (
                          <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${r.pass ? 'bg-safe/10 text-safe' : 'bg-seal/10 text-seal'}`}>{r.pass ? 'PASS' : 'FAIL'}</span>
                        ) : (
                          <span className="font-mono text-[10px] text-muted">not run</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  )
}
