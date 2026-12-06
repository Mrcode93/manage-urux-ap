import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { ListBody } from '@/components/shared/ListBody';
import { AppButton, ListRow } from '@/components/ui';
import { dnanirAdminApi, type DnanirBackup } from '@/features/dnanir/adminApi';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatDateTime } from '@/utils/format';

const KEY = ['dnanir', 'backups'] as const;
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export default function DnanirBackupsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const backups = useQuery({ queryKey: KEY, queryFn: dnanirAdminApi.backups });
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    try {
      await dnanirAdminApi.createBackup();
      await queryClient.invalidateQueries({ queryKey: KEY });
      void notify(t('dBackups.created'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setRunning(false);
    }
  };

  const open = async (b: DnanirBackup) => {
    const name = b.backupName || b.filename;
    const action = await chooseAction(name, [
      { key: 'restore', label: t('common.restore') },
      { key: 'delete', label: t('common.delete'), destructive: true },
    ]);
    try {
      if (action === 'restore' && (await confirmAction({ title: t('common.restore'), message: t('dBackups.restoreConfirm', { name }), confirmLabel: t('common.restore'), destructive: true }))) {
        await dnanirAdminApi.restoreBackup(b._id);
        void notify(t('dBackups.restored'));
      }
      if (action === 'delete' && (await confirmAction({ title: t('common.delete'), message: t('common.deleteConfirm', { name }), confirmLabel: t('common.delete'), destructive: true }))) {
        await dnanirAdminApi.deleteBackup(b._id);
        await queryClient.invalidateQueries({ queryKey: KEY });
      }
    } catch (e) {
      void notify(errorText(e));
    }
  };

  const sorted = [...(backups.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <ProjectScreen project="dnanir" title={t('dBackups.title')} subtitle={t('dBackups.desc')} trailing={<AppButton label={t('dBackups.runNow')} icon="upload" onPress={() => void run()} loading={running} />}>
      <ListBody
        query={backups}
        rows={sorted}
        emptyIcon="download"
        render={(b) => (
          <ListRow
            key={b._id}
            icon="download"
            title={b.backupName || b.filename}
            subtitle={[formatDateTime(b.createdAt, lang), mb(b.size), b.storageType].filter(Boolean).join(' · ')}
            onPress={() => void open(b)}
          />
        )}
      />
    </ProjectScreen>
  );
}
