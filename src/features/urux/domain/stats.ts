/** Pure Urux dashboard math, mirroring how the web panel counts. */

export interface CodeLike {
  used: boolean;
  current_uses: number;
  expires_at?: string;
}

export type CodeState = 'available' | 'used' | 'expired';

export function codeState(code: CodeLike, now: Date): CodeState {
  if (code.used || code.current_uses > 0) return 'used';
  if (code.expires_at && new Date(code.expires_at).getTime() <= now.getTime()) return 'expired';
  return 'available';
}

export function countCodes(codes: readonly CodeLike[], now: Date): Record<CodeState, number> & { total: number } {
  const counts = { available: 0, used: 0, expired: 0, total: codes.length };
  for (const code of codes) counts[codeState(code, now)] += 1;
  return counts;
}

/** Activations whose timestamp falls on the same local calendar day as `now`. */
export function countActivationsToday(devices: readonly { activated_at?: string }[], now: Date): number {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const end = start + 24 * 60 * 60 * 1000;
  return devices.filter((d) => {
    if (!d.activated_at) return false;
    const t = new Date(d.activated_at).getTime();
    return t >= start && t < end;
  }).length;
}
