/**
 * Manual subscription activation for Dnanir, mirroring the web panel exactly:
 * same durations, same request shape, same price suggestion from the admin's
 * plans. Pure — tested under node:test.
 */

export type Tier = 'BASIC' | 'PRO';
export type SaleType = '1_month' | '3_months' | '6_months' | '1_year' | 'lifetime';
export type PaymentMethod = 'cash' | 'transfer' | 'other';

export interface PlanLike {
  tier: Tier;
  isActive: boolean;
  price: number;
  currency: string;
  name: string;
  durationValue: number;
  durationUnit: 'day' | 'month' | 'year' | 'lifetime';
}

export interface ActivationDuration {
  key: '1m' | '3m' | '6m' | '1y' | 'life';
  /** Months covered; null for lifetime. */
  months: number | null;
  /** What PATCH /api/admin/users/:id expects as `proDuration`; null = lifetime. */
  request: { value: number; unit: 'month' | 'year' } | null;
  saleType: SaleType;
}

export const ACTIVATION_DURATIONS: readonly ActivationDuration[] = [
  { key: '1m', months: 1, request: { value: 1, unit: 'month' }, saleType: '1_month' },
  { key: '3m', months: 3, request: { value: 3, unit: 'month' }, saleType: '3_months' },
  { key: '6m', months: 6, request: { value: 6, unit: 'month' }, saleType: '6_months' },
  { key: '1y', months: 12, request: { value: 1, unit: 'year' }, saleType: '1_year' },
  { key: 'life', months: null, request: null, saleType: 'lifetime' },
];

export interface PriceSuggestion {
  amount: number;
  currency: string;
  /** exact: a plan of this tier and length · monthly: the tier's 1-month price × months · none: unknown. */
  source: 'exact' | 'monthly' | 'none';
}

function planMonths(plan: PlanLike): number | null {
  switch (plan.durationUnit) {
    case 'month':
      return plan.durationValue;
    case 'year':
      return plan.durationValue * 12;
    case 'day':
      return plan.durationValue % 30 === 0 ? plan.durationValue / 30 : null;
    case 'lifetime':
      return null;
  }
}

export function suggestPrice(plans: readonly PlanLike[], tier: Tier, duration: ActivationDuration): PriceSuggestion {
  const sameTier = plans.filter((p) => p.isActive && p.tier === tier);
  const exact = sameTier.find((p) => (duration.months === null ? p.durationUnit === 'lifetime' : planMonths(p) === duration.months));
  if (exact) return { amount: exact.price, currency: exact.currency || 'IQD', source: 'exact' };
  if (duration.months !== null) {
    const monthly = sameTier.find((p) => planMonths(p) === 1);
    if (monthly) return { amount: monthly.price * duration.months, currency: monthly.currency || 'IQD', source: 'monthly' };
  }
  return { amount: 0, currency: 'IQD', source: 'none' };
}

/** Body for PATCH /api/admin/users/:id that activates `tier` for `duration`. */
export function activationRequest(tier: Tier, duration: ActivationDuration): Record<string, unknown> {
  return duration.request ? { proDuration: duration.request, subscriptionTier: tier } : { isPro: tier === 'PRO', subscriptionTier: tier };
}
