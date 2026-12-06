import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { ListBody } from '@/components/shared/ListBody';
import { AppButton, ListRow } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { urfitAdminApi } from '@/features/urfit/adminApi';
import { urfitApi, type BackupItem } from '@/features/urfit/api';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatDateTime } from '@/utils/format';

/** List, "back up now", and per backup: restore (merge or replace) or delete. */
export default function UrfitBackupsScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [running, setRunning] = useState(false);
  const backups = useQuery({ queryKey: keys.urfitBackups, queryFn: urfitApi.backups });

  const run = async () => {
    const ok = await confirmAction({ title: t('backups.runNow'), message: t('backups.runConfirm'), confirmLabel: t('backups.runNow') });
    if (!ok) return;
    setRunning(true);
    try {
      const res = await urfitApi.runBackup();
      if (res.ok) {
        void notify(t('backups.done', { collections: res.collections ?? 0, size: res.sizeMb ?? 0 }));
        void backups.refetch();
      } else {
        void notify(t('backups.failed', { error: res.error ?? '' }));
      }
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setRunning(false);
    }
  };

  const open = async (b: BackupItem) => {
    const name = b.createdAt ? formatDateTime(b.createdAt, lang) : b.name;
    const action = await chooseAction(name, [
      { key: 'merge', label: t('uBackups.restoreMerge') },
      { key: 'replace', label: t('uBackups.restoreReplace'), destructive: true },
      { key: 'delete', label: t('common.delete'), destructive: true },
    ]);
    try {
      if (
        (action === 'merge' || action === 'replace') &&
        (await confirmAction({ title: t('common.restore'), message: t(`uBackups.${action}Confirm`, { name }), confirmLabel: t('common.restore'), destructive: action === 'replace' }))
      ) {
        setRunning(true);
        const res = await urfitAdminApi.restoreBackup(b.name, action);
        void notify(res?.error ? t('backups.failed', { error: res.error }) : t('uBackups.restored'));
        void queryClient.invalidateQueries({ queryKey: ['urfit'] });
      }
      if (action === 'delete' && (await confirmAction({ title: t('common.delete'), message: t('common.deleteConfirm', { name }), confirmLabel: t('common.delete'), destructive: true }))) {
        await urfitAdminApi.deleteBackup(b.name);
        void backups.refetch();
      }
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setRunning(false);
    }
  };

  return (
    <ProjectScreen project="urfit" title={t('backups.title')} subtitle={t('backups.desc')} trailing={<AppButton label={t('backups.runNow')} icon="upload" onPress={() => void run()} loading={running} />}>
      <ListBody
        query={backups}
        rows={backups.data}
        emptyIcon="download"
        render={(b) => (
          <ListRow
            key={b.name}
            icon="download"
            title={b.createdAt ? formatDateTime(b.createdAt, lang) : b.name}
            subtitle={[b.sizeMb != null ? `${b.sizeMb} MB` : undefined, b.totalDocs ? t('backups.docs', { count: Number(b.totalDocs) }) : undefined].filter(Boolean).join(' · ')}
            onPress={() => void open(b)}
          />
        )}
      />
    </ProjectScreen>
  );
}
