import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState, ErrorState, LoadingState, RowList, type IconName, type LoadingVariant } from '@/components/ui';

import { useErrorText } from './feedback';

/**
 * The loading → error → empty → rows sequence every list page shares. Rows sit
 * on one surface (a RowList) unless `bare` is set (cards, grids).
 */
export function ListBody<T>({
  query,
  rows,
  render,
  emptyIcon = 'inbox',
  emptyMessage,
  loading = 'list',
  bare,
  className = '',
}: {
  query: { isLoading: boolean; error: unknown; refetch: () => unknown };
  rows: readonly T[] | undefined;
  render: (row: T, index: number) => ReactNode;
  emptyIcon?: IconName;
  emptyMessage?: string;
  loading?: LoadingVariant;
  /** Render rows without the shared surface (they bring their own). */
  bare?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  if (query.isLoading) return <LoadingState variant={loading} />;
  if (query.error) return <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />;
  if (!rows?.length)
    return (
      <div className="card">
        <EmptyState message={emptyMessage ?? t('common.empty')} icon={emptyIcon} />
      </div>
    );
  if (bare) return <div className={className || 'flex flex-col gap-3'}>{rows.map(render)}</div>;
  return <RowList className={className}>{rows.map(render)}</RowList>;
}

/** Copies text and confirms it. */
export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}
