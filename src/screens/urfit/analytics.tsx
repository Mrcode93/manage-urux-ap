import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { useErrorText } from '@/components/shared/feedback';
import { Chip, ChipRow, ErrorState, LoadingState } from '@/components/ui';
import { BarList } from '@/features/overview/charts';
import { keys } from '@/features/overview/hooks';
import { urfitApi } from '@/features/urfit/api';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount, formatMoney, formatMonth } from '@/utils/format';

const MONTHS = [3, 6, 12] as const;

export default function UrfitAnalyticsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [months, setMonths] = useState<number>(6);
  const data = useQuery({ queryKey: keys.urfitAnalytics(months), queryFn: () => urfitApi.analytics(months) });
  const a = data.data;
  const iqd = t('common.iqd');
  const month = (k: { year: number; month: number }) => formatMonth(k.year, k.month, lang);

  return (
    <ProjectScreen project="urfit" title={t('analytics.title')} subtitle={t('analytics.desc')}>
      <ChipRow>
        {MONTHS.map((m) => (
          <Chip key={m} label={t('analytics.months', { count: m })} selected={m === months} onPress={() => setMonths(m)} />
        ))}
      </ChipRow>
      {data.isLoading ? (
        <LoadingState variant="stats" />
      ) : data.error ? (
        <ErrorState message={errorText(data.error)} onRetry={() => void data.refetch()} />
      ) : a ? (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <BarList
            title={t('analytics.userGrowth')}
            rows={a.userGrowth.map((r) => ({ key: `${r._id.year}-${r._id.month}`, label: month(r._id), value: r.count, display: formatCount(r.count, lang) }))}
          />
          <BarList
            title={t('analytics.revenue')}
            rows={a.revenueByMonth.map((r) => ({ key: `${r._id.year}-${r._id.month}`, label: month(r._id), value: r.total, display: formatMoney(r.total, iqd, lang) }))}
          />
          <BarList
            title={t('analytics.orders')}
            rows={a.ordersByStatus.map((r) => ({
              key: r._id,
              label: t(`urfit.status.${r._id as 'pending'}`, { defaultValue: r._id }),
              value: r.count,
              display: formatCount(r.count, lang),
            }))}
          />
          <BarList
            title={t('analytics.goals')}
            rows={a.usersByGoal
              .filter((r) => r._id)
              .map((r) => ({
                key: r._id,
                label: t(`analytics.goalNames.${r._id as 'maintain'}`, { defaultValue: r._id }),
                value: r.count,
                display: formatCount(r.count, lang),
              }))}
          />
        </div>
      ) : null}
    </ProjectScreen>
  );
}
