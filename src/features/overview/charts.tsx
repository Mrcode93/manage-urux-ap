import { Card } from '@/components/ui';

import { barShares } from './domain/period';

/** Labelled horizontal bars (breakdowns). The value text is pre-formatted by the caller. */
export function BarList({ title, rows }: { title: string; rows: { key: string; label: string; value: number; display: string }[] }) {
  const shares = barShares(rows.map((r) => r.value));
  if (rows.length === 0) return null;
  return (
    <Card>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <div className="flex flex-col gap-3">
        {rows.map((r, i) => (
          <div key={r.key} className="flex flex-col gap-1.5" aria-label={`${r.label}: ${r.display}`}>
            <div className="flex items-center gap-3 text-[13px]">
              <span className="min-w-0 flex-1 truncate font-medium text-ink">{r.label}</span>
              <span className="text-ink-2">{r.display}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round((shares[i] ?? 0) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Daily totals as columns, latest day at the end of the line; hover shows the value. */
export function DailyColumns({ title, values, format }: { title: string; values: number[]; format?: (v: number) => string }) {
  const shares = barShares(values);
  if (values.length === 0) return null;
  return (
    <Card>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <div className="flex h-36 items-end gap-[3px]">
        {shares.map((share, i) => (
          <div key={i} className="group relative flex h-full flex-1 items-end" title={format ? format(values[i] ?? 0) : String(values[i] ?? 0)}>
            <div
              className="w-full rounded-t-[3px] bg-accent/80 transition-colors group-hover:bg-accent"
              style={{ height: `${Math.max(share * 100, values[i] ? 4 : 1)}%` }}
            />
          </div>
        ))}
      </div>
    </Card>
  );
}
