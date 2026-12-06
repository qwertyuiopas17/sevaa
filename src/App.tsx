import { useCallback, useEffect, useState } from 'react'
import Workbench from './components/Workbench'
import ArchiveBatch from './components/ArchiveBatch'
import CitizenCheck from './components/CitizenCheck'
import TestSuite from './components/TestSuite'
import BankCheck from './components/BankCheck'
import Tour, { TOUR_KEY, type TourTab } from './components/Tour'

const TABS = [
  { id: 'workbench', label: 'Workbench', hint: 'Mask one document' },
  { id: 'archive', label: 'Archive batch', hint: 'Legacy scans' },
  { id: 'citizen', label: 'Citizen check', hint: 'Was I exposed? Refund kit' },
  { id: 'bank', label: 'Bank check', hint: 'Leak-aware withdrawals' },
  { id: 'tests', label: 'Test suite', hint: 'Edge cases' },
] as const
type Tab = (typeof TABS)[number]['id']

function Mark() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="#1B1A17" />
      <g fill="none" stroke="#F4EFE6" strokeWidth="1.4" strokeLinecap="round">
        <path d="M10 22c-1.5-2-2-4-2-6a8 8 0 0 1 16 0" />
        <path d="M12.5 23c-1-1.8-1.5-4-1.5-7a5 5 0 0 1 10 0c0 1.2-.1 2.3-.3 3.3" />
        <path d="M16 16v4" />
      </g>
      <rect x="14" y="17.5" width="12" height="6" rx="1" fill="#B4232C" />
    </svg>
  )
}

export default function App() {
  const [tab, setTab] = useState<Tab>('workbench')
  const [touring, setTouring] = useState(false)
  useEffect(() => {
    if (!localStorage.getItem(TOUR_KEY)) setTouring(true)
  }, [])
  const endTour = useCallback(() => {
    localStorage.setItem(TOUR_KEY, 'done')
    setTouring(false)
  }, [])
  const tourTab = useCallback((t: TourTab) => setTab(t), [])
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 pt-6 pb-5">
          <div className="flex items-center gap-3">
            <Mark />
            <div>
              <p className="font-display text-2xl leading-none">Anguli</p>
              <p className="mt-1 text-xs text-muted">Biometric leakage control for public deed archives</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-rule px-3 py-1 font-mono text-[11px] text-muted">Prototype · synthetic documents only</span>
            <button
              onClick={() => {
                setTab('workbench')
                setTouring(true)
              }}
              className="rounded-full border border-ink px-3 py-1 text-xs font-medium hover:bg-ink hover:text-paper"
            >
              Tour
            </button>
          </div>
        </div>
        <nav className="tabs mx-auto max-w-7xl overflow-x-auto overflow-y-hidden px-6" role="tablist" aria-label="Sections" data-tour="tabs">
          <div className="flex gap-5 pr-10 sm:gap-6 sm:pr-0">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={(e) => {
                  setTab(t.id)
                  e.currentTarget.scrollIntoView({ inline: 'nearest', block: 'nearest' })
                }}
                className={`-mb-px shrink-0 border-b-2 pb-3 text-left transition ${tab === t.id ? 'border-ink' : 'border-transparent text-muted hover:text-ink'}`}
              >
                <span className="block text-sm font-medium">{t.label}</span>
                <span className="hidden text-[11px] text-muted sm:block">{t.hint}</span>
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10">
        {tab === 'workbench' && (
          <>
            <div className="mb-8 max-w-3xl">
              <h1 className="font-display text-5xl leading-[1.05] tracking-tight">Mask the archive. Prove nothing is left.</h1>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">
                Fraudsters download registered deeds, lift the thumb impressions and cast rubber or polymer clones for Aadhaar-enabled withdrawals. Anguli masks fingerprints and identifiers on old scans, then audits each page to show the prints can no longer be matched.
              </p>
            </div>
            <Workbench />
          </>
        )}
        {tab === 'archive' && <ArchiveBatch />}
        {tab === 'citizen' && <CitizenCheck />}
        {tab === 'bank' && <BankCheck />}
        {tab === 'tests' && <TestSuite />}
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto max-w-7xl px-6 py-6 text-xs leading-relaxed text-muted">
          Context: I4C advisory to states (Feb 2023) · NIC AI Nibhrit masking: partial in West Bengal (statewide target 2027), not available in Jharkhand (state reports, Sep 2024). Real-form samples use an official blank NGDRS sale-deed template (ngdrs.gov.in). Every name, number and fingerprint shown here is synthetic.
        </div>
      </footer>
      {touring && <Tour onClose={endTour} setTab={tourTab} />}
    </div>
  )
}
