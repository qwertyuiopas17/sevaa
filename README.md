# Anguli — biometric leakage control for public deed archives

Prototype for the Seva First Innovation Challenge (theme: Surakshit Bharat, Track A).

Fraudsters download registered land deeds from state portals, lift the thumb impressions and cast rubber or polymer clones to drain bank accounts through the Aadhaar Enabled Payment System (AePS). Anguli masks fingerprints, Aadhaar, VID, PAN and secure QR codes on old scanned deed archives, then audits every page to prove the prints can no longer be matched. It also gives already-exposed citizens a safe way to check their exposure and lock their biometrics.

**No real person's deed, Aadhaar number or fingerprint is used.** The only real document is a blank official government form; every value on it is synthetic.

## What is in the prototype

| Screen | What it does | Status |
|---|---|---|
| Workbench | Three synthetic deed pages, before/after slider, detection overlays, opaque fill vs blur comparison, leakage audit, JSON audit export | Identifier detection and masking are real; fingerprint positions and image metrics are illustrative |
| Archive batch | Legacy TIFF archive run across five registration offices, human review queue with fail-safe policy | Simulated |
| Attack test (in Workbench) | Tries to undo each mask on a synthetic print rendered as pixels (Richardson–Lucy deblur), measures how much ridge pattern comes back, and checks for ridges leaking past the mask edge | **Measured in the browser** |
| Real-form samples | Official blank NGDRS sale-deed template (Govt of Punjab, [ngdrs.gov.in](https://ngdrs.gov.in/NGDRS_Website/templates/punjab/Sale_Deed_template.pdf)) with synthetic Aadhaar, PAN, VID and prints written onto its own blank lines | Real form, synthetic data |
| Citizen check | Deed lookup, OTP step, result in English, Bengali and Hindi, rate-limited; **exposure certificate** with a registry-signed code, **refund kit** (3-working-day deadline under RBI/2017-18/15, bank letter in 3 languages), certificate verification for banks | Demo data, real logic |
| Bank check | Registry shares keyed hashes (HMAC-SHA256) of exposed Aadhaar numbers; an AePS withdrawal by an exposed customer gets an extra check (OTP, branch, or daily cap) even below the ₹5,000 OTP limit | Demo data, real logic |
| Test suite | 26 runnable tests (identifiers, attack test, bank rules, scrambled codes, working days, certificate codes, rate limiting) plus 16 backend tests listed | 26 / 26 pass |

See [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) for the full plan: progress, architecture, remaining phases, test matrix, metrics, risks and sources.

## Run locally

Requires Node 22 and pnpm (or npm).

```bash
pnpm install
pnpm dev
```

Then open http://localhost:5173.

## Stack

React 19, Vite, Tailwind CSS v4, TypeScript. Planned backend: Python, FastAPI, YOLO, PaddleOCR/Tesseract, NIST NFIQ2, SourceAFIS.
