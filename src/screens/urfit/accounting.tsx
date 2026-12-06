import { useMemo, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FormValues } from '@/components/shared/FormSheet';
import { Badge, Chip, ChipRow, ListRow, SectionTitle, StatTile, type BadgeTone } from '@/components/ui';
import { BarList } from '@/features/overview/charts';
import { dayBounds, PERIODS, periodRange, type PeriodKey } from '@/features/overview/domain/period';
import { PagedList } from '@/features/overview/PagedList';
import { urfitAdminApi } from '@/features/urfit/adminApi';
import { PAID_PLANS, PAYMENT_SOURCES, urfitApi, type PaymentTransaction } from '@/features/urfit/api';
import { useLanguage } from '@/hooks/useDirection';
import { i18n } from '@/i18n';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDate, formatMoney, isolate } from '@/utils/format';

const STATUS_TONE: Record<PaymentTransaction['status'], BadgeTone> = { completed: 'success', pending: 'warning', failed: 'danger', cancelled: 'neutral' };

/** Payment source label; online providers keep their brand names. */
function sourceLabel(source: string): string {
  if (source === 'wayl') return 'Wayl';
  if (source === 'apple_iap') return 'App Store';
  return i18n.t(`sub.sources.${source as 'cash'}`, { defaultValue: source });
}

const listKey = (period: PeriodKey) => ['urfit', 'accounting', period] as const;

export default function UrfitAccountingScreen() {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<PeriodKey>('this_month');
  const days = useMemo(() => dayBounds(periodRange(period, new Date())), [period]);
  const fetchPage = (page: number) => urfitApi.accounting(page, days);
  const errorText = useErrorText();
  const [editing, setEditing] = useState<PaymentTransaction & { providerReferenceId?: string; note?: string }>();

  const open = async (tx: PaymentTransaction) => {
    const name = tx.user?.name || tx.user?.phone || tx.plan;
    const action = await chooseAction(name, [
      { key: 'edit', label: t('common.edit') },
      { key: 'delete', label: t('common.delete'), destructive: true },
    ]);
    if (action === 'edit') setEditing(tx);
    if (action === 'delete' && (await confirmAction({ title: t('common.delete'), message: t('uAcc.deleteConfirm'), confirmLabel: t('common.delete'), destructive: true }))) {
      try {
        await urfitAdminApi.deleteTransaction(tx._id);
        await queryClient.invalidateQueries({ queryKey: ['urfit', 'accounting'] });
      } catch (e) {
        void notify(errorText(e));
      }
    }
  };
  const save = async (v: FormValues) => {
    if (!editing) return;
    await urfitAdminApi.updateTransaction(editing._id, {
      plan: fv.str(v.plan),
      amount: fv.num(v.amount) ?? 0,
      currency: fv.str(v.currency) || 'IQD',
      status: fv.str(v.status) as PaymentTransaction['status'],
      paymentSource: fv.str(v.paymentSource) || 'wayl',
      providerReferenceId: fv.str(v.providerReferenceId),
      note: fv.str(v.note),
    });
    await queryClient.invalidateQueries({ queryKey: ['urfit', 'accounting'] });
    void notify(t('common.saved'));
  };
  const sources = ['wayl', 'apple_iap', ...PAYMENT_SOURCES];

  return (
    <ProjectScreen project="urfit" title={t('acc.title')} subtitle={t('acc.desc')}>
      <ChipRow>
        {PERIODS.map((p) => (
          <Chip key={p} label={t(`acc.periods.${p}`)} selected={p === period} onPress={() => setPeriod(p)} />
        ))}
      </ChipRow>
      <Summary period={period} fetchPage={fetchPage} />
      <SectionTitle>{t('acc.transactions')}</SectionTitle>
      <PagedList<PaymentTransaction>
        queryKey={() => listKey(period)}
        fetchPage={fetchPage}
        emptyIcon="money"
        renderItem={(tx) => <TransactionRow tx={tx} onPress={() => void open(tx)} />}
      />
      <FormSheet
        visible={!!editing}
        title={t('uAcc.edit')}
        fields={[
          { key: 'plan', label: t('uUsers.plan'), kind: 'select', required: true, options: PAID_PLANS.map((p) => ({ value: p, label: t(`urfit.plan.${p}`) })) },
          { key: 'amount', label: t('uAcc.amount'), kind: 'number', required: true },
          { key: 'currency', label: t('common.currency'), kind: 'select', options: [{ value: 'IQD', label: t('common.iqd') }, { value: 'USD', label: 'USD' }] },
          { key: 'status', label: t('common.status'), kind: 'select', required: true, options: (['completed', 'pending', 'failed', 'cancelled'] as const).map((s) => ({ value: s, label: t(`acc.status.${s}`) })) },
          { key: 'paymentSource', label: t('uAcc.source'), kind: 'select', options: sources.map((s) => ({ value: s, label: sourceLabel(s) })) },
          { key: 'providerReferenceId', label: t('uAcc.reference'), kind: 'text' },
          { key: 'note', label: t('common.notes'), kind: 'multiline' },
        ]}
        initial={
          editing
            ? {
                plan: editing.plan,
                amount: String(editing.amount),
                currency: editing.currency,
                status: editing.status,
                paymentSource: editing.paymentSource ?? 'wayl',
                providerReferenceId: editing.providerReferenceId ?? '',
                note: editing.note ?? '',
              }
            : undefined
        }
        submitLabel={t('common.save')}
        onSubmit={save}
        onClose={() => setEditing(undefined)}
      />
    </ProjectScreen>
  );
}

/**
 * Totals ride along with every page of the accounting list, so the summary
 * reads the same cached query as the list (same key → no second request).
 */
function Summary({ period, fetchPage }: { period: PeriodKey; fetchPage: (page: number) => ReturnType<typeof urfitApi.accounting> }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const query = useInfiniteQuery({
    queryKey: listKey(period),
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
  });
  const s = query.data?.pages[0]?.summary;
  if (!s) return null;
  const money = (amount: number, currency: string) => formatMoney(amount, currency === 'IQD' ? t('common.iqd') : currency, lang);
  const sumOf = (rows: { total: number }[] | undefined) => rows?.reduce((n, r) => n + r.total, 0);
  const countOf = (rows: { count: number }[] | undefined) => rows?.reduce((n, r) => n + r.count, 0);
  const mainCurrency = s.totalRevenue[0]?._id ?? 'IQD';

  return (
    <>
      <div className="grid gap-3 md:grid-cols-3">
        <StatTile icon="money" label={t('acc.revenue')} value={money(sumOf(s.totalRevenue) ?? 0, mainCurrency)} />
        <StatTile icon="cart" label={t('acc.salesCount')} value={formatCount(countOf(s.totalRevenue), lang)} />
        <StatTile icon="clock" label={t('acc.monthRevenue')} value={money(sumOf(s.monthRevenue) ?? 0, mainCurrency)} />
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-3">
        <BarList
          title={t('acc.byPlan')}
          rows={s.byPlan.map((r) => ({
            key: `${r._id}-${r.currency}`,
            label: `${t(`urfit.plan.${r._id as 'monthly'}`, { defaultValue: r._id })} · ${formatCount(r.count, lang)}`,
            value: r.amount,
            display: money(r.amount, r.currency),
          }))}
        />
        <BarList
          title={t('acc.bySource')}
          rows={(s.bySource ?? []).map((r) => ({
            key: `${r._id}-${r.currency}`,
            label: `${sourceLabel(r._id)} · ${formatCount(r.count, lang)}`,
            value: r.amount,
            display: money(r.amount, r.currency),
          }))}
        />
        <BarList
          title={t('acc.byStatus')}
          rows={s.byStatus.map((r) => ({
            key: r._id,
            label: t(`acc.status.${r._id}`),
            value: r.count,
            display: formatCount(r.count, lang),
          }))}
        />
      </div>
    </>
  );
}

function TransactionRow({ tx, onPress }: { tx: PaymentTransaction; onPress: () => void }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  return (
    <ListRow
      icon="money"
      title={`${tx.user?.name || tx.user?.phone || '—'} · ${formatMoney(tx.amount, tx.currency === 'IQD' ? t('common.iqd') : tx.currency, lang)}`}
      subtitle={[t(`urfit.plan.${tx.plan as 'monthly'}`, { defaultValue: tx.plan }), tx.paymentSource ? isolate(sourceLabel(tx.paymentSource)) : undefined, formatDate(tx.createdAt, lang)]
        .filter(Boolean)
        .join(' · ')}
      trailing={<Badge label={t(`acc.status.${tx.status}`)} tone={STATUS_TONE[tx.status]} />}
      onPress={onPress}
    />
  );
}
