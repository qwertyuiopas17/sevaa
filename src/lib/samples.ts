import { AADHAAR_A, AADHAAR_B, AADHAAR_C, PAN_A, PAN_B, QUERY_NO, VID_A, group4, toBengali, toDevanagari } from './synthetic'
import type { Item, PrintItem, Sample } from './types'

export const TENPRINT_BLOCKS = [78, 420]
export const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little']
export const cellPos = (block: number, row: number, col: number) => ({ x: 40 + col * 108, y: TENPRINT_BLOCKS[block] + 122 + row * 106 })

// Real, official blank template (Govt of Punjab, published on ngdrs.gov.in, the national registration software also used by Jharkhand).
// Only the form is real. Every value written onto it below is synthetic. Coordinates are PDF points (612 x 1008).
const NGDRS_SOURCE = 'https://ngdrs.gov.in/NGDRS_Website/templates/punjab/Sale_Deed_template.pdf'

const fiveFingers = (who: string, y: number, seed: number): PrintItem[] =>
  FINGERS.map((f, k) => ({
    kind: 'print',
    id: `${who}-${k}`,
    x: 410 + k * 29,
    y,
    w: 25,
    h: 33,
    seed: seed + k,
    conf: Number((0.9 + ((k * 5 + seed) % 8) / 100).toFixed(2)),
    label: `${who === 'p1' ? 'First party' : 'Second party'} · ${f}`,
  }))

const tenPrintItems = (): Item[] => {
  const items: Item[] = []
  const people = ['Vendor', 'Purchaser']
  TENPRINT_BLOCKS.forEach((_, b) => {
    for (let row = 0; row < 2; row++)
      for (let col = 0; col < 5; col++) {
        const c = cellPos(b, row, col)
        const thumb = col === 0
        const smudge = b === 1 && row === 1 && col === 4
        const p: PrintItem = {
          kind: 'print',
          id: `tp-${b}-${row}-${col}`,
          x: c.x + (thumb ? 16 : 22),
          y: c.y + 20,
          w: thumb ? 68 : 56,
          h: thumb ? 72 : 68,
          seed: 101 + b * 40 + row * 10 + col,
          conf: smudge ? 0.47 : Number((0.93 + ((col * 7 + row * 3 + b) % 6) / 100).toFixed(2)),
          label: `${people[b]} · ${row === 0 ? 'L' : 'R'}. ${FINGERS[col]}`,
          smudge,
          review: smudge,
          note: smudge ? 'Smudged impression. Masked anyway, queued for human review.' : undefined,
        }
        items.push(p)
      }
    items.push({
      kind: 'ignored',
      id: `photo-${b}`,
      x: 40,
      y: TENPRINT_BLOCKS[b] + 14,
      w: 84,
      h: 96,
      label: 'face photograph',
      reason: 'Retained by policy (configurable)',
    })
  })
  return items
}

export const SAMPLES: Sample[] = [
  {
    id: 'conveyance',
    title: 'Sale deed, signature page',
    subtitle: 'Thumb impressions, Aadhaar in two scripts, PAN, registry seal',
    file: 'I-1603-04182-2019_p03.tif · 300 dpi · bilevel G4',
    decor: 'conveyance',
    items: [
      { kind: 'ignored', id: 'guilloche', x: 36, y: 24, w: 528, h: 92, label: 'e-stamp guilloche', reason: 'Ridge-like texture, rejected (score 0.11)' },
      {
        kind: 'ignored',
        id: 'query',
        x: 424,
        y: 205,
        w: 128,
        h: 13,
        label: 'query no.',
        reason: '12 digits but fails Verhoeff checksum, left unmasked',
        text: { value: group4(QUERY_NO), x: 428, y: 215, size: 9 },
      },
      { kind: 'pan', id: 'pan-a', x: 90, y: 288, size: 10.5, text: PAN_A, conf: 0.99, label: 'PAN · vendor' },
      { kind: 'aadhaar', id: 'aad-a', x: 318, y: 288, size: 10.5, text: group4(AADHAAR_A), conf: 0.99, label: 'Aadhaar · vendor' },
      {
        kind: 'aadhaar',
        id: 'aad-b',
        x: 172,
        y: 380,
        size: 10.5,
        text: toBengali(group4(AADHAAR_B)),
        conf: 0.97,
        label: 'Aadhaar · purchaser',
        note: 'Bengali numerals normalised before checksum',
      },
      { kind: 'print', id: 'lti-a', x: 206, y: 612, w: 70, h: 92, seed: 11, conf: 0.98, label: 'Vendor · L.T.I.' },
      {
        kind: 'print',
        id: 'lti-b',
        x: 476,
        y: 612,
        w: 70,
        h: 92,
        seed: 23,
        conf: 0.91,
        label: 'Purchaser · L.T.I.',
        note: 'Overlaps registry seal; seal kept legible',
      },
    ],
  },
  {
    id: 'tenprint',
    title: 'Photo & ten-print sheet',
    subtitle: 'Twenty impressions on one page, one of them smudged',
    file: 'I-1603-04182-2019_p13.tif · 200 dpi · grayscale',
    decor: 'tenprint',
    items: tenPrintItems(),
  },
  {
    id: 'annex',
    title: 'Annexed Aadhaar photocopy',
    subtitle: 'Card copy with VID and secure QR, self-attested thumb',
    file: 'I-1603-04182-2019_p14.tif · 200 dpi · photocopy',
    decor: 'annex',
    items: [
      { kind: 'ignored', id: 'card-photo', x: 96, y: 160, w: 96, h: 118, label: 'face photograph', reason: 'Retained by policy (configurable)' },
      { kind: 'aadhaar', id: 'aad-card', x: 196, y: 324, size: 22, text: group4(AADHAAR_A), conf: 0.98, label: 'Aadhaar · card face', copy: true },
      { kind: 'vid', id: 'vid-card', x: 232, y: 347, size: 10, text: group4(VID_A), conf: 0.95, label: 'VID · card face', copy: true },
      {
        kind: 'qr',
        id: 'qr-card',
        x: 414,
        y: 158,
        w: 96,
        h: 96,
        conf: 0.99,
        label: 'Secure QR',
        note: 'Encodes signed demographics and photo, so it is masked as well',
        copy: true,
      },
      { kind: 'print', id: 'lti-annex', x: 424, y: 440, w: 72, h: 94, seed: 11, conf: 0.97, label: 'Vendor · L.T.I. (attestation)' },
    ],
  },
  {
    id: 'ngdrs-1',
    title: 'NGDRS sale deed, p. 1',
    subtitle: 'Official government template; synthetic Aadhaar (incl. Hindi numerals), PAN and phone filled in',
    file: 'Sale_Deed_template.pdf p.1 · ngdrs.gov.in · real blank form',
    page: { href: '/real/ngdrs_p1.png', w: 612, h: 1008, source: NGDRS_SOURCE },
    items: [
      {
        kind: 'ignored',
        id: 'mob-seller',
        x: 372,
        y: 495,
        w: 70,
        h: 13,
        label: 'mobile no.',
        reason: 'Phone number, not an identifier: left as is',
        text: { value: '98300 12345', x: 374, y: 505, size: 9.5 },
      },
      { kind: 'aadhaar', id: 'aad-seller', x: 393, y: 528, size: 9.5, text: group4(AADHAAR_A), conf: 0.99, label: 'Aadhaar · seller' },
      { kind: 'pan', id: 'pan-seller', x: 360, y: 552, size: 9.5, text: PAN_A, conf: 0.99, label: 'PAN · seller' },
      { kind: 'aadhaar', id: 'aad-identifier', x: 392, y: 638, size: 9.5, text: group4(AADHAAR_C), conf: 0.98, label: 'Aadhaar · identifier' },
      {
        kind: 'aadhaar',
        id: 'aad-buyer',
        x: 390,
        y: 730,
        size: 9.5,
        text: toDevanagari(group4(AADHAAR_B)),
        conf: 0.96,
        label: 'Aadhaar · purchaser',
        note: 'Written in Hindi numerals, normalised before the checksum',
      },
      { kind: 'pan', id: 'pan-buyer', x: 354, y: 758, size: 9.5, text: PAN_B, conf: 0.99, label: 'PAN · purchaser' },
      { kind: 'vid', id: 'vid-witness', x: 396, y: 852, size: 8.5, text: group4(VID_A), conf: 0.95, label: 'VID · witness', note: 'A VID was written instead of Aadhaar; masked too' },
    ],
  },
  {
    id: 'ngdrs-4',
    title: 'NGDRS sale deed, p. 4',
    subtitle: 'Official template’s own “thumb impression” and “all five fingers” lines, with synthetic prints',
    file: 'Sale_Deed_template.pdf p.4 · ngdrs.gov.in · real blank form',
    page: { href: '/real/ngdrs_p4.png', w: 612, h: 1008, source: NGDRS_SOURCE },
    items: [
      { kind: 'print', id: 'w1', x: 440, y: 472, w: 34, h: 44, seed: 41, conf: 0.97, label: 'Witness 1 · thumb' },
      { kind: 'print', id: 'w2', x: 446, y: 519, w: 34, h: 44, seed: 52, conf: 0.95, label: 'Witness 2 · thumb' },
      ...fiveFingers('p1', 566, 61),
      ...fiveFingers('p2', 612, 71),
    ],
  },
]
