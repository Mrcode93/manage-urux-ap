import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { AppButton, Badge, ListRow } from '@/components/ui';
import { dnanirAdminApi, type SyncRecord } from '@/features/dnanir/adminApi';
import { PagedList } from '@/features/overview/PagedList';
import { useLanguage } from '@/hooks/useDirection';
import { useLocalSearchParams } from '@/navigation/router';
import { queryClient } from '@/services/queryClient';
import { formatDateTime } from '@/utils/format';

/** A short, human line for one synced record (its first few readable fields). */
const preview = (r: SyncRecord) =>
  Object.entries(r.data ?? {})
    .filter(([k, v]) => !k.startsWith('_') && !k.endsWith('_id') && (typeof v === 'string' || typeof v === 'number'))
    .slice(0, 3)
    .map(([, v]) => String(v))
    .join(' · ');

export default function DnanirSyncDataScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);

  const wipe = async () => {
    if (!(await confirmAction({ title: t('dUsers.wipe'), message: t('dUsers.wipeConfirm'), confirmLabel: t('common.delete'), destructive: true }))) return;
    setBusy(true);
    try {
      await dnanirAdminApi.deleteSyncData(id);
      await queryClient.invalidateQueries({ queryKey: ['dnanir', 'syncData', id] });
      void queryClient.invalidateQueries({ queryKey: ['dnanir', 'cloudSummary', id] });
      void notify(t('common.deleted'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ProjectScreen
      project="dnanir"
      title={t('dUsers.syncData')}
      subtitle={t('dUsers.syncDesc')}
      back
      trailing={<AppButton label={t('dUsers.wipe')} icon="trash" variant="danger" onPress={() => void wipe()} loading={busy} />}
    >
      <PagedList<SyncRecord>
        queryKey={() => ['dnanir', 'syncData', id]}
        fetchPage={(page) => dnanirAdminApi.syncData(id, page)}
        emptyIcon="folder"
        renderItem={(r) => (
          <ListRow
            icon="folder"
            title={r.table}
            subtitle={[preview(r), formatDateTime(r.createdAt, lang)].filter(Boolean).join(' · ')}
            trailing={r.is_deleted ? <Badge label={t('common.deleted')} tone="neutral" /> : r.sync_status === 'conflict' ? <Badge label={t('dUsers.conflict')} tone="warning" /> : undefined}
          />
        )}
      />
    </ProjectScreen>
  );
}
