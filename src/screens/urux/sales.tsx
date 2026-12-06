import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { Badge, ListRow, StatGrid, StatTile, type BadgeTone } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { PagedList } from '@/features/overview/PagedList';
import { uruxApi, type UruxSale } from '@/features/urux/api';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount, formatDate, formatMoney } from '@/utils/format';

const PAYMENT_TONE: Record<UruxSale['payment_info']['payment_status'], BadgeTone> = {
  completed: 'success',
  pending: 'warning',
  failed: 'danger',
  refunded: 'neutral',
};

export default function UruxSalesScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const stats = useQuery({ queryKey: keys.uruxSalesStats, queryFn: uruxApi.salesStats });
  const s = stats.data?.statistics;
  const iqd = t('common.iqd');

  return (
    <ProjectScreen project="urux" title={t('urux.sales')} subtitle={t('urux.salesDesc')}>
      <PagedList<UruxSale>
        queryKey={() => keys.uruxSales()}
        fetchPage={(page) => uruxApi.sales(page)}
        emptyIcon="money"
        listHeader={
          <StatGrid className="xl:!grid-cols-4 2xl:!grid-cols-4">
            <StatTile icon="money" label={t('urux.revenue')} value={formatMoney(s?.totalRevenue, iqd, lang)} />
            <StatTile icon="chart" label={t('urux.profit')} value={formatMoney(s?.totalProfit, iqd, lang)} />
            <StatTile icon="cart" label={t('urux.salesCount')} value={formatCount(s?.totalSales, lang)} />
            <StatTile icon="activity" label={t('urux.expenses')} value={formatMoney(s?.totalExpenses, iqd, lang)} />
          </StatGrid>
        }
        renderItem={(sale) => (
          <ListRow
            icon="money"
            title={`${sale.customer_info?.name ?? '—'} · ${formatMoney(sale.pricing?.final_price, sale.pricing?.currency ?? iqd, lang)}`}
            subtitle={[sale.app?.name, sale.customer_info?.phone, formatDate(sale.created_at ?? sale.createdAt, lang)].filter(Boolean).join(' · ')}
            trailing={<Badge label={t(`urux.payment.${sale.payment_info.payment_status}`)} tone={PAYMENT_TONE[sale.payment_info.payment_status]} />}
          />
        )}
      />
    </ProjectScreen>
  );
}
