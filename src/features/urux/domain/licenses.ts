/** Pure Urux license and code rules. Tested under node:test. */

export type LicenseState = 'active' | 'expired' | 'revoked';

export interface LicenseLike {
  status?: LicenseState;
  is_active: boolean;
  expires_at?: string;
}

/** Trusts an explicit server status; otherwise derives it from the flags and expiry. */
export function licenseState(license: LicenseLike, now: Date): LicenseState {
  if (license.status) return license.status;
  if (!license.is_active) return 'revoked';
  if (license.expires_at && new Date(license.expires_at).getTime() <= now.getTime()) return 'expired';
  return 'active';
}

/** Whole days left until expiry (0 when past); undefined for lifetime licenses. */
export function daysLeft(expiresAt: string | undefined, now: Date): number | undefined {
  if (!expiresAt) return undefined;
  const ms = new Date(expiresAt).getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

export type CodeKind = 'lifetime' | 'custom' | 'custom-lifetime' | 'first-activation';

/** Which inputs a code type needs, mirroring the web panel's form. */
export function codeNeeds(type: CodeKind): { features: boolean; days: boolean } {
  return { features: type === 'custom' || type === 'custom-lifetime', days: type === 'custom' };
}

/** Validates the code form; returns the first problem's key or undefined when it can be submitted. */
export function codeFormError(input: { type: CodeKind; features: readonly string[]; days: number; quantity: number }): 'features' | 'days' | 'quantity' | undefined {
  const needs = codeNeeds(input.type);
  if (needs.features && input.features.length === 0) return 'features';
  if (needs.days && !(Number.isInteger(input.days) && input.days > 0)) return 'days';
  if (!(Number.isInteger(input.quantity) && input.quantity >= 1 && input.quantity <= 100)) return 'quantity';
  return undefined;
}
