import { useMemo, useState, type FormEvent } from 'react'
import { createLimiter } from '../lib/rateLimit'
import { verifyCert } from '../lib/refund'
import RefundKit from './RefundKit'

type Lang = 'en' | 'bn' | 'hi'
type Rec = { exposed: boolean; from?: string; to?: string }
const DB: Record<string, Rec> = {
  'I-1603-04182/2019': { exposed: true, from: '14 Mar 2019', to: '12 Sep 2026' },
  'I-1603-05517/2021': { exposed: true, from: '02 Aug 2021', to: '12 Sep 2026' },
  'I-1603-01120/2026': { exposed: false },
}
const DEMO_OTP = '482913'

const T: Record<Lang, { exposedTitle: string; exposedBody: (d: string, f: string, t: string) => string; safeTitle: string; safeBody: string; steps: string[]; stepsTitle: string }> = {
  en: {
    exposedTitle: 'Your fingerprints were publicly downloadable',
    exposedBody: (d, f, t) => `Deed ${d} was on the public portal with unmasked fingerprints from ${f} until ${t}. It is masked now, but copies downloaded before then may still exist.`,
    safeTitle: 'No public exposure found',
    safeBody: 'This deed was registered after masking began, so its public copy never showed fingerprints.',
    stepsTitle: 'What to do now',
    steps: [
      'Lock your biometrics on myAadhaar (Login → Lock / Unlock Biometrics) or in the mAadhaar app.',
      'Unlock only when you need fingerprint authentication, then lock again.',
      'Check your bank passbook for AePS cash withdrawals you do not recognise.',
      'If money is missing, call 1930 or report at cybercrime.gov.in at once.',
    ],
  },
  bn: {
    exposedTitle: 'আপনার আঙুলের ছাপ প্রকাশ্যে ডাউনলোড করা যেত',
    exposedBody: (d, f, t) => `দলিল ${d} ${f} থেকে ${t} পর্যন্ত সরকারি পোর্টালে আঙুলের ছাপসহ পাওয়া যেত। এখন ছাপ ঢেকে দেওয়া হয়েছে, কিন্তু আগে ডাউনলোড করা কপি থেকে যেতে পারে।`,
    safeTitle: 'কোনো প্রকাশ্য ঝুঁকি পাওয়া যায়নি',
    safeBody: 'এই দলিলটি মাস্কিং শুরু হওয়ার পরে নথিভুক্ত, তাই এর সরকারি কপিতে কখনো আঙুলের ছাপ দেখা যায়নি।',
    stepsTitle: 'এখন কী করবেন',
    steps: [
      'myAadhaar-এ (লগইন → Lock / Unlock Biometrics) বা mAadhaar অ্যাপে আপনার বায়োমেট্রিক লক করুন।',
      'শুধু আঙুলের ছাপ দিয়ে যাচাইয়ের দরকার হলে আনলক করুন, তারপর আবার লক করুন।',
      'আপনার ব্যাংকের পাসবইয়ে অচেনা AePS নগদ উত্তোলন আছে কিনা দেখুন।',
      'টাকা খোয়া গেলে সঙ্গে সঙ্গে 1930-এ ফোন করুন বা cybercrime.gov.in-এ অভিযোগ জানান।',
    ],
  },
  hi: {
    exposedTitle: 'आपकी उंगलियों के निशान सार्वजनिक रूप से डाउनलोड किए जा सकते थे',
    exposedBody: (d, f, t) => `दस्तावेज़ ${d} ${f} से ${t} तक सरकारी पोर्टल पर बिना ढके उंगलियों के निशान के साथ उपलब्ध था। अब इसे ढक दिया गया है, लेकिन पहले डाउनलोड की गई प्रतियाँ मौजूद हो सकती हैं।`,
    safeTitle: 'कोई सार्वजनिक जोखिम नहीं मिला',
    safeBody: 'यह दस्तावेज़ मास्किंग शुरू होने के बाद पंजीकृत हुआ, इसलिए इसकी सार्वजनिक प्रति में कभी उंगलियों के निशान नहीं दिखे।',
    stepsTitle: 'अब क्या करें',
    steps: [
      'myAadhaar पर (लॉगिन → Lock / Unlock Biometrics) या mAadhaar ऐप में अपना बायोमेट्रिक लॉक करें।',
      'केवल फिंगरप्रिंट सत्यापन की ज़रूरत होने पर ही अनलॉक करें, फिर दोबारा लॉक करें।',
      'अपनी बैंक पासबुक में अनजान AePS नकद निकासी की जाँच करें।',
      'पैसा गायब हो तो तुरंत 1930 पर कॉल करें या cybercrime.gov.in पर शिकायत करें।',
    ],
  },
}

type Step = 'lookup' | 'otp' | 'result'

// What a bank officer does with a certificate: ask the registry whether the code matches its own record.
function VerifyBox() {
  const [deed, setDeed] = useState('')
  const [code, setCode] = useState('')
  const [state, setState] = useState<'idle' | 'valid' | 'invalid'>('idle')
  async function check(e: FormEvent) {
    e.preventDefault()
    const rec = DB[deed.trim().toUpperCase()]
    setState(rec?.exposed && (await verifyCert(deed.trim().toUpperCase(), rec.from!, rec.to!, code)) ? 'valid' : 'invalid')
  }
  const input = 'mt-1 w-full rounded-md border border-rule bg-white px-3 py-2 font-mono text-sm outline-none focus:border-ink'
  return (
    <form onSubmit={check} className="mt-8 rounded-md border border-rule bg-white/60 p-4">
      <p className="text-xs font-medium tracking-wide text-muted uppercase">For banks: verify a certificate</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-sm">
          Deed / year
          <input value={deed} onChange={(e) => { setDeed(e.target.value); setState('idle') }} placeholder="I-1603-04182/2019" className={input} />
        </label>
        <label className="text-sm">
          Code
          <input value={code} onChange={(e) => { setCode(e.target.value); setState('idle') }} placeholder="XXXX-XXXX-XXXX-XXXX" className={input} />
        </label>
        <button className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90">Verify</button>
      </div>
      {state !== 'idle' && (
        <p className={`mt-2 text-sm font-medium ${state === 'valid' ? 'text-safe' : 'text-seal'}`} aria-live="polite">
          {state === 'valid' ? 'Genuine: matches the registry record.' : 'Not genuine: code does not match this deed.'}
        </p>
      )}
    </form>
  )
}

export default function CitizenCheck() {
  const limiter = useMemo(() => createLimiter(5, 10 * 60 * 1000), [])
  const [step, setStep] = useState<Step>('lookup')
  const [deed, setDeed] = useState('I-1603-04182')
  const [year, setYear] = useState('2019')
  const [mobile, setMobile] = useState('')
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [remaining, setRemaining] = useState(5)
  const [lang, setLang] = useState<Lang>('en')
  const key = `${deed.trim().toUpperCase()}/${year.trim()}`
  const rec = DB[key]

  function lookup(e: FormEvent) {
    e.preventDefault()
    setError('')
    const r = limiter.attempt()
    setRemaining(r.remaining)
    if (!r.ok) {
      setError(`Too many lookups from this device. Try again after ${new Date(r.retryAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}.`)
      return
    }
    if (!/^\d{10}$/.test(mobile)) {
      setError('Enter the 10-digit mobile number given at registration.')
      return
    }
    if (!rec) {
      setError('No record for this deed in the demo database. Try I-1603-04182 / 2019.')
      return
    }
    setOtp('')
    setStep('otp')
  }

  function verify(e: FormEvent) {
    e.preventDefault()
    if (otp !== DEMO_OTP) {
      setError('That code does not match.')
      return
    }
    setError('')
    setStep('result')
  }

  const t = T[lang]
  const input = 'mt-1 w-full rounded-md border border-rule bg-white px-3 py-2 font-mono text-sm outline-none focus:border-ink'

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div>
        <h2 className="font-display text-4xl leading-tight">Were my prints public?</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Masking protects deeds from today onwards. It does not recall copies that were already downloaded. This check tells a registrant whether their deed was exposed and what to do next, in their language.
        </p>
        <div className="mt-6 space-y-3 border-l-2 border-rule pl-4 text-sm">
          <p>
            <span className="font-medium">No enumeration.</span> <span className="text-muted">Only exposed or not exposed is shown, after an OTP to the mobile number on the deed. 5 lookups per device every 10 minutes.</span>
          </p>
          <p>
            <span className="font-medium">No new data.</span> <span className="text-muted">The check reads the masking log, not the documents themselves.</span>
          </p>
        </div>
        <p className="mt-6 font-mono text-[11px] text-muted">Demo deeds: I-1603-04182/2019 · I-1603-05517/2021 · I-1603-01120/2026</p>
        <VerifyBox />
      </div>

      <div data-tour="citizen" className="self-start rounded-md border border-rule bg-white/60 p-6">
        {step === 'lookup' && (
          <form onSubmit={lookup} className="space-y-4">
            <div className="grid grid-cols-[1fr_110px] gap-3">
              <label className="text-sm">
                Deed number
                <input value={deed} onChange={(e) => setDeed(e.target.value)} className={input} placeholder="I-1603-04182" />
              </label>
              <label className="text-sm">
                Year
                <input value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" maxLength={4} className={input} />
              </label>
            </div>
            <label className="block text-sm">
              Mobile number on the deed
              <input value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={10} className={input} placeholder="10 digits" />
            </label>
            {error && <p className="text-sm text-seal">{error}</p>}
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-muted">{remaining} lookups left</span>
              <button className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90">Send OTP</button>
            </div>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={verify} className="space-y-4">
            <p className="text-sm">
              Code sent to ••••••{mobile.slice(-4)}. <span className="text-muted">In this prototype the code is</span> <span className="font-mono">{DEMO_OTP}</span>.
            </p>
            <label className="block text-sm">
              One-time code
              <input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={6} autoFocus className={`${input} tracking-[0.4em]`} />
            </label>
            {error && <p className="text-sm text-seal">{error}</p>}
            <div className="flex justify-between">
              <button type="button" onClick={() => setStep('lookup')} className="text-sm text-muted underline underline-offset-4">
                Back
              </button>
              <button className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90">Verify</button>
            </div>
          </form>
        )}

        {step === 'result' && rec && (
          <div>
            <div className="mb-5 flex justify-end gap-1 rounded-md">
              {(
                [
                  ['en', 'English'],
                  ['bn', 'বাংলা'],
                  ['hi', 'हिंदी'],
                ] as [Lang, string][]
              ).map(([l, n]) => (
                <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} className={`rounded px-2.5 py-1 text-sm ${lang === l ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}>
                  {n}
                </button>
              ))}
            </div>
            <div className={`rounded-md p-4 ${rec.exposed ? 'bg-seal/[0.07]' : 'bg-safe/[0.08]'}`}>
              <p className={`text-lg font-semibold leading-snug ${rec.exposed ? 'text-seal' : 'text-safe'}`}>{rec.exposed ? t.exposedTitle : t.safeTitle}</p>
              <p className="mt-2 text-sm leading-relaxed">{rec.exposed ? t.exposedBody(key, rec.from!, rec.to!) : t.safeBody}</p>
            </div>
            {rec.exposed && (
              <>
                <h3 className="mt-6 text-sm font-medium tracking-wide text-muted uppercase">{t.stepsTitle}</h3>
                <ol className="mt-3 space-y-3">
                  {t.steps.map((s, i) => (
                    <li key={i} className="flex gap-3 text-sm leading-relaxed">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-[10px] text-paper">{i + 1}</span>
                      {s}
                    </li>
                  ))}
                </ol>
                <RefundKit deed={key} from={rec.from!} to={rec.to!} lang={lang} />
              </>
            )}
            <button
              onClick={() => {
                setStep('lookup')
                setMobile('')
              }}
              className="mt-6 text-sm text-muted underline underline-offset-4"
            >
              Check another deed
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
