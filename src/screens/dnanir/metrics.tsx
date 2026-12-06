import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { useErrorText } from '@/components/shared/feedback';
import { ErrorState, LoadingState, SectionTitle, Segmented, StatGrid, StatTile } from '@/components/ui';
import { dnanirAdminApi, type MetricsPeriod } from '@/features/dnanir/adminApi';
import { BarList, DailyColumns } from '@/features/overview/charts';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount } from '@/utils/format';

export default function DnanirMetricsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [period, setPeriod] = useState<MetricsPeriod>('day');
  const metrics = useQuery({ queryKey: ['dnanir', 'metrics', period], queryFn: () => dnanirAdminApi.metrics(period), refetchInterval: 60_000 });
  const m = metrics.data;
  const grid = 'xl:!grid-cols-4 2xl:!grid-cols-4';

  return (
    <ProjectScreen project="dnanir" title={t('dMetrics.title')} subtitle={t('dMetrics.desc')}>
      <Segmented<MetricsPeriod> value={period} onChange={setPeriod} options={(['day', 'week', 'month'] as const).map((p) => ({ value: p, label: t(`dMetrics.periods.${p}`) }))} />
      {metrics.isLoading ? (
        <LoadingState variant="stats" rows={3} />
      ) : metrics.error ? (
        <ErrorState message={errorText(metrics.error)} onRetry={() => void metrics.refetch()} />
      ) : m ? (
        <>
          <StatGrid className={grid}>
            <StatTile icon="activity" label={t('dMetrics.today')} value={formatCount(m.totalToday, lang)} />
            <StatTile icon="check" label="2xx" value={formatCount(m.statusCodes['2xx'], lang)} />
            <StatTile icon="info" label="4xx" value={formatCount(m.statusCodes['4xx'], lang)} />
            <StatTile icon="stop" label="5xx" value={formatCount(m.statusCodes['5xx'], lang)} />
          </StatGrid>
          <DailyColumns title={t('dMetrics.requests')} values={m.chart.map((c) => c.requests)} format={(v) => formatCount(v, lang)} />
          <div className="grid items-start gap-6 xl:grid-cols-2">
            {m.latency ? (
              <section className="flex flex-col gap-3">
                <SectionTitle>{t('dMetrics.latency')}</SectionTitle>
                <StatGrid className="!grid-cols-2 xl:!grid-cols-2 2xl:!grid-cols-2">
                  <StatTile icon="clock" label={t('dMetrics.avg')} value={m.latency.avg} />
                  <StatTile icon="clock" label="p50" value={m.latency.p50} />
                  <StatTile icon="clock" label="p95" value={m.latency.p95} />
                  <StatTile icon="clock" label="p99" value={m.latency.p99} />
                </StatGrid>
              </section>
            ) : null}
            <BarList title={t('dMetrics.topRoutes')} rows={m.topRoutes.slice(0, 10).map((r) => ({ key: r.route, label: r.route, value: r.count, display: formatCount(r.count, lang) }))} />
          </div>
        </>
      ) : null}
    </ProjectScreen>
  );
}
