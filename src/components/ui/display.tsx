import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { AppButton } from './controls';
import { Icon, type IconName } from './Icon';

/** One number on a dashboard. */
export function StatTile({ label, value, icon, hint }: { label: string; value: string; icon?: IconName; hint?: string }) {
  return (
    <div className="card flex flex-col gap-3 p-4" aria-label={`${label}: ${value}`}>
      <div className="flex items-center gap-2">
        {icon ? (
          <span className="inline-flex size-8 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <Icon name={icon} size={16} />
          </span>
        ) : null}
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink-2">{label}</span>
      </div>
      <span className="truncate text-[26px] font-semibold leading-8 tracking-tight text-ink" title={value}>
        {value}
      </span>
      {hint ? <span className="text-xs text-ink-3">{hint}</span> : null}
    </div>
  );
}

/** Responsive grid of stat tiles. */
export function StatGrid({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 ${className}`}>{children}</div>;
}

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
}

/** One row of a list; inside a RowList the rows share one surface. */
export function ListRow({ title, subtitle, icon, leading, trailing, onPress, chevron = !!onPress }: ListRowProps) {
  const body = (
    <>
      {leading ??
        (icon ? (
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface text-accent">
            <Icon name={icon} size={18} />
          </span>
        ) : null)}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold text-ink">{title}</span>
        {subtitle ? <span className="line-clamp-2 text-[13px] text-ink-2">{subtitle}</span> : null}
      </span>
      {trailing ? <span className="flex shrink-0 items-center gap-2">{trailing}</span> : null}
      {chevron ? <Icon name="chevronForward" size={16} color="textTertiary" /> : null}
    </>
  );
  const cls = 'flex w-full min-h-14 items-center gap-3 px-4 py-3 text-start bg-background';
  if (!onPress) return <div className={cls}>{body}</div>;
  return (
    <button type="button" onClick={onPress} className={`${cls} transition-colors hover:bg-surface/70`}>
      {body}
    </button>
  );
}

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

const TONE: Record<BadgeTone, string> = {
  neutral: 'bg-surface text-ink-2',
  accent: 'bg-accent/10 text-accent',
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/14 text-warning',
  danger: 'bg-danger/10 text-danger',
};

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  return <span className={`inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ${TONE[tone]}`}>{label}</span>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mt-2 flex items-center gap-3">
      <h2 className="flex-1 text-[13px] font-semibold uppercase tracking-wide text-ink-2">{children}</h2>
      {action}
    </div>
  );
}

export function Skeleton({ width = '100%', height = 12, radius = 'md', className = '' }: { width?: number | string; height?: number; radius?: 'md' | 'full'; className?: string }) {
  return <span className={`block animate-shimmer bg-muted ${radius === 'full' ? 'rounded-full' : 'rounded-md'} ${className}`} style={{ width, height }} />;
}

export function SkeletonRow() {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <Skeleton width={36} height={36} />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton width="40%" height={12} />
        <Skeleton width="25%" height={10} />
      </div>
    </div>
  );
}

export function SkeletonTile() {
  return (
    <div className="card flex flex-col gap-4 p-4">
      <Skeleton width="55%" height={12} />
      <Skeleton width="40%" height={22} />
    </div>
  );
}

export function SkeletonCard({ lines = 2 }: { lines?: number; action?: boolean }) {
  return (
    <div className="card flex flex-col gap-3 p-5">
      <Skeleton width="35%" height={14} />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={`${85 - i * 15}%`} height={10} />
      ))}
    </div>
  );
}

export function ShimmerGroup({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export type LoadingVariant = 'list' | 'stats' | 'detail' | 'cards' | 'chips';

/** Skeleton shaped like the content that is loading. */
export function LoadingState({ variant = 'list', rows = 6 }: { variant?: LoadingVariant; rows?: number; inset?: boolean }) {
  const { t } = useTranslation();
  const rowList = (n: number) =>
    n > 0 ? (
      <div className="card divide-y divide-line overflow-hidden">
        {Array.from({ length: n }, (_, i) => (
          <SkeletonRow key={i} />
        ))}
      </div>
    ) : null;
  let body: ReactNode;
  switch (variant) {
    case 'stats':
      body = (
        <>
          <StatGrid>
            {Array.from({ length: 4 }, (_, i) => (
              <SkeletonTile key={i} />
            ))}
          </StatGrid>
          {rowList(Math.min(rows, 3))}
        </>
      );
      break;
    case 'detail':
      body = (
        <>
          <div className="card flex items-center gap-4 p-5">
            <Skeleton width={56} height={56} radius="full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton width="30%" height={16} />
              <Skeleton width="20%" height={10} />
            </div>
          </div>
          <SkeletonCard lines={3} />
          {rowList(Math.min(rows, 3))}
        </>
      );
      break;
    case 'cards':
      body = (
        <div className="grid gap-3 lg:grid-cols-2">
          {Array.from({ length: Math.max(2, Math.min(rows, 4)) }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      );
      break;
    case 'chips':
      body = (
        <div className="flex flex-wrap gap-2">
          {[72, 96, 64, 110, 84, 70].slice(0, rows).map((w, i) => (
            <Skeleton key={i} width={w} height={32} radius="full" />
          ))}
        </div>
      );
      break;
    default:
      body = rowList(rows);
  }
  return (
    <div role="progressbar" aria-label={t('common.loading')} className="flex flex-col gap-3">
      {body}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-danger/10 text-danger">
        <Icon name="info" size={22} />
      </span>
      <p className="max-w-md text-sm text-ink-2">{message}</p>
      {onRetry ? <AppButton label={t('common.retry')} variant="secondary" size="sm" icon="refresh" onPress={onRetry} /> : null}
    </div>
  );
}

export function EmptyState({ message, icon = 'inbox' }: { message: string; icon?: IconName }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-surface text-ink-3">
        <Icon name={icon} size={22} />
      </span>
      <p className="text-sm text-ink-2">{message}</p>
    </div>
  );
}

/** Label / value pair for detail screens. */
export function InfoRow({ label, value, mono }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <span className="text-[13px] text-ink-2">{label}</span>
      <span className={`min-w-0 break-words text-end text-sm font-medium text-ink ${mono ? 'font-mono text-[13px]' : ''}`}>{value}</span>
    </div>
  );
}
