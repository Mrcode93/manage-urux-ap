import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { useErrorText } from '@/components/shared/feedback';
import { Badge, ErrorState, ListRow, LoadingState, RowList, SectionTitle, StatGrid, StatTile } from '@/components/ui';
import { dnanirApi } from '@/features/dnanir/api';
import { keys } from '@/features/overview/hooks';

const isUp = (status: string | undefined) => ['ok', 'up', 'healthy', 'connected'].includes(String(status).toLowerCase());

export default function DnanirHealthScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const health = useQuery({ queryKey: keys.dnanirHealth, queryFn: dnanirApi.health, refetchInterval: 30_000 });
  const h = health.data;

  return (
    <ProjectScreen project="dnanir" title={t('dnanir.health')} subtitle={t('dnanir.healthDesc')} trailing={h ? <Badge label={h.status} tone={isUp(h.status) ? 'success' : 'danger'} /> : undefined}>
      {health.isLoading ? (
        <LoadingState variant="stats" />
      ) : health.error ? (
        <ErrorState message={errorText(health.error)} onRetry={() => void health.refetch()} />
      ) : (
        <>
          <StatGrid className="xl:!grid-cols-4 2xl:!grid-cols-4">
            <StatTile icon="clock" label={t('dnanir.uptime')} value={h?.server?.uptime ?? '—'} />
            <StatTile icon="activity" label={t('dnanir.cpu')} value={h?.server?.cpuLoad ?? '—'} />
            <StatTile icon="chart" label={t('dnanir.memory')} value={h?.server?.memory.rss ?? '—'} />
            <StatTile icon="refresh" label={t('dnanir.latency')} value={h?.performance?.internalLatency ?? '—'} />
          </StatGrid>
          <SectionTitle>{t('dnanir.services')}</SectionTitle>
          <RowList className="xl:w-2/3">
            {Object.entries(h?.services ?? {}).map(([name, service]) => (
              <ListRow key={name} icon="shield" title={name} trailing={<Badge label={service.status} tone={isUp(service.status) ? 'success' : 'danger'} />} />
            ))}
          </RowList>
        </>
      )}
    </ProjectScreen>
  );
}
