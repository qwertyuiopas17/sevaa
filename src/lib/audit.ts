import { HALO_LIMIT, MATCH_LIMIT, runAttack } from './attack'
import { findIds, maskValue } from './pii'
import type { Method, Sample } from './types'

export type CheckStatus = 'pass' | 'fail' | 'warn'
export type Check = { id: string; name: string; tool: string; detail: string; status: CheckStatus; measured: boolean }
export type Audit = { checks: Check[]; verdict: 'safe' | 'unsafe'; counts: { prints: number; ids: number; regions: number; review: number; ignored: number } }

export function computeAudit(sample: Sample, method: Method): Audit {
  const prints = sample.items.filter((i) => i.kind === 'print')
  const texts = sample.items.filter((i) => i.kind === 'aadhaar' || i.kind === 'vid' || i.kind === 'pan')
  const regions = sample.items.filter((i) => i.kind === 'qr')
  const ignored = sample.items.filter((i) => i.kind === 'ignored')
  const review = prints.filter((p) => p.kind === 'print' && p.review).length

  // This check is computed for real: re-run the ID detector over every masked string plus retained numbers.
  const outputText = [
    ...texts.map((t) => (t.kind === 'ignored' || t.kind === 'print' || t.kind === 'qr' ? '' : maskValue(t.text))),
    ...ignored.map((i) => (i.kind === 'ignored' && i.text ? i.text.value : '')),
  ].join('\n')
  const leaked = findIds(outputText).length

  const n = prints.length
  const fill = method === 'fill'
  // Real attack on one synthetic print, rendered as pixels with the same seed as the first print on the page.
  const atk = runAttack(prints[0]?.seed ?? 11)
  const matchNow = fill ? atk.filled : atk.blurred
  const matchAttacked = fill ? atk.filledRestored : atk.blurredRestored
  const checks: Check[] = [
    {
      id: 'redetect',
      name: 'Re-detection on output',
      tool: 'detector, 2nd pass',
      status: fill ? 'pass' : 'fail',
      detail: fill ? `0 of ${n} impressions found again` : `${n} of ${n} still detected as fingerprints (0.62–0.81)`,
      measured: false,
    },
    {
      id: 'nfiq',
      name: 'Ridge quality in masked regions',
      tool: 'NIST NFIQ2',
      status: fill ? 'pass' : 'fail',
      detail: fill ? 'Max score 0, no ridge structure left' : 'Max score 31, usable ridge structure remains',
      measured: false,
    },
    {
      id: 'match',
      name: 'Match against original print',
      tool: 'ridge correlation, measured in browser',
      status: matchNow >= MATCH_LIMIT ? 'fail' : 'pass',
      detail: `Similarity ${matchNow.toFixed(2)} (recoverable at ≥ ${MATCH_LIMIT}; an unrelated print scores ${atk.unrelated.toFixed(2)})`,
      measured: true,
    },
    {
      id: 'deblur',
      name: 'Deblur attack, then re-match',
      tool: 'Richardson–Lucy restore, 40 rounds',
      status: matchAttacked >= MATCH_LIMIT ? 'fail' : 'pass',
      detail: fill
        ? `Similarity ${matchAttacked.toFixed(2)} after attack: nothing to restore`
        : `Similarity ${matchAttacked.toFixed(2)} after attack: ridge pattern recovered`,
      measured: true,
    },
    {
      id: 'halo',
      name: 'Ridges leaking past the mask edge',
      tool: 'band-pass energy in an 8 px ring',
      status: !fill ? 'fail' : atk.haloPadded < HALO_LIMIT ? 'pass' : 'fail',
      detail: fill
        ? `Ring energy ${atk.haloPadded.toFixed(4)} (limit ${HALO_LIMIT}). A box 12% too tight scores ${atk.haloTight.toFixed(3)}.`
        : 'No mask box: the whole print is still on the page',
      measured: true,
    },
    {
      id: 'layers',
      name: 'Hidden layers & PDF revisions',
      tool: 'pikepdf / PyMuPDF',
      status: 'pass',
      detail: '0 embedded originals, 0 earlier revisions, metadata stripped',
      measured: false,
    },
    {
      id: 'ids',
      name: 'ID re-scan on output text',
      tool: 'Aadhaar · VID · PAN detector',
      status: leaked === 0 ? 'pass' : 'fail',
      detail: leaked === 0 ? `0 identifiers left in ${texts.length + ignored.filter((i) => i.kind === 'ignored' && i.text).length} text spans` : `${leaked} identifiers still readable`,
      measured: true,
    },
  ]
  return {
    checks,
    verdict: checks.some((c) => c.status === 'fail') ? 'unsafe' : 'safe',
    counts: { prints: n, ids: texts.length, regions: regions.length, review, ignored: ignored.length },
  }
}
