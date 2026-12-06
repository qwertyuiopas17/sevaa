import { DEMO_REGISTRY_KEY, hmacHex } from './hmac'

// NPCI step-up rule (circular of 12 Jun 2026 as reported): AePS cash withdrawals above this need an Aadhaar OTP too.
export const OTP_LIMIT = 5000
export const EXPOSED_DAILY_CAP = 2000

export type Policy = 'otp' | 'branch' | 'cap'
export type Decision = { action: 'allow' | 'otp' | 'branch' | 'block'; reason: string }

// Only the digits count, so "4821 7730 5194" and "482177305194" give the same code.
export const exposureToken = (aadhaar: string, key = DEMO_REGISTRY_KEY) => hmacHex(key, aadhaar.replace(/\D/g, ''))

export function decide(amount: number, exposed: boolean, policy: Policy, withdrawnToday = 0): Decision {
  if (!(amount > 0)) return { action: 'block', reason: 'Enter an amount above ₹0' }
  if (!exposed)
    return amount > OTP_LIMIT
      ? { action: 'otp', reason: `Standard rule: OTP above ₹${OTP_LIMIT.toLocaleString('en-IN')}` }
      : { action: 'allow', reason: `Not on the exposure list, and ₹${OTP_LIMIT.toLocaleString('en-IN')} or less: fingerprint alone` }
  if (policy === 'otp') return { action: 'otp', reason: 'Fingerprints were on a public deed: OTP for every amount, not just above ₹5,000' }
  if (policy === 'branch') return { action: 'branch', reason: 'Fingerprints were on a public deed: verify once at the branch, kiosk withdrawal paused' }
  return withdrawnToday + amount <= EXPOSED_DAILY_CAP
    ? { action: 'allow', reason: `Within the ₹${EXPOSED_DAILY_CAP.toLocaleString('en-IN')} daily cap for exposed customers` }
    : { action: 'block', reason: `Would exceed the ₹${EXPOSED_DAILY_CAP.toLocaleString('en-IN')} daily cap for exposed customers` }
}
