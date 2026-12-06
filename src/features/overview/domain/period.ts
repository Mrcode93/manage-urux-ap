/**
 * Reporting periods for the accounting screens, the same set as the web
 * panels, computed in the device's local time. Pure — tested under node:test.
 */
export const PERIODS = ['this_month', 'last_month', 'last_30', 'this_year', 'all'] as const;
export type PeriodKey = (typeof PERIODS)[number];

export interface PeriodRange {
  /** Local start of the first day (ISO), absent for "all". */
  from?: string;
  /** Local end of the last day (ISO), absent for "all". */
  to?: string;
  /** Number of calendar days covered; 0 for "all". */
  days: number;
}

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
const span = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY) + 1;

export function periodRange(key: PeriodKey, now: Date): PeriodRange {
  switch (key) {
    case 'this_month': {
      const from = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: from.toISOString(), to: endOfDay(now).toISOString(), days: span(from, now) };
    }
    case 'last_month': {
      const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const to = new Date(now.getFullYear(), now.getMonth(), 0);
      return { from: from.toISOString(), to: endOfDay(to).toISOString(), days: span(from, to) };
    }
    case 'last_30': {
      const from = startOfDay(new Date(now.getTime() - 29 * DAY));
      return { from: from.toISOString(), to: endOfDay(now).toISOString(), days: 30 };
    }
    case 'this_year': {
      const from = new Date(now.getFullYear(), 0, 1);
      return { from: from.toISOString(), to: endOfDay(now).toISOString(), days: span(from, now) };
    }
    case 'all':
      return { days: 0 };
  }
}

/** Percentage change vs a previous value, rounded; undefined when there is nothing to compare. */
export function changePercent(current: number, previous: number | undefined): number | undefined {
  if (previous === undefined || previous <= 0) return undefined;
  return Math.round(((current - previous) / previous) * 100);
}

/** Each bucket's share of the largest one (0–1), for simple bar lists. */
export function barShares(values: readonly number[]): number[] {
  const max = Math.max(0, ...values);
  return values.map((v) => (max > 0 ? Math.max(0, v) / max : 0));
}

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * One total per calendar day of the range (0 when nothing sold), oldest first.
 * Long ranges ("this year", "all") return nothing: daily columns stop being readable.
 */
export function dailySeries(rows: readonly { _id: string; total: number }[], range: PeriodRange, maxDays = 62): number[] {
  if (!range.from || range.days <= 0 || range.days > maxDays) return [];
  const totals = new Map(rows.map((r) => [r._id, r.total]));
  const start = new Date(range.from);
  const out: number[] = [];
  for (let i = 0; i < range.days; i++) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    out.push(totals.get(dayKey(day)) ?? 0);
  }
  return out;
}

/** The range as local calendar days (YYYY-MM-DD), for APIs that filter by date rather than instant. */
export function dayBounds(range: PeriodRange): { dateFrom?: string; dateTo?: string } {
  return {
    dateFrom: range.from ? dayKey(new Date(range.from)) : undefined,
    dateTo: range.to ? dayKey(new Date(range.to)) : undefined,
  };
}
