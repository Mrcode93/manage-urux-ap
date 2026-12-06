import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { useErrorText } from '@/components/shared/feedback';
import { Badge, ErrorState, ListRow, LoadingState, RowList, StatGrid, StatTile } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { urfitApi } from '@/features/urfit/api';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount, formatUptime } from '@/utils/format';

export default function UrfitSystemScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const info = useQuery({ queryKey: keys.urfitSystem, queryFn: urfitApi.systemInfo, refetchInterval: 30_000 });
  const s = info.data;
  const dbUp = ['connected', 'ok', 'up', 'healthy'].includes(String(s?.database.status).toLowerCase());

  return (
    <ProjectScreen project="urfit" title={t('system.title')} subtitle={t('system.desc')}>
      {info.isLoading ? (
        <LoadingState variant="stats" />
      ) : info.error || !s ? (
        <ErrorState message={errorText(info.error)} onRetry={() => void info.refetch()} />
      ) : (
        <>
          <StatGrid>
            <StatTile icon="clock" label={t('system.uptime')} value={formatUptime(s.system.uptime)} />
            <StatTile icon="activity" label={t('system.node')} value={s.system.nodeVersion} />
            <StatTile icon="users" label={t('system.users')} value={formatCount(s.database.totalUsers, lang)} />
            <StatTile icon="cart" label={t('system.orders')} value={formatCount(s.database.totalOrders, lang)} />
            <StatTile icon="tag" label={t('system.products')} value={formatCount(s.database.totalProducts, lang)} />
          </StatGrid>
          <RowList className="max-w-2xl">
            <ListRow icon="shield" title={t('system.db')} trailing={<Badge label={s.database.status} tone={dbUp ? 'success' : 'danger'} />} />
            <ListRow icon="tune" title={t('system.env')} trailing={<Badge label={s.system.environment} tone="neutral" />} />
          </RowList>
        </>
      )}
    </ProjectScreen>
  );
}
