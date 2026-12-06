export const STAGES = ['idle', 'ocr', 'detect', 'mask', 'audit', 'done'] as const
export type Stage = (typeof STAGES)[number]
export const stageIndex = (s: Stage) => STAGES.indexOf(s)
export type Method = 'fill' | 'blur'

export type PrintItem = {
  kind: 'print'
  id: string
  x: number
  y: number
  w: number
  h: number
  seed: number
  conf: number
  label: string
  note?: string
  review?: boolean
  smudge?: boolean
}
export type TextItem = {
  kind: 'aadhaar' | 'vid' | 'pan'
  id: string
  x: number
  y: number
  size: number
  text: string
  conf: number
  label: string
  note?: string
  copy?: boolean
}
export type RegionItem = { kind: 'qr'; id: string; x: number; y: number; w: number; h: number; conf: number; label: string; note?: string; copy?: boolean }
export type IgnoredItem = {
  kind: 'ignored'
  id: string
  x: number
  y: number
  w: number
  h: number
  label: string
  reason: string
  text?: { value: string; x: number; y: number; size: number }
}
export type Item = PrintItem | TextItem | RegionItem | IgnoredItem

export type Sample = {
  id: string
  title: string
  subtitle: string
  file: string
  decor?: 'conveyance' | 'tenprint' | 'annex'
  // a real scanned page used as the background instead of drawn artwork; coordinates are in its units
  page?: { href: string; w: number; h: number; source: string }
  items: Item[]
}
