import { useTranslation } from 'react-i18next';

import { ErrorState, LoadingState, StatGrid, StatTile } from '@/components/ui';
import { useErrorText } from '@/components/shared/feedback';
import type { ProjectId } from '@/features/projects/config';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount, formatMoney } from '@/utils/format';

import { useDnanirOverview, useUrfitOverview, useUruxOverview } from './hooks';

/** The headline numbers of one project; shared by the overview and each project page. */
export function ProjectStats({ project, compact }: { project: ProjectId; compact?: boolean }) {
  if (project === 'urux') return <UruxStats compact={compact} />;
  if (project === 'dnanir') return <DnanirStats compact={compact} />;
  return <UrfitStats compact={compact} />;
}

const gridClass = (compact?: boolean) => (compact ? '!grid-cols-2 xl:!grid-cols-2 2xl:!grid-cols-2' : '');

function UruxStats({ compact }: { compact?: boolean }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const o = useUruxOverview();
  if (o.isLoading) return <LoadingState variant="stats" rows={0} />;
  if (o.error) return <ErrorState message={errorText(o.error)} onRetry={() => void o.refetch()} />;
  return (
    <StatGrid className={gridClass(compact)}>
      <StatTile icon="key" label={t('urux.availableCodes')} value={formatCount(o.codes?.available, lang)} />
      <StatTile icon="check" label={t('urux.usedCodes')} value={formatCount(o.codes?.used, lang)} />
      <StatTile icon="device" label={t('urux.devices')} value={formatCount(o.devices, lang)} />
      <StatTile icon="activity" label={t('urux.activationsToday')} value={formatCount(o.activationsToday, lang)} />
      <StatTile icon="users" label={t('urux.customers')} value={formatCount(o.users, lang)} />
    </StatGrid>
  );
}

function DnanirStats({ compact }: { compact?: boolean }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const o = useDnanirOverview();
  if (o.isLoading) return <LoadingState variant="stats" rows={0} />;
  if (o.error) return <ErrorState message={errorText(o.error)} onRetry={() => void o.refetch()} />;
  return (
    <StatGrid className={gridClass(compact)}>
      <StatTile icon="users" label={t('dnanir.totalUsers')} value={formatCount(o.stats?.totalUsers, lang)} />
      <StatTile icon="shield" label={t('dnanir.proUsers')} value={formatCount(o.stats?.proUsers, lang)} />
      <StatTile icon="check" label={t('dnanir.basicUsers')} value={formatCount(o.stats?.basicUsers ?? 0, lang)} />
      <StatTile icon="person" label={t('dnanir.freeUsers')} value={formatCount(o.stats?.freeUsers, lang)} />
      <StatTile icon="activity" label={t('dnanir.todayUsers')} value={formatCount(o.usage?.todayUsers, lang)} />
      <StatTile icon="person" label={t('dnanir.newToday')} value={formatCount(o.usage?.newUsersToday, lang)} />
      <StatTile icon="money" label={t('dnanir.revenueMonth')} value={formatMoney(o.monthRevenue, t('common.iqd'), lang)} />
    </StatGrid>
  );
}

function UrfitStats({ compact }: { compact?: boolean }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const o = useUrfitOverview();
  if (o.isLoading) return <LoadingState variant="stats" rows={0} />;
  if (o.error) return <ErrorState message={errorText(o.error)} onRetry={() => void o.refetch()} />;
  const s = o.stats;
  return (
    <StatGrid className={gridClass(compact)}>
      <StatTile icon="users" label={t('urfit.users')} value={formatCount(s?.users.total, lang)} />
      <StatTile icon="person" label={t('urfit.newThisMonth')} value={formatCount(s?.users.newThisMonth, lang)} />
      <StatTile icon="shield" label={t('urfit.activeSubs')} value={formatCount(s?.users.activeSubscriptions, lang)} />
      <StatTile icon="person" label={t('urfit.freeUsers')} value={formatCount(s?.users.freeUsers, lang)} />
      <StatTile icon="cart" label={t('urfit.pendingOrders')} value={formatCount(s?.orders.pending, lang)} />
      <StatTile icon="money" label={t('urfit.revenueMonth')} value={formatMoney(s?.revenue.thisMonth, t('common.iqd'), lang)} />
    </StatGrid>
  );
}
