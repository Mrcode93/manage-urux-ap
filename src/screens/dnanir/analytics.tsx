import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { useErrorText } from '@/components/shared/feedback';
import { AppButton, Chip, ChipRow, ErrorState, LoadingState, SectionTitle, StatGrid, StatTile } from '@/components/ui';
import { dnanirAdminApi, type AnalyticsPeriod } from '@/features/dnanir/adminApi';
import { BarList, DailyColumns } from '@/features/overview/charts';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount, formatMoney } from '@/utils/format';

const PERIODS: AnalyticsPeriod[] = ['7d', '30d', '90d', '1y'];
const FOUR = 'xl:!grid-cols-4 2xl:!grid-cols-4';

export default function DnanirAnalyticsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [period, setPeriod] = useState<AnalyticsPeriod>('30d');
  const analytics = useQuery({ queryKey: ['dnanir', 'analytics', period], queryFn: () => dnanirAdminApi.analytics(period) });
  const revenue = useQuery({ queryKey: ['dnanir', 'revenueStats'], queryFn: dnanirAdminApi.revenue });
  const usage = useQuery({ queryKey: ['dnanir', 'usageFull'], queryFn: dnanirAdminApi.usage });

  const refresh = () => void Promise.all([analytics.refetch(), revenue.refetch(), usage.refetch()]);
  const a = analytics.data;
  const r = revenue.data;
  const u = usage.data;
  const money = (v: number | undefined) => formatMoney(v, !r?.currency || r.currency === 'IQD' ? t('common.iqd') : r.currency, lang);
  const userLabel = (x: { name?: string; phone?: string; email?: string }) => x.name || x.phone || x.email || '—';

  return (
    <ProjectScreen
      project="dnanir"
      title={t('dAnalytics.title')}
      subtitle={t('dAnalytics.desc')}
      trailing={<AppButton label={t('common.refresh')} icon="refresh" variant="secondary" onPress={refresh} loading={analytics.isRefetching} />}
    >
      <SectionTitle>{t('dAnalytics.revenue')}</SectionTitle>
      {revenue.isLoading ? (
        <LoadingState variant="stats" rows={0} />
      ) : revenue.error ? (
        <ErrorState message={errorText(revenue.error)} onRetry={() => void revenue.refetch()} />
      ) : r ? (
        <>
          <StatGrid className={FOUR}>
            <StatTile icon="money" label={t('dAnalytics.thisMonth')} value={money(r.summary.currentMonth)} />
            <StatTile icon="clock" label={t('dAnalytics.lastMonth')} value={money(r.summary.lastMonth)} />
            <StatTile icon="chart" label={t('dAnalytics.growth')} value={`${r.summary.growth}%`} />
            <StatTile icon="activity" label={t('dAnalytics.forecast')} value={money(r.summary.forecast)} />
          </StatGrid>
          <DailyColumns title={t('dAnalytics.dailySales')} values={r.dailySales.map((d) => d.total)} format={money} />
        </>
      ) : null}

      <SectionTitle>{t('dAnalytics.usage')}</SectionTitle>
      {u ? (
        <>
          <StatGrid className={FOUR}>
            <StatTile icon="activity" label={t('dnanir.todayUsers')} value={formatCount(u.todayUsers, lang)} />
            <StatTile icon="refresh" label={t('dAnalytics.todayOpens')} value={formatCount(u.todayOpens, lang)} />
            <StatTile icon="users" label={t('dAnalytics.users7')} value={formatCount(u.users7Days, lang)} />
            <StatTile icon="users" label={t('dAnalytics.users30')} value={formatCount(u.users30Days, lang)} />
          </StatGrid>
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <BarList
              title={t('dAnalytics.platforms')}
              rows={(u.platforms ?? []).map((p) => ({ key: p._id, label: p._id === 'ios' ? 'iOS' : p._id === 'android' ? 'Android' : p._id, value: p.count, display: formatCount(p.count, lang) }))}
            />
            <BarList title={t('dAnalytics.versions')} rows={(u.versions ?? []).slice(0, 8).map((v) => ({ key: v._id, label: v._id || '—', value: v.count, display: formatCount(v.count, lang) }))} />
          </div>
        </>
      ) : usage.isLoading ? (
        <LoadingState variant="stats" rows={0} />
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <SectionTitle>{t('dAnalytics.users')}</SectionTitle>
        <ChipRow className="mt-2">
          {PERIODS.map((p) => (
            <Chip key={p} label={t(`dAnalytics.periods.${p}`)} selected={p === period} onPress={() => setPeriod(p)} />
          ))}
        </ChipRow>
      </div>
      {analytics.isLoading ? (
        <LoadingState variant="stats" rows={2} />
      ) : analytics.error ? (
        <ErrorState message={errorText(analytics.error)} onRetry={() => void analytics.refetch()} />
      ) : a ? (
        <>
          {a.proStats ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:w-1/2">
              <StatTile icon="shield" label={t('dnanir.proUsers')} value={formatCount(a.proStats.pro, lang)} />
              <StatTile icon="person" label={t('dnanir.freeUsers')} value={formatCount(a.proStats.free, lang)} />
            </div>
          ) : null}
          <DailyColumns title={t('dAnalytics.newUsers')} values={a.growth.map((g) => g.count)} format={(v) => formatCount(v, lang)} />
          <div className="grid items-start gap-4 xl:grid-cols-3">
            <BarList title={t('dAnalytics.countries')} rows={(a.countries ?? []).slice(0, 8).map((c) => ({ key: c._id || '—', label: c._id || '—', value: c.count, display: formatCount(c.count, lang) }))} />
            <BarList
              title={t('dAnalytics.topReferrers', { count: a.referrals?.total ?? 0 })}
              rows={(a.referrals?.top ?? []).slice(0, 8).map((x, i) => ({ key: String(i), label: userLabel(x), value: x.referralCount, display: formatCount(x.referralCount, lang) }))}
            />
            <BarList
              title={t('dAnalytics.topAi')}
              rows={(a.aiUsage?.top ?? []).slice(0, 8).map((x, i) => ({ key: String(i), label: userLabel(x), value: x.smartAddUsedTotal, display: formatCount(x.smartAddUsedTotal, lang) }))}
            />
          </div>
        </>
      ) : null}
    </ProjectScreen>
  );
}
