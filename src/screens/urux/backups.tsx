import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { ListBody } from '@/components/shared/ListBody';
import { AppButton, ListRow, StatTile } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { uruxApi } from '@/features/urux/api';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDateTime } from '@/utils/format';

const MB = 1024 * 1024;

/** List and "back up now". Restore and delete overwrite data, so they are not offered here. */
export default function UruxBackupsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [running, setRunning] = useState(false);
  const backups = useQuery({ queryKey: keys.uruxBackups, queryFn: uruxApi.backups });
  const stats = useQuery({ queryKey: [...keys.uruxBackups, 'stats'], queryFn: uruxApi.backupStats });

  const run = async () => {
    const ok = await confirmAction({ title: t('urux.backupNow'), message: t('urux.backupConfirm'), confirmLabel: t('urux.backupNow') });
    if (!ok) return;
    setRunning(true);
    try {
      await uruxApi.createBackup();
      void queryClient.invalidateQueries({ queryKey: keys.uruxBackups });
      void notify(t('urux.backupDone'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setRunning(false);
    }
  };

  const sorted = [...(backups.data ?? [])].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));

  return (
    <ProjectScreen
      project="urux"
      title={t('urux.backups')}
      subtitle={t('urux.backupsDesc')}
      trailing={<AppButton label={t('urux.backupNow')} icon="upload" onPress={() => void run()} loading={running} />}
    >
      {stats.data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:w-2/3">
          <StatTile icon="download" label={t('urux.totalBackups')} value={formatCount(stats.data.totalBackups, lang)} />
          <StatTile icon="chart" label={t('urux.totalSize')} value={stats.data.totalSizeFormatted} />
        </div>
      ) : null}
      <ListBody
        query={backups}
        rows={sorted}
        emptyIcon="download"
        render={(b) => <ListRow key={b.filename} icon="download" title={formatDateTime(b.createdAt, lang)} subtitle={`${(b.size / MB).toFixed(1)} MB · ${b.filename}`} />}
      />
    </ProjectScreen>
  );
}
