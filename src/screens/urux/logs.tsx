import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { ListRow } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { PagedList } from '@/features/overview/PagedList';
import { uruxApi, type AdminActivity } from '@/features/urux/api';
import { useLanguage } from '@/hooks/useDirection';
import { formatDateTime } from '@/utils/format';

type Row = AdminActivity & { _id: string };

export default function UruxLogsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  return (
    <ProjectScreen project="urux" title={t('urux.logs')} subtitle={t('urux.logsDesc')}>
      <PagedList<Row>
        queryKey={() => keys.uruxLogs()}
        fetchPage={async (page) => {
          const res = await uruxApi.activities(page);
          return { ...res, items: res.items.map((a, i) => ({ ...a, _id: a.id ?? `${page}-${i}` })) };
        }}
        emptyIcon="activity"
        renderItem={(a) => (
          <ListRow icon="activity" title={a.description || a.action} subtitle={[a.adminName || a.adminUsername, formatDateTime(a.timestamp, lang)].filter(Boolean).join(' · ')} />
        )}
      />
    </ProjectScreen>
  );
}
