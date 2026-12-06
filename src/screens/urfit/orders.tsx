import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { Badge, Chip, ChipRow, ListRow } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { PagedList } from '@/features/overview/PagedList';
import { ORDER_STATUSES, urfitApi, type OrderStatus, type UrfitOrder } from '@/features/urfit/api';
import { STATUS_TONE } from '@/features/urfit/status';
import { useLanguage } from '@/hooks/useDirection';
import { router } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { formatDateTime, formatMoney } from '@/utils/format';

type Filter = OrderStatus | 'all';

export default function UrfitOrdersScreen() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>('pending');
  const status = filter === 'all' ? undefined : filter;

  return (
    <ProjectScreen project="urfit" title={t('urfit.orders')}>
      <PagedList<UrfitOrder>
        // Status is part of the key so each filter keeps its own pages.
        queryKey={() => keys.urfitOrders(filter)}
        fetchPage={(page) => urfitApi.orders(page, status)}
        emptyIcon="cart"
        header={
          <ChipRow>
            {[...ORDER_STATUSES, 'all' as const].map((f) => (
              <Chip key={f} label={f === 'all' ? t('common.all') : t(`urfit.status.${f}`)} selected={f === filter} onPress={() => setFilter(f)} />
            ))}
          </ChipRow>
        }
        renderItem={(order) => <OrderRow order={order} />}
      />
    </ProjectScreen>
  );
}

function OrderRow({ order }: { order: UrfitOrder }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  return (
    <ListRow
      icon="cart"
      title={`${order.customerName} · ${formatMoney(order.totalPrice, t('common.iqd'), lang)}`}
      subtitle={[order.city, formatDateTime(order.createdAt, lang)].filter(Boolean).join(' · ')}
      trailing={<Badge label={t(`urfit.status.${order.status}`)} tone={STATUS_TONE[order.status]} />}
      onPress={() => router.push(routes.urfitOrder(order._id))}
    />
  );
}
