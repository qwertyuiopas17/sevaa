import { useEffect, useState, type FormEvent } from 'react'
import { maskValue } from '../lib/pii'
import { decide, exposureToken, EXPOSED_DAILY_CAP, OTP_LIMIT, type Decision, type Policy } from '../lib/risk'
import { AADHAAR_A, AADHAAR_B, AADHAAR_D, group4 } from '../lib/synthetic'

// Synthetic customers. The first two are the parties on demo deed I-1603-04182/2019, which was public with unmasked prints.
const CUSTOMERS = [
  { name: 'Customer A (seller on deed I-1603-04182/2019)', aadhaar: AADHAAR_A },
  { name: 'Customer B (buyer on the same deed)', aadhaar: AADHAAR_B },
  { name: 'Customer C (no public deed)', aadhaar: AADHAAR_D },
]
// What the registry sends: scrambled codes of every Aadhaar number found on deeds that were public with unmasked prints.
const EXPOSED_AADHAAR = [AADHAAR_A, AADHAAR_B]

const POLICIES: [Policy, string, string][] = [
  ['otp', 'OTP for every amount', 'Best when the customer has a phone'],
  ['branch', 'Verify once at branch', 'For customers without a phone'],
  ['cap', `Daily cap ₹${EXPOSED_DAILY_CAP.toLocaleString('en-IN')}`, 'Limits the damage, no extra step'],
]

const actionStyle: Record<Decision['action'], string> = {
  allow: 'bg-safe text-paper',
  otp: 'bg-amber text-paper',
  branch: 'bg-amber text-paper',
  block: 'bg-seal text-paper',
}
const actionLabel: Record<Decision['action'], string> = {
  allow: 'APPROVE',
  otp: 'ASK FOR OTP',
  branch: 'SEND TO BRANCH',
  block: 'DECLINE',
}

export default function BankCheck() {
  const [list, setList] = useState<string[]>([])
  const [who, setWho] = useState(0)
  const [amount, setAmount] = useState('2000')
  const [today, setToday] = useState('0')
  const [policy, setPolicy] = useState<Policy>('otp')
  const [result, setResult] = useState<{ token: string; exposed: boolean; d: Decision } | null>(null)

  useEffect(() => {
    Promise.all(EXPOSED_AADHAAR.map((a) => exposureToken(a))).then(setList)
  }, [])

  async function authorise(e: FormEvent) {
    e.preventDefault()
    const token = await exposureToken(CUSTOMERS[who].aadhaar)
    const exposed = list.includes(token)
    setResult({ token, exposed, d: decide(Number(amount), exposed, policy, Number(today) || 0) })
  }

  const input = 'mt-1 w-full rounded-md border border-rule bg-white px-3 py-2 font-mono text-sm outline-none focus:border-ink'

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div>
        <h2 className="font-display text-4xl leading-tight">Leak-aware withdrawals</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          The registry knows whose fingerprints were on public deeds. It tells banks, so an AePS withdrawal by an exposed customer gets an extra check, even below the ₹
          {OTP_LIMIT.toLocaleString('en-IN')} OTP limit that gangs can stay under.
        </p>
        <div className="mt-6 space-y-3 border-l-2 border-rule pl-4 text-sm">
          <p>
            <span className="font-medium">No Aadhaar numbers are shared.</span>{' '}
            <span className="text-muted">The registry sends scrambled codes (keyed hashes). A bank can only check its own customer: exposed, yes or no.</span>
          </p>
          <p>
            <span className="font-medium">Same pattern as an existing system.</span>{' '}
            <span className="text-muted">DoT’s Financial Fraud Risk Indicator already flags risky mobile numbers to banks. This does it for leaked fingerprints.</span>
          </p>
        </div>
        <div className="mt-6 rounded-md border border-rule bg-white/60 p-4">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">List received from the registry</p>
          <ul className="mt-2 space-y-1 font-mono text-[11px] break-all">
            {list.length ? list.map((t) => <li key={t}>{t.slice(0, 32)}…</li>) : <li className="text-muted">computing…</li>}
          </ul>
          <p className="mt-2 text-[11px] text-muted">{list.length} codes · no names, no numbers</p>
        </div>
      </div>

      <div className="self-start rounded-md border border-rule bg-white/60 p-6">
        <form onSubmit={authorise} className="space-y-4">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">AePS withdrawal at a village kiosk</p>
          <label className="block text-sm">
            Customer
            <select value={who} onChange={(e) => setWho(Number(e.target.value))} className={input}>
              {CUSTOMERS.map((c, i) => (
                <option key={c.aadhaar} value={i}>
                  {c.name} · {maskValue(group4(c.aadhaar))}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">
              Amount (₹)
              <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} inputMode="numeric" className={input} />
            </label>
            <label className="text-sm">
              Already withdrawn today (₹)
              <input value={today} onChange={(e) => setToday(e.target.value.replace(/\D/g, ''))} inputMode="numeric" className={input} />
            </label>
          </div>
          <fieldset>
            <legend className="text-sm">Bank’s extra check for exposed customers</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {POLICIES.map(([p, label, hint]) => (
                <label key={p} className={`cursor-pointer rounded-md border p-2.5 text-sm ${policy === p ? 'border-ink bg-white' : 'border-rule'}`}>
                  <input type="radio" name="policy" value={p} checked={policy === p} onChange={() => setPolicy(p)} className="sr-only" />
                  <span className="block font-medium">{label}</span>
                  <span className="block text-[11px] text-muted">{hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <button disabled={!list.length} className="w-full rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-60">
            Authorise withdrawal
          </button>
        </form>

        {result && (
          <div className="mt-6 space-y-3 border-t border-rule pt-5" aria-live="polite">
            <p className="font-mono text-[11px] break-all text-muted">customer code {result.token.slice(0, 32)}…</p>
            <p className="text-sm">
              On the exposure list: <span className={`font-medium ${result.exposed ? 'text-seal' : 'text-safe'}`}>{result.exposed ? 'yes' : 'no'}</span>
            </p>
            <div className="flex items-start gap-3">
              <span className={`shrink-0 rounded px-2 py-1 font-mono text-[11px] font-medium ${actionStyle[result.d.action]}`}>{actionLabel[result.d.action]}</span>
              <p className="text-sm leading-snug">{result.d.reason}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
