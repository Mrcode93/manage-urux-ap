import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { copyText } from '@/components/shared/ListBody';
import { AppButton, Badge, Chip, ChipRow, ListRow, StatTile, type BadgeTone } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { PagedList } from '@/features/overview/PagedList';
import { isBehind, orderWhatsApp } from '@/features/urux/domain/orderMessage';
import { ORDER_FILTERS, storeApi, type OrderFilter, type StoreOrder, type StoreOrderStatus } from '@/features/urux/store';
import { useLanguage } from '@/hooks/useDirection';
import { router } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { openOutside } from '@/services/net';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDate, formatMoney, isolate } from '@/utils/format';

const TONE: Record<StoreOrderStatus, BadgeTone> = { pending: 'neutral', paid: 'warning', delivered: 'success', refunded: 'neutral', failed: 'danger' };

const refresh = () => queryClient.invalidateQueries({ queryKey: ['urux', 'store'] });
const newRequestId = () => `${Date.now().toString(36)}-${Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 8)).join('-')}`;

/** The website's store: what was sold, and issuing a code by hand. */
export default function UruxStoreScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [issuing, setIssuing] = useState(false);
  const requestId = useRef('');
  const stats = useQuery({ queryKey: keys.uruxStoreStats, queryFn: storeApi.stats });
  const plans = useQuery({ queryKey: keys.uruxStorePlans, queryFn: storeApi.plans });
  const iqd = t('common.iqd');
  const month = stats.data?.month.reduce((sum, r) => sum + r.revenue, 0);
  const all = stats.data?.all.reduce((sum, r) => sum + r.revenue, 0);
  const planLabel = (p: { name: { ar: string; en?: string } }) => (lang === 'en' && p.name.en) || p.name.ar;

  const fields: FieldSpec[] = [
    {
      key: 'planId',
      label: t('shop.plan'),
      kind: 'select',
      required: true,
      options: (plans.data ?? []).map((p) => ({ value: p._id, label: `${p.app?.name ?? ''} · ${planLabel(p)} · ${formatMoney(p.price, iqd, lang)}` })),
    },
    { key: 'name', label: t('shop.customer'), kind: 'text', required: true },
    { key: 'phone', label: t('shop.phone'), kind: 'phone', required: true, placeholder: '07701234567' },
    { key: 'note', label: t('shop.note'), kind: 'text' },
  ];
  const issue = async (v: FormValues) => {
    const order = await storeApi.issue({ planId: fv.str(v.planId), name: fv.str(v.name), phone: fv.str(v.phone), note: fv.str(v.note), requestId: requestId.current });
    void refresh();
    const given = order.link ?? order.code;
    if (given) await copyText(given);
    void notify(t('shop.issued'), given ? `${isolate(given)}\n${t(order.link ? 'shop.linkCopied' : 'shop.codeCopied')}` : undefined);
  };

  const open = async (o: StoreOrder) => {
    const options: { key: 'copy' | 'whatsapp' | 'link' | 'retry' | 'refund'; label: string; destructive?: boolean }[] = [];
    if (o.code && o.status === 'delivered') options.push({ key: 'copy', label: t('shop.copy') });
    const whatsapp = orderWhatsApp(o);
    if (whatsapp) options.push({ key: 'whatsapp', label: t(isBehind(o) ? 'shop.whatsappUpdate' : 'shop.whatsapp') });
    if (o.link) options.push({ key: 'link', label: t('shop.copyLink') });
    if (o.status === 'pending' || o.status === 'paid') options.push({ key: 'retry', label: t('shop.retry') });
    if (o.status === 'paid' || o.status === 'delivered') options.push({ key: 'refund', label: t('shop.refund'), destructive: true });
    if (!options.length) return;
    const action = await chooseAction(`${o.customer.name} · ${planLabel(o.plan)}`, options);
    try {
      if (action === 'copy' && o.code) {
        await copyText(o.code);
        void notify(t('common.copied'), o.code);
      } else if (action === 'whatsapp' && whatsapp) {
        await openOutside(whatsapp);
      } else if (action === 'link' && o.link) {
        await copyText(o.link);
        void notify(t('common.copied'), t('shop.linkHint'));
      } else if (action === 'retry') {
        const now = await storeApi.retry(o._id);
        await refresh();
        void notify(t(`shop.status.${now.status}`), now.issue ? t(`shop.issues.${now.issue}`) : undefined);
      } else if (action === 'refund') {
        const ok = await confirmAction({ title: t('shop.refund'), message: t('shop.refundConfirm', { name: o.customer.name }), confirmLabel: t('shop.refund'), destructive: true });
        if (!ok) return;
        const devices = await storeApi.refund(o._id);
        await refresh();
        void notify(t('shop.refunded'), devices.length ? `${t('shop.refundDevices')}\n${devices.map(isolate).join('\n')}` : undefined);
      }
    } catch (e) {
      void notify(errorText(e));
    }
  };

  return (
    <ProjectScreen
      project="urux"
      title={t('shop.title')}
      subtitle={t('shop.desc')}
      trailing={
        <>
          <AppButton label={t('shop.plans')} icon="tag" variant="secondary" onPress={() => router.push(routes.uruxStorePlans)} />
          <HeaderButton
            icon="plus"
            label={t('shop.issue')}
            onPress={() => {
              requestId.current = newRequestId();
              setIssuing(true);
            }}
          />
        </>
      }
    >
      <div className="grid gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))_minmax(0,2fr)]">
        <StatTile icon="money" label={t('shop.month')} value={formatMoney(month, iqd, lang)} />
        <StatTile icon="chart" label={t('shop.total')} value={formatMoney(all, iqd, lang)} />
        <div className="card flex flex-col justify-center gap-1.5 p-4 text-[13px] text-ink-2">
          {stats.data?.all.map((r) => (
            <p key={r.app} className="flex justify-between gap-3">
              <span className="font-medium text-ink">{r.app}</span>
              <span>{`${formatMoney(r.revenue, iqd, lang)} · ${t('shop.sold', { count: r.count })}`}</span>
            </p>
          ))}
          {stats.data && stats.data.payments !== 'live' ? <p className="text-warning">{t(stats.data.payments === 'test' ? 'shop.paymentsTest' : 'shop.paymentsOff')}</p> : null}
        </div>
      </div>
      <PagedList<StoreOrder>
        queryKey={(search) => keys.uruxStoreOrders(search, filter)}
        fetchPage={(page, search) => storeApi.orders(page, search, filter)}
        searchPlaceholder={t('shop.search')}
        emptyIcon="cart"
        header={
          <ChipRow>
            {ORDER_FILTERS.map((f) => (
              <Chip
                key={f}
                label={f === 'issue' && stats.data?.issues ? `${t('shop.filters.issue')} ${formatCount(stats.data.issues, lang)}` : t(`shop.filters.${f}`)}
                selected={f === filter}
                onPress={() => setFilter(f)}
              />
            ))}
          </ChipRow>
        }
        renderItem={(o) => (
          <ListRow
            icon="cart"
            title={`${o.customer.name} · ${formatMoney(o.plan.price, iqd, lang)}`}
            subtitle={[
              o.plan.appName,
              planLabel(o.plan),
              isolate(o.customer.phone),
              o.source === 'manual' ? t('shop.manual') : undefined,
              o.status === 'delivered' && o.code ? isolate(o.code) : undefined,
              isBehind(o) ? t('shop.hasVersion', { version: isolate(o.downloadedVersion ?? '') }) : undefined,
              formatDate(o.paidAt ?? o.createdAt, lang),
              o.issue && o.status !== 'failed' ? `⚠︎ ${t(`shop.issues.${o.issue}`)}` : undefined,
            ]
              .filter(Boolean)
              .join(' · ')}
            trailing={<Badge label={o.test ? t('shop.test') : t(`shop.status.${o.status}`)} tone={o.issue && o.status !== 'failed' ? 'danger' : TONE[o.status]} />}
            onPress={() => void open(o)}
            chevron={false}
          />
        )}
      />
      <FormSheet
        visible={issuing}
        title={t('shop.issue')}
        fields={fields}
        submitLabel={t('shop.issueNow')}
        onSubmit={issue}
        onClose={() => setIssuing(false)}
        intro={<p className="text-sm text-ink-2">{t('shop.issueHint')}</p>}
      />
    </ProjectScreen>
  );
}
