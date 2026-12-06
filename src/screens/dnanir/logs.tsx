import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { ListRow } from '@/components/ui';
import { dnanirAdminApi } from '@/features/dnanir/adminApi';
import { PagedList } from '@/features/overview/PagedList';
import { useLanguage } from '@/hooks/useDirection';
import { formatDateTime } from '@/utils/format';

export default function DnanirLogsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  return (
    <ProjectScreen project="dnanir" title={t('dLogs.title')} subtitle={t('dLogs.desc')}>
      <PagedList
        queryKey={() => ['dnanir', 'activityLogs']}
        fetchPage={(page) => dnanirAdminApi.activityLogs(page)}
        emptyIcon="notes"
        renderItem={(log) => (
          <ListRow
            icon="notes"
            title={log.details || log.action}
            subtitle={[log.adminId?.name || log.adminId?.username, log.action, log.targetType, formatDateTime(log.createdAt, lang)].filter(Boolean).join(' · ')}
          />
        )}
      />
    </ProjectScreen>
  );
}
