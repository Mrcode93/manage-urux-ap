/** Promo code helpers. Pure — tested under node:test. */

// No 0/O or 1/I/L: codes get read out loud and typed by hand.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function randomCode(length = 8, random: () => number = Math.random): string {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[Math.floor(random() * ALPHABET.length)] ?? 'X';
  return out;
}

/** Codes are case-insensitive for users; store them upper-case without spaces. */
export function normalizeCode(input: string): string {
  return input.replace(/\s+/g, '').toUpperCase();
}

export type PromoState = 'active' | 'expired' | 'used' | 'inactive';

export function promoState(code: { isActive: boolean; usedCount: number; maxUses: number; expiresAt?: string }, now: Date): PromoState {
  // The server switches a code off once it's used up; "used up" says more than "disabled".
  if (code.usedCount >= code.maxUses) return 'used';
  if (!code.isActive) return 'inactive';
  if (code.expiresAt && new Date(code.expiresAt).getTime() <= now.getTime()) return 'expired';
  return 'active';
}
