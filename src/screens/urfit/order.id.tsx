import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FormValues } from '@/components/shared/FormSheet';
import { AppText, Badge, Card, EmptyState, Icon, ListRow, RowList, SectionTitle } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { urfitAdminApi } from '@/features/urfit/adminApi';
import { ORDER_STATUSES, urfitApi, type OrderStatus, type UrfitOrder } from '@/features/urfit/api';
import { findCachedOrder, patchCachedOrder, STATUS_TONE } from '@/features/urfit/status';
import { useLanguage } from '@/hooks/useDirection';
import { router, useLocalSearchParams } from '@/navigation/router';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDateTime, formatMoney } from '@/utils/format';

export default function UrfitOrderScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [order, setOrder] = useState(() => findCachedOrder(queryClient, id));
  const [saving, setSaving] = useState<OrderStatus>();
  const [editing, setEditing] = useState(false);

  if (!order) {
    return (
      <ProjectScreen project="urfit" title={t('urfit.orders')} back>
        <EmptyState message={t('common.empty')} icon="cart" />
      </ProjectScreen>
    );
  }

  // Optimistic: show the new status at once, roll back if the server refuses.
  const changeStatus = async (status: OrderStatus) => {
    if (status === order.status || saving) return;
    const previous = order.status;
    setSaving(status);
    setOrder({ ...order, status });
    patchCachedOrder(queryClient, order._id, status);
    try {
      await urfitApi.setOrderStatus(order._id, status);
      void queryClient.invalidateQueries({ queryKey: keys.urfitStats });
    } catch (e) {
      setOrder({ ...order, status: previous });
      patchCachedOrder(queryClient, order._id, previous);
      void notify(errorText(e));
    } finally {
      setSaving(undefined);
      // Lists filtered by status are now stale; refresh them in the background.
      void queryClient.invalidateQueries({ queryKey: ['urfit', 'orders'] });
    }
  };

  const saveEdit = async (v: FormValues) => {
    const next: UrfitOrder = {
      ...order,
      customerName: fv.str(v.customerName),
      phone: fv.str(v.phone),
      city: fv.str(v.city),
      address: fv.str(v.address),
      notes: fv.str(v.notes),
      paymentMethod: fv.str(v.paymentMethod) as UrfitOrder['paymentMethod'],
      deliveryFee: fv.num(v.deliveryFee) ?? 0,
    };
    await urfitAdminApi.updateOrder(order._id, {
      customerName: next.customerName,
      phone: next.phone,
      city: next.city,
      address: next.address,
      notes: next.notes ?? '',
      paymentMethod: next.paymentMethod,
      deliveryFee: next.deliveryFee ?? 0,
      status: order.status,
    });
    setOrder(next);
    void queryClient.invalidateQueries({ queryKey: ['urfit', 'orders'] });
    void notify(t('common.saved'));
  };

  const remove = async () => {
    if (!(await confirmAction({ title: t('uOrders.delete'), message: t('uOrders.deleteConfirm', { name: order.customerName }), confirmLabel: t('common.delete'), destructive: true }))) return;
    try {
      await urfitAdminApi.deleteOrder(order._id);
      void queryClient.invalidateQueries({ queryKey: ['urfit'] });
      void notify(t('common.deleted'));
      router.back();
    } catch (e) {
      void notify(errorText(e));
    }
  };

  return (
    <ProjectScreen
      project="urfit"
      title={order.customerName}
      subtitle={formatDateTime(order.createdAt, lang)}
      back
      trailing={
        <div className="flex gap-2">
          <HeaderButton icon="edit" label={t('common.edit')} onPress={() => setEditing(true)} />
          <HeaderButton icon="trash" label={t('uOrders.delete')} onPress={() => void remove()} />
        </div>
      }
    >
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <AppText variant="headlineMd">{formatMoney(order.totalPrice, t('common.iqd'), lang)}</AppText>
              <Badge label={t(`urfit.status.${order.status}`)} tone={STATUS_TONE[order.status]} />
            </div>
            <a href={`tel:${order.phone}`} className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-accent hover:underline">
              <Icon name="phone" size="sm" color="accent" />
              <span dir="ltr">{order.phone}</span>
            </a>
            <AppText color="textSecondary">{`${t('urfit.address')}: ${[order.city, order.address].filter(Boolean).join('، ')}`}</AppText>
            <AppText color="textSecondary">{`${t('urfit.payment')}: ${t(`urfit.${order.paymentMethod}`)}`}</AppText>
            {order.notes ? <AppText color="textSecondary">{`${t('urfit.notes')}: ${order.notes}`}</AppText> : null}
          </Card>

          <SectionTitle>{t('urfit.changeStatus')}</SectionTitle>
          <div role="radiogroup" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ORDER_STATUSES.map((s) => {
              const selected = s === order.status;
              return (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-busy={saving === s}
                  onClick={() => void changeStatus(s)}
                  className={`min-h-11 rounded-xl border px-3 text-[13px] transition-colors ${
                    selected ? 'border-accent bg-accent/10 font-semibold text-accent' : 'border-line bg-background font-medium text-ink hover:border-line-strong'
                  }`}
                >
                  {t(`urfit.status.${s}`)}
                </button>
              );
            })}
          </div>
        </div>

        <section className="flex flex-col gap-3">
          <SectionTitle>{t('urfit.items')}</SectionTitle>
          <RowList>
            {order.items.map((item, i) => (
              <ListRow key={`${item.productId}-${i}`} icon="tag" title={item.name} subtitle={`${formatCount(item.quantity, lang)} × ${formatMoney(item.price, t('common.iqd'), lang)}`} />
            ))}
          </RowList>
        </section>
      </div>
      <FormSheet
        visible={editing}
        title={t('uOrders.edit')}
        fields={[
          { key: 'customerName', label: t('common.name'), kind: 'text', required: true },
          { key: 'phone', label: t('common.phone'), kind: 'phone', required: true },
          { key: 'city', label: t('common.city'), kind: 'text' },
          { key: 'address', label: t('common.address'), kind: 'multiline' },
          { key: 'paymentMethod', label: t('urfit.payment'), kind: 'select', options: [{ value: 'cod', label: t('urfit.cod') }, { value: 'wallet', label: t('urfit.wallet') }] },
          { key: 'deliveryFee', label: t('uOrders.deliveryFee'), kind: 'number' },
          { key: 'notes', label: t('common.notes'), kind: 'multiline' },
        ]}
        initial={{
          customerName: order.customerName,
          phone: order.phone,
          city: order.city ?? '',
          address: order.address ?? '',
          paymentMethod: order.paymentMethod,
          deliveryFee: String(order.deliveryFee ?? 0),
          notes: order.notes ?? '',
        }}
        submitLabel={t('common.save')}
        onSubmit={saveEdit}
        onClose={() => setEditing(false)}
      />
    </ProjectScreen>
  );
}
