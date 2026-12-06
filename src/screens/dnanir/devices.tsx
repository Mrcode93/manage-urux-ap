import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { notify } from '@/components/shared/feedback';
import { copyText } from '@/components/shared/ListBody';
import { Badge, ListRow, StatTile } from '@/components/ui';
import { dnanirAdminApi } from '@/features/dnanir/adminApi';
import { PagedList } from '@/features/overview/PagedList';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount, formatDateTime } from '@/utils/format';

export default function DnanirPushDevicesScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  // Platform totals come with every page; read them from the first page without a search.
  const stats = useQuery({ queryKey: ['dnanir', 'pushDeviceStats'], queryFn: async () => (await dnanirAdminApi.pushDevices(1, '')).stats });

  return (
    <ProjectScreen project="dnanir" title={t('dDevices.title')} subtitle={t('dDevices.desc')}>
      {stats.data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:w-2/3">
          <StatTile icon="device" label="iOS" value={formatCount(stats.data.ios, lang)} />
          <StatTile icon="device" label="Android" value={formatCount(stats.data.android, lang)} />
        </div>
      ) : null}
      <PagedList
        queryKey={(search) => ['dnanir', 'pushDevices', search]}
        fetchPage={(page, search) => dnanirAdminApi.pushDevices(page, search)}
        searchPlaceholder={t('dDevices.search')}
        emptyIcon="device"
        renderItem={(d) => (
          <ListRow
            icon="device"
            title={d.userName || d.userId || t('dDevices.guest')}
            subtitle={[`${d.token.slice(0, 28)}…`, formatDateTime(d.updatedAt ?? d.createdAt, lang)].join(' · ')}
            trailing={d.platform ? <Badge label={d.platform} tone="neutral" /> : undefined}
            onPress={() => {
              void copyText(d.token).then(() => notify(t('common.copied')));
            }}
          />
        )}
      />
    </ProjectScreen>
  );
}
