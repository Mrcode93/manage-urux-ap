import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { Badge, Chip, ChipRow, ErrorState, ListRow, LoadingState, SectionTitle, StatTile, type BadgeTone } from '@/components/ui';
import { dnanirApi, type SaleRow } from '@/features/dnanir/api';
import { BarList, DailyColumns } from '@/features/overview/charts';
import { changePercent, dailySeries, PERIODS, periodRange, type PeriodKey } from '@/features/overview/domain/period';
import { keys } from '@/features/overview/hooks';
import { PagedList } from '@/features/overview/PagedList';
import { useLanguage } from '@/hooks/useDirection';
import { router } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDate, formatMoney } from '@/utils/format';

const STATUS_TONE: Record<string, BadgeTone> = { completed: 'success', pending: 'warning', cancelled: 'danger' };

export default function DnanirAccountingScreen() {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<PeriodKey>('this_month');
  // Computed once per period choice so the query key and the range stay in step.
  const range = useMemo(() => periodRange(period, new Date()), [period]);

  return (
    <ProjectScreen
      project="dnanir"
      title={t('acc.title')}
      subtitle={t('acc.desc')}
      trailing={<HeaderButton icon="plus" label={t('acc.recordSale')} onPress={() => router.push(routes.dnanirRecordSale)} />}
    >
      <ChipRow>
        {PERIODS.map((p) => (
          <Chip key={p} label={t(`acc.periods.${p}`)} selected={p === period} onPress={() => setPeriod(p)} />
        ))}
      </ChipRow>
      <Summary period={period} />
      <SectionTitle>{t('acc.sales')}</SectionTitle>
      <PagedList<SaleRow>
        queryKey={(search) => keys.dnanirSales(period, search)}
        fetchPage={(page, search) => dnanirApi.sales(page, { from: range.from, to: range.to }, search)}
        searchPlaceholder={t('acc.searchSale')}
        emptyIcon="money"
        renderItem={(sale) => <SaleItem sale={sale} />}
      />
    </ProjectScreen>
  );
}

function Summary({ period }: { period: PeriodKey }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const range = useMemo(() => periodRange(period, new Date()), [period]);
  const stats = useQuery({ queryKey: keys.dnanirSalesStats(period), queryFn: () => dnanirApi.salesStats({ from: range.from, to: range.to }) });
  const iqd = t('common.iqd');
  const s = stats.data;
  const change = s ? changePercent(s.summary.totalRevenue, s.previous?.totalRevenue) : undefined;
  const money = (v: number) => formatMoney(v, iqd, lang);

  if (stats.isLoading) return <LoadingState variant="stats" rows={0} />;
  if (stats.error) return <ErrorState message={errorText(stats.error)} onRetry={() => void stats.refetch()} />;
  if (!s) return null;
  return (
    <>
      <div className="grid gap-3 md:grid-cols-3">
        <StatTile
          icon="money"
          label={t('acc.revenue')}
          value={money(s.summary.totalRevenue)}
          hint={change !== undefined ? t('acc.vsPrevious', { sign: change > 0 ? '+' : '', count: change }) : undefined}
        />
        <StatTile icon="cart" label={t('acc.salesCount')} value={formatCount(s.summary.totalSalesCount, lang)} />
        <StatTile icon="chart" label={t('acc.average')} value={money(Math.round(s.summary.averageSaleValue))} />
      </div>
      <DailyColumns title={t('acc.daily')} values={dailySeries(s.daily ?? [], range)} format={money} />
      <div className="grid items-start gap-4 xl:grid-cols-3">
        <BarList
          title={t('acc.top')}
          rows={s.topSubscriptions.map((r) => ({
            key: r._id,
            label: `${t(`acc.saleTypes.${r._id as '1_month'}`, { defaultValue: r._id })} · ${formatCount(r.totalQuantity, lang)}`,
            value: r.totalRevenue,
            display: money(r.totalRevenue),
          }))}
        />
        <BarList
          title={t('acc.byMethod')}
          rows={(s.byPaymentMethod ?? []).map((r) => ({
            key: r._id,
            label: `${t(`acc.methods.${r._id as 'cash'}`, { defaultValue: r._id })} · ${formatCount(r.count, lang)}`,
            value: r.total,
            display: money(r.total),
          }))}
        />
        <BarList
          title={t('acc.bySource')}
          rows={(s.bySource ?? []).map((r) => ({
            key: r._id,
            label: `${t(`acc.sources.${r._id as 'card'}`, { defaultValue: r._id })} · ${formatCount(r.count, lang)}`,
            value: r.total,
            display: money(r.total),
          }))}
        />
      </div>
    </>
  );
}

function SaleItem({ sale }: { sale: SaleRow }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const amount = formatMoney(sale.totalAmount, t('common.iqd'), lang);
  const remove = useMutation({
    mutationFn: () => dnanirApi.deleteSale(sale._id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dnanir', 'sales'] }),
    onError: (e) => void notify(errorText(e)),
  });

  const onPress = async () => {
    const action = await chooseAction(`${sale.customerName} · ${amount}`, [{ key: 'delete', label: t('acc.deleteSale'), destructive: true }]);
    if (action !== 'delete') return;
    const ok = await confirmAction({ title: t('acc.deleteSale'), message: t('acc.deleteSaleConfirm', { name: sale.customerName, amount }), confirmLabel: t('acc.deleteSale'), destructive: true });
    if (ok) remove.mutate();
  };

  return (
    <ListRow
      icon="money"
      title={`${sale.customerName} · ${amount}`}
      subtitle={[
        t(`acc.saleTypes.${sale.subscriptionType as '1_month'}`, { defaultValue: sale.subscriptionType }),
        t(`acc.methods.${sale.paymentMethod as 'cash'}`, { defaultValue: sale.paymentMethod }),
        formatDate(sale.createdAt, lang),
      ].join(' · ')}
      trailing={<Badge label={t(`acc.status.${sale.status as 'completed'}`, { defaultValue: sale.status })} tone={STATUS_TONE[sale.status] ?? 'neutral'} />}
      onPress={() => void onPress()}
    />
  );
}
