import { useId, useMemo } from 'react'
import Decor from './Decor'
import Fingerprint from './Fingerprint'
import { maskValue } from '../lib/pii'
import { qrCells } from '../lib/random'
import { stageIndex, type Item, type Method, type Sample, type Stage } from '../lib/types'

type Props = { sample: Sample; layer: 'before' | 'after'; stage: Stage; method: Method; showBoxes: boolean }

const MONO = "'IBM Plex Mono', 'Noto Sans Bengali', monospace"

function textBox(i: { x: number; y: number; size: number; text: string }) {
  return { x: i.x - 3, y: i.y - i.size * 0.92, w: i.text.length * i.size * 0.61 + 6, h: i.size * 1.24 }
}

function bbox(item: Item) {
  if (item.kind === 'aadhaar' || item.kind === 'vid' || item.kind === 'pan') return textBox(item)
  const r = item as Exclude<Item, { kind: 'aadhaar' | 'vid' | 'pan' }>
  return { x: r.x, y: r.y, w: r.w, h: r.h }
}

function Qr({ x, y, w }: { x: number; y: number; w: number }) {
  const cells = useMemo(() => qrCells(42), [])
  const c = w / cells.length
  return (
    <g>
      <rect x={x} y={y} width={w} height={w} fill="#F4F2EE" />
      {cells.flatMap((row, r) =>
        row.map((on, k) => (on ? <rect key={`${r}-${k}`} x={x + k * c} y={y + r * c} width={c + 0.15} height={c + 0.15} fill="#2F2C28" /> : null)),
      )}
    </g>
  )
}

function MaskBlock({ x, y, w, h, label = 'MASKED' }: { x: number; y: number; w: number; h: number; label?: string }) {
  const pad = Math.max(w, h) * 0.12
  return (
    <g>
      <rect x={x - pad} y={y - pad} width={w + pad * 2} height={h + pad * 2} fill="#1B1A17" rx={2} />
      <text x={x + w / 2} y={y + h / 2 - 2} textAnchor="middle" fontFamily={MONO} fontSize={Math.min(8.5, w / 9.5)} fill="#F4EFE6" letterSpacing={1}>
        BIOMETRIC
      </text>
      <text x={x + w / 2} y={y + h / 2 + 9} textAnchor="middle" fontFamily={MONO} fontSize={Math.min(8.5, w / 9.5)} fill="#F4EFE6" letterSpacing={1}>
        {label}
      </text>
    </g>
  )
}

export default function DeedCanvas({ sample, layer, stage, method, showBoxes }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const si = stageIndex(stage)
  const masked = layer === 'after' && si >= stageIndex('mask')
  const boxes = layer === 'after' && showBoxes && si >= stageIndex('detect')
  const scanning = layer === 'after' && stage === 'ocr'
  const W = sample.page?.w ?? 600
  const H = sample.page?.h ?? 840

  const renderItem = (item: Item) => {
    const copy = 'copy' in item && item.copy ? `url(#copy${uid})` : undefined
    if (item.kind === 'print') {
      if (masked && method === 'fill') return <MaskBlock key={item.id} x={item.x} y={item.y} w={item.w} h={item.h} />
      const fp = <Fingerprint x={item.x} y={item.y} w={item.w} h={item.h} seed={item.seed} smudge={item.smudge} />
      if (masked && method === 'blur')
        return (
          <g key={item.id} filter={`url(#blur${uid})`}>
            {fp}
          </g>
        )
      return <g key={item.id}>{fp}</g>
    }
    if (item.kind === 'qr') {
      if (masked) return <MaskBlock key={item.id} x={item.x} y={item.y} w={item.w} h={item.h} label="QR MASKED" />
      return (
        <g key={item.id} filter={copy}>
          <Qr x={item.x} y={item.y} w={item.w} />
        </g>
      )
    }
    if (item.kind === 'ignored') {
      if (!item.text) return null
      return (
        <text key={item.id} x={item.text.x} y={item.text.y} fontFamily={MONO} fontSize={item.text.size} fill="#5B554B">
          {item.text.value}
        </text>
      )
    }
    const b = textBox(item)
    return (
      <g key={item.id} filter={masked ? undefined : copy}>
        {masked && <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="#2F6B4F" opacity={0.12} rx={2} />}
        <text x={item.x} y={item.y} fontFamily={MONO} fontSize={item.size} fill="#2B2824" fontWeight={item.size > 16 ? 500 : 400}>
          {masked ? maskValue(item.text) : item.text}
        </text>
      </g>
    )
  }

  const renderBox = (item: Item) => {
    const b = bbox(item)
    const ignored = item.kind === 'ignored'
    const review = item.kind === 'print' && item.review
    const color = ignored ? '#8A8376' : review ? '#A86B12' : '#B4232C'
    const tag = ignored ? `ignored · ${item.label}` : `${item.label} ${item.conf.toFixed(2)}`
    const tagW = tag.length * 4.6 + 8
    const tagY = b.y - 12 < 2 ? b.y + b.h : b.y - 12
    const small = b.w < 40 // five-finger rows: tags would overlap, the Findings list carries the labels
    return (
      <g key={`box-${item.id}`} className="anim-fade">
        <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke={color} strokeWidth={1.3} strokeDasharray={ignored ? '3 3' : undefined} rx={1.5} />
        {!small && (
          <>
            <rect x={b.x} y={tagY} width={tagW} height={11} fill={color} rx={1.5} />
            <text x={b.x + 4} y={tagY + 8} fontFamily="'IBM Plex Mono', monospace" fontSize={7.6} fill="#FFFFFF">
              {tag}
            </text>
          </>
        )}
      </g>
    )
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${sample.title}, ${layer === 'before' ? 'as published' : 'masked public copy'}`}>
      <defs>
        <filter id={`blur${uid}`} x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation="2.3" />
        </filter>
        <filter id={`copy${uid}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="noise" />
          <feColorMatrix in="noise" type="saturate" values="0" result="grain" />
          <feComposite in="SourceGraphic" in2="grain" operator="arithmetic" k1="0" k2="1" k3="0.16" k4="-0.08" />
        </filter>
        <linearGradient id={`scan${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2F6B4F" stopOpacity="0" />
          <stop offset="1" stopColor="#2F6B4F" stopOpacity="0.28" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="#FBF8F1" />
      {sample.page && <image href={sample.page.href} x={0} y={0} width={W} height={H} />}
      {sample.decor && <Decor decor={sample.decor} layer="under" uid={uid} />}
      {sample.items.map(renderItem)}
      {sample.decor && <Decor decor={sample.decor} layer="over" uid={uid} />}
      {boxes && sample.items.map(renderBox)}
      {scanning && (
        <g className="scanline">
          <rect x={0} y={-60} width={W} height={60} fill={`url(#scan${uid})`} />
          <rect x={0} y={0} width={W} height={1.5} fill="#2F6B4F" opacity={0.7} />
        </g>
      )}
    </svg>
  )
}
