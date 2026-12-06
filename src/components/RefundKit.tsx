import { useEffect, useState } from 'react'
import { addWorkingDays, certCode, letter, type Lang } from '../lib/refund'

const T: Record<Lang, Record<string, string>> = {
  en: {
    cert: 'Exposure certificate',
    certNote: 'Official proof that your fingerprints leaked from a government portal, not through your own carelessness.',
    issued: 'Issued by the Directorate of Registration (demo)',
    window: 'Publicly downloadable',
    code: 'Verification code',
    dlCert: 'Download certificate',
    refund: 'Get your money back',
    refundNote: 'RBI rules: if the fraud came from a breach elsewhere in the system and you tell your bank within 3 working days, you pay nothing. The bank must prove otherwise.',
    name: 'Your name',
    bank: 'Bank and branch',
    acct: 'Account no. (last 4)',
    amount: 'Amount taken (₹)',
    date: 'Day you got the bank SMS or found out',
    deadline: 'Tell your bank by',
    left: 'working days left',
    late: 'The 3 working days have passed. Report anyway: your bank can still waive the loss.',
    dlLetter: 'Download bank letter',
    copy: 'Copy letter',
    copied: 'Copied',
  },
  bn: {
    cert: 'ঝুঁকির সার্টিফিকেট',
    certNote: 'সরকারি প্রমাণ যে আপনার আঙুলের ছাপ সরকারি পোর্টাল থেকে ফাঁস হয়েছে, আপনার অসাবধানতায় নয়।',
    issued: 'নিবন্ধন অধিদপ্তর কর্তৃক প্রদত্ত (ডেমো)',
    window: 'প্রকাশ্যে ডাউনলোড করা যেত',
    code: 'যাচাই কোড',
    dlCert: 'সার্টিফিকেট ডাউনলোড করুন',
    refund: 'টাকা ফেরত পান',
    refundNote: 'RBI নিয়ম: অন্য কোথাও তথ্য ফাঁসের কারণে প্রতারণা হলে এবং ৩ কার্যদিবসের মধ্যে ব্যাংককে জানালে আপনার কোনো ক্ষতি নেই।',
    name: 'আপনার নাম',
    bank: 'ব্যাংক ও শাখা',
    acct: 'অ্যাকাউন্ট নং (শেষ ৪)',
    amount: 'কত টাকা তোলা হয়েছে (₹)',
    date: 'যেদিন ব্যাংকের SMS পেয়েছেন বা জেনেছেন',
    deadline: 'ব্যাংককে জানানোর শেষ দিন',
    left: 'কার্যদিবস বাকি',
    late: '৩ কার্যদিবস পেরিয়ে গেছে। তবুও জানান: ব্যাংক এখনও ক্ষতি মকুব করতে পারে।',
    dlLetter: 'ব্যাংকের চিঠি ডাউনলোড করুন',
    copy: 'চিঠি কপি করুন',
    copied: 'কপি হয়েছে',
  },
  hi: {
    cert: 'जोखिम प्रमाणपत्र',
    certNote: 'सरकारी सबूत कि आपकी उंगलियों के निशान सरकारी पोर्टल से लीक हुए, आपकी लापरवाही से नहीं।',
    issued: 'पंजीकरण निदेशालय द्वारा जारी (डेमो)',
    window: 'सार्वजनिक रूप से डाउनलोड हो सकता था',
    code: 'सत्यापन कोड',
    dlCert: 'प्रमाणपत्र डाउनलोड करें',
    refund: 'अपना पैसा वापस पाएँ',
    refundNote: 'RBI नियम: अगर धोखाधड़ी कहीं और हुए डेटा लीक से हुई और आपने 3 कार्य दिवसों में बैंक को बताया, तो आपका नुकसान शून्य है।',
    name: 'आपका नाम',
    bank: 'बैंक और शाखा',
    acct: 'खाता संख्या (आखिरी 4)',
    amount: 'निकाली गई राशि (₹)',
    date: 'जिस दिन बैंक का SMS मिला या पता चला',
    deadline: 'बैंक को बताने की आखिरी तारीख',
    left: 'कार्य दिवस बाकी',
    late: '3 कार्य दिवस बीत चुके हैं। फिर भी शिकायत करें: बैंक अब भी नुकसान माफ कर सकता है।',
    dlLetter: 'बैंक पत्र डाउनलोड करें',
    copy: 'पत्र कॉपी करें',
    copied: 'कॉपी हो गया',
  },
}

const fmt = (d: Date) => d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

function workingDaysBetween(a: Date, b: Date) {
  let n = 0
  const d = new Date(a.getFullYear(), a.getMonth(), a.getDate())
  while (d < b) {
    d.setDate(d.getDate() + 1)
    if (d.getDay() !== 0 && d.getDay() !== 6) n++
  }
  return n
}

export default function RefundKit({ deed, from, to, lang }: { deed: string; from: string; to: string; lang: Lang }) {
  const t = T[lang]
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [bank, setBank] = useState('')
  const [acct, setAcct] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(iso(new Date()))
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    certCode(deed, from, to).then(setCode)
  }, [deed, from, to])

  const learned = new Date(`${date}T00:00:00`)
  const valid = !Number.isNaN(learned.getTime())
  const deadline = valid ? addWorkingDays(learned, 3) : null
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const onTime = !!deadline && today <= deadline
  const left = deadline && onTime ? workingDaysBetween(today, deadline) : 0
  const ready = name.trim() && bank.trim() && /^\d{4}$/.test(acct) && Number(amount) > 0 && valid && code

  const text = () =>
    letter(lang, { name: name.trim(), bank: bank.trim(), account: acct, amount: Number(amount).toLocaleString('en-IN'), date: fmt(learned), deed, from, to, code, onTime, today: fmt(today) })

  function downloadCert() {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Exposure certificate ${deed}</title>
<style>body{font-family:Georgia,serif;max-width:640px;margin:40px auto;padding:32px;border:2px solid #1b1a17;color:#1b1a17}h1{font-size:24px;margin:0 0 4px}small{color:#6b655a}td{padding:6px 12px 6px 0;vertical-align:top}code{font-size:18px;letter-spacing:2px}</style></head>
<body><small>DEMO — synthetic data — not an official document</small><h1>Biometric exposure certificate</h1><p>${t.issued}</p>
<table><tr><td>Deed</td><td><b>${deed}</b></td></tr><tr><td>Fingerprints publicly downloadable</td><td><b>${from} – ${to}</b></td></tr>
<tr><td>Verification code</td><td><code>${code}</code></td></tr><tr><td>Issued on</td><td>${fmt(today)}</td></tr></table>
<p>This certifies that the registered deed above was available on the public registration portal with unmasked fingerprint impressions during the period shown. Exposure arose from the portal, not from any act of the holder. Verify this code with the registry before relying on it.</p></body></html>`
    download(`exposure-certificate-${deed.replace(/\//g, '-')}.html`, html, 'text/html')
  }

  const input = 'mt-1 w-full rounded-md border border-rule bg-white px-3 py-2 text-sm outline-none focus:border-ink'

  return (
    <div className="mt-8 space-y-6 border-t border-rule pt-6">
      <section>
        <h3 className="text-sm font-medium tracking-wide text-muted uppercase">{t.cert}</h3>
        <p className="mt-1 text-xs text-muted">{t.certNote}</p>
        <div className="mt-3 rounded-md border-2 border-ink bg-white p-4">
          <p className="font-mono text-[10px] text-muted">DEMO · SYNTHETIC</p>
          <p className="font-display text-xl leading-tight">Biometric exposure certificate</p>
          <p className="text-xs text-muted">{t.issued}</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">Deed</dt>
            <dd className="font-mono">{deed}</dd>
            <dt className="text-muted">{t.window}</dt>
            <dd>
              {from} – {to}
            </dd>
            <dt className="text-muted">{t.code}</dt>
            <dd className="font-mono tracking-wider">{code || '…'}</dd>
          </dl>
        </div>
        <button onClick={downloadCert} disabled={!code} className="mt-2 text-sm font-medium underline decoration-rule underline-offset-4 hover:decoration-ink">
          {t.dlCert}
        </button>
      </section>

      <section>
        <h3 className="text-sm font-medium tracking-wide text-muted uppercase">{t.refund}</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted">{t.refundNote}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            {t.name}
            <input value={name} onChange={(e) => setName(e.target.value)} className={input} />
          </label>
          <label className="text-sm">
            {t.bank}
            <input value={bank} onChange={(e) => setBank(e.target.value)} className={input} />
          </label>
          <label className="text-sm">
            {t.acct}
            <input value={acct} onChange={(e) => setAcct(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" className={`${input} font-mono`} />
          </label>
          <label className="text-sm">
            {t.amount}
            <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} inputMode="numeric" className={`${input} font-mono`} />
          </label>
          <label className="text-sm sm:col-span-2">
            {t.date}
            <input type="date" value={date} max={iso(today)} onChange={(e) => setDate(e.target.value)} className={input} />
          </label>
        </div>
        {deadline && (
          <p className={`mt-3 rounded-md p-3 text-sm ${onTime ? 'bg-amber/10' : 'bg-seal/10 text-seal'}`} aria-live="polite">
            {onTime ? (
              <>
                {t.deadline} <span className="font-semibold">{fmt(deadline)}</span> · {left} {t.left}
              </>
            ) : (
              t.late
            )}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-3">
          <button
            disabled={!ready}
            onClick={() => download(`bank-letter-${lang}.txt`, text(), 'text/plain;charset=utf-8')}
            className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-50"
          >
            {t.dlLetter}
          </button>
          <button
            disabled={!ready}
            onClick={() => navigator.clipboard.writeText(text()).then(() => setCopied(true))}
            className="rounded-md border border-ink px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            {copied ? t.copied : t.copy}
          </button>
        </div>
      </section>
    </div>
  )
}
