// Keyed hash (HMAC-SHA256) via the browser's Web Crypto. Turns an Aadhaar number into a code that can't be reversed or guessed without the key.
// shortcut: demo key lives in the code; in production the registry keeps it in a hardware security module and shares it only with the payment switch.
export const DEMO_REGISTRY_KEY = 'anguli-demo-registry-key'

export async function hmacHex(key: string, message: string): Promise<string> {
  const enc = new TextEncoder()
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(message)))
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('')
}
