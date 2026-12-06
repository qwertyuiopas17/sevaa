// Attack test: really tries to undo a mask on a synthetic print rendered as pixels, and measures what comes back.
// Values: 0 = white paper, 1 = full ink. Images are square, side n, row-major.

export type Img = { n: number; px: Float32Array }

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Print = Img & { cx: number; cy: number; rx: number; ry: number }

// Loop-type ridge pattern inside an ellipse: ridge period ~7 px, like a thumb scanned at ~300 dpi.
export function renderPrint(n: number, seed: number): Print {
  const r = rng(seed)
  const cx = n * (0.46 + r() * 0.08)
  const cy = n * (0.48 + r() * 0.06)
  const rx = n * 0.3
  const ry = n * 0.38
  const period = 7
  const twist = 0.6 + r() * 0.5
  const phase = r() * 6.28
  const px = new Float32Array(n * n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (x - cx) / rx
      const dy = (y - cy) / ry
      const e = dx * dx + dy * dy
      if (e > 1) continue
      const d = Math.hypot(x - cx, (y - cy) * 0.8) + twist * 6 * Math.sin(Math.atan2(y - cy, x - cx) * 2 + phase)
      const ridge = 0.5 + 0.5 * Math.cos((2 * Math.PI * d) / period)
      const edge = Math.min(1, (1 - e) * 6) // ink fades at the rim
      px[y * n + x] = ridge * edge * 0.9
    }
  return { n, px, cx, cy, rx, ry }
}

function kernel(sigma: number) {
  const r = Math.ceil(sigma * 3)
  const k = new Float32Array(2 * r + 1)
  let s = 0
  for (let i = -r; i <= r; i++) s += k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma))
  return k.map((v) => v / s)
}

// Separable Gaussian blur, edges clamped.
export function blur(img: Img, sigma: number): Img {
  const { n, px } = img
  const k = kernel(sigma)
  const r = (k.length - 1) / 2
  const tmp = new Float32Array(n * n)
  const out = new Float32Array(n * n)
  const c = (v: number) => (v < 0 ? 0 : v >= n ? n - 1 : v)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0
      for (let i = -r; i <= r; i++) s += k[i + r] * px[y * n + c(x + i)]
      tmp[y * n + x] = s
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0
      for (let i = -r; i <= r; i++) s += k[i + r] * tmp[c(y + i) * n + x]
      out[y * n + x] = s
    }
  return { n, px: out }
}

// What a published copy really is: 8-bit pixels plus a little scanner noise.
export function publish(img: Img, seed = 7): Img {
  const r = rng(seed)
  const px = img.px.map((v) => {
    const noise = (r() + r() + r() - 1.5) * 0.01
    return Math.round(Math.min(1, Math.max(0, v + noise)) * 255) / 255
  })
  return { n: img.n, px }
}

// Opaque fill over the box [x0, y0, x1, y1).
export function fillBox(img: Img, box: Box): Img {
  const px = img.px.slice()
  for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) px[y * img.n + x] = 1
  return { n: img.n, px }
}

// Attacker: Richardson-Lucy deconvolution, assuming they guess the blur strength (the worst case for us).
export function deblur(img: Img, sigma: number, iterations = 40): Img {
  const eps = 1e-4
  const obs = img.px.map((v) => v + eps)
  let est: Img = { n: img.n, px: Float32Array.from(obs) }
  for (let it = 0; it < iterations; it++) {
    const conv = blur(est, sigma)
    const ratio = { n: img.n, px: obs.map((o, i) => o / (conv.px[i] + eps)) }
    const back = blur(ratio, sigma)
    est = { n: img.n, px: est.px.map((v, i) => Math.min(1.5, v * back.px[i])) }
  }
  return est
}

// Ridge detail only: difference of two blurs keeps the ~7 px ridge band and drops the overall blob shape.
function ridges(img: Img): Float32Array {
  const wide = blur(img, 3.0).px
  return blur(img, 0.8).px.map((v, i) => v - wide[i])
}

// Pearson correlation of ridge detail inside the print's ellipse. A flat region (opaque fill) carries none: 0.
export function similarity(original: Print, candidate: Img): number {
  const { n, cx, cy, rx, ry } = original
  const ra = ridges(original)
  const rb = ridges(candidate)
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, m = 0
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (x - cx) / rx
      const dy = (y - cy) / ry
      if (dx * dx + dy * dy > 0.8) continue
      const a = ra[y * n + x]
      const b = rb[y * n + x]
      sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; m++
    }
  const va = saa - (sa * sa) / m
  const vb = sbb - (sb * sb) / m
  if (va < 1e-9 || vb < 1e-9) return 0
  return Math.max(0, (sab - (sa * sb) / m) / Math.sqrt(va * vb))
}

export type Box = { x0: number; y0: number; x1: number; y1: number }

// Detector box around the ellipse, grown (pad > 0) or shrunk (pad < 0) by a share of its size.
export function boxFor(p: Print, pad: number): Box {
  const w = p.rx * 2
  const h = p.ry * 2
  const c = (v: number) => Math.max(0, Math.min(p.n, Math.round(v)))
  return { x0: c(p.cx - p.rx - w * pad), y0: c(p.cy - p.ry - h * pad), x1: c(p.cx + p.rx + w * pad), y1: c(p.cy + p.ry + h * pad) }
}

// Halo check, run without the original: ridge texture (band-pass energy) in a ring just outside the mask,
// compared with plain paper. The box itself is blanked first so its own edge doesn't count as texture.
export function haloEnergy(masked: Img, box: Box, ring = 8): number {
  const { n } = masked
  const px = masked.px.slice()
  for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) px[y * n + x] = 0
  const img = { n, px }
  const wide = blur(img, 3.5).px
  const dog = blur(img, 1.2).px.map((v, i) => v - wide[i])
  let s = 0
  let m = 0
  for (let y = Math.max(0, box.y0 - ring); y < Math.min(n, box.y1 + ring); y++)
    for (let x = Math.max(0, box.x0 - ring); x < Math.min(n, box.x1 + ring); x++) {
      if (x >= box.x0 && x < box.x1 && y >= box.y0 && y < box.y1) continue
      s += dog[y * n + x] ** 2
      m++
    }
  return m ? Math.sqrt(s / m) : 0
}

export const HALO_LIMIT = 0.02
export const MATCH_LIMIT = 0.5 // correlation at or above this: the ridge pattern is treated as recoverable

export type AttackResult = {
  sigma: number
  blurred: number
  blurredRestored: number
  filled: number
  filledRestored: number
  unrelated: number // a different synthetic print scored against the original: what "no match" looks like
  haloTight: number
  haloPadded: number
  images: { original: Img; blurred: Img; restored: Img; filled: Img }
}

const cache = new Map<number, AttackResult>()

export function runAttack(seed = 11, sigma = 2.3, n = 128): AttackResult {
  const hit = cache.get(seed)
  if (hit) return hit
  const original = renderPrint(n, seed)
  const blurred = publish(blur(original, sigma))
  const restored = deblur(blurred, sigma)
  // order matters: scan -> mask -> publish, so the fill is applied to the scanned copy and stays perfectly flat
  const scanned = publish(original)
  const padded = boxFor(original, 0.12)
  const filled = fillBox(scanned, padded)
  const filledRestored = deblur(filled, sigma)
  const tight = boxFor(original, -0.12)
  const result: AttackResult = {
    sigma,
    blurred: similarity(original, blurred),
    blurredRestored: similarity(original, restored),
    filled: similarity(original, filled),
    filledRestored: similarity(original, filledRestored),
    unrelated: similarity(original, renderPrint(n, seed + 1000)),
    haloTight: haloEnergy(fillBox(scanned, tight), tight),
    haloPadded: haloEnergy(filled, padded),
    images: { original, blurred, restored, filled },
  }
  cache.set(seed, result)
  return result
}
