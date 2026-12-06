import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { useErrorText } from '@/components/shared/feedback';
import { Badge, ErrorState, ListRow, LoadingState, RowList, SectionTitle, StatGrid, StatTile } from '@/components/ui';
import { BarList, DailyColumns } from '@/features/overview/charts';
import { urfitAdminApi, type UrfitAlerts } from '@/features/urfit/adminApi';
import { useLanguage } from '@/hooks/useDirection';
import { router } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { formatCount, formatMoney } from '@/utils/format';

/** Alerts and funnel: what needs attention, and how users convert. */
export default function UrfitInsightsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const alerts = useQuery({ queryKey: ['urfit', 'alerts'], queryFn: urfitAdminApi.alerts });
  const extra = useQuery({ queryKey: ['urfit', 'overviewExtra'], queryFn: urfitAdminApi.extra });
  const a = alerts.data;
  const x = extra.data;

  const alertRows: { key: keyof UrfitAlerts; icon: 'cart' | 'clock' | 'stop' | 'person' | 'lock'; onPress?: () => void }[] = [
    { key: 'pendingOrders', icon: 'cart', onPress: () => router.push(routes.urfitOrders) },
    { key: 'expiringSubs', icon: 'clock', onPress: () => router.push(routes.urfitSubscriptions) },
    { key: 'lowStock', icon: 'stop', onPress: () => router.push(routes.urfitProducts) },
    { key: 'usersNoPlan', icon: 'person', onPress: () => router.push(routes.urfitUsers) },
    { key: 'blockedUsers', icon: 'lock', onPress: () => router.push(routes.urfitUsers) },
  ];

  return (
    <ProjectScreen project="urfit" title={t('uInsights.title')} subtitle={t('uInsights.desc')}>
      <div className="grid items-start gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <section className="flex flex-col gap-3">
          <SectionTitle>{t('uInsights.alerts')}</SectionTitle>
          {alerts.isLoading ? (
            <LoadingState rows={5} />
          ) : alerts.error || !a ? (
            <ErrorState message={errorText(alerts.error)} onRetry={() => void alerts.refetch()} />
          ) : (
            <RowList>
              {alertRows.map((r) => (
                <ListRow
                  key={r.key}
                  icon={r.icon}
                  title={t(`uInsights.alert.${r.key}`)}
                  trailing={<Badge label={formatCount(a[r.key], lang)} tone={a[r.key] > 0 ? (r.key === 'usersNoPlan' ? 'neutral' : 'warning') : 'success'} />}
                  onPress={r.onPress}
                />
              ))}
            </RowList>
          )}
        </section>

        <section className="flex flex-col gap-3">
          {x?.funnel ? (
            <>
              <SectionTitle>{t('uInsights.funnel')}</SectionTitle>
              <StatGrid className="xl:!grid-cols-4 2xl:!grid-cols-4">
                <StatTile icon="users" label={t('uInsights.totalUsers')} value={formatCount(x.funnel.totalUsers, lang)} />
                <StatTile icon="star" label={t('uInsights.trials')} value={formatCount(x.funnel.trialStarted, lang)} />
                <StatTile icon="shield" label={t('uInsights.paid')} value={formatCount(x.funnel.paidUsers, lang)} />
                <StatTile icon="chart" label={t('uInsights.trialConversion')} value={`${x.funnel.trialConversion}%`} />
              </StatGrid>
            </>
          ) : extra.isLoading ? (
            <LoadingState variant="stats" rows={0} />
          ) : null}
          {x?.dailyNewUsers?.length ? <DailyColumns title={t('uInsights.newUsers')} values={x.dailyNewUsers.map((d) => d.count)} /> : null}
          <div className="grid items-start gap-4 2xl:grid-cols-2">
            <BarList
              title={t('uInsights.subscriptions')}
              rows={(x?.subscriptionDistribution ?? []).map((s) => ({
                key: s.plan,
                label: t(`urfit.plan.${s.plan as 'monthly'}`, { defaultValue: s.plan }),
                value: s.count,
                display: formatCount(s.count, lang),
              }))}
            />
            <BarList
              title={t('uInsights.topProducts')}
              rows={(x?.topProducts ?? []).map((p) => ({
                key: p.id,
                label: `${p.name} · ${formatCount(p.count, lang)}`,
                value: p.revenue,
                display: formatMoney(p.revenue, t('common.iqd'), lang),
              }))}
            />
          </div>
        </section>
      </div>
    </ProjectScreen>
  );
}
