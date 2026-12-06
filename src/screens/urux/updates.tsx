import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, useErrorText } from '@/components/shared/feedback';
import { EmptyState, ErrorState, ListRow, LoadingState, RowList, SectionTitle, Switch } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { useOptimisticToggle } from '@/features/overview/useOptimisticToggle';
import { uruxApi, type DesktopUpdate } from '@/features/urux/api';
import { useLanguage } from '@/hooks/useDirection';
import { formatCount, formatDate, isolate } from '@/utils/format';

const MB = 1024 * 1024;

/** Desktop releases per app. Switching a release off stops the auto-updater offering it. */
export default function UruxUpdatesScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const updates = useQuery({ queryKey: keys.uruxDesktopUpdates, queryFn: uruxApi.desktopUpdates });
  const toggle = useOptimisticToggle<DesktopUpdate>({
    queryKey: keys.uruxDesktopUpdates,
    match: (a, b) => a.platform === b.platform && a.version === b.version && a.app?._id === b.app?._id,
    apply: (a, v) => ({ ...a, isActive: v }),
    send: (a, v) => uruxApi.setUpdateActive(a, v),
  });

  const groups = useMemo(() => {
    const map = new Map<string, DesktopUpdate[]>();
    for (const u of updates.data ?? []) {
      const name = u.app?.name ?? t('urux.noApp');
      map.set(name, [...(map.get(name) ?? []), u]);
    }
    return [...map.entries()].map(([name, items]) => ({ name, items: items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }));
  }, [updates.data, t]);

  const onToggle = async (u: DesktopUpdate, value: boolean) => {
    // Turning a release off removes it from the updater for everyone: confirm that direction.
    if (!value) {
      const ok = await confirmAction({ title: `${u.version} · ${u.platform}`, message: t('urux.offConfirm'), confirmLabel: t('urux.turnOff'), destructive: true });
      if (!ok) return;
    }
    toggle(u, value);
  };

  return (
    <ProjectScreen project="urux" title={t('urux.updates')} subtitle={updates.data ? `${t('urux.updatesDesc')} · ${formatCount(updates.data.length, lang)}` : t('urux.updatesDesc')}>
      {updates.isLoading ? (
        <LoadingState />
      ) : updates.error ? (
        <ErrorState message={errorText(updates.error)} onRetry={() => void updates.refetch()} />
      ) : !groups.length ? (
        <div className="card">
          <EmptyState message={t('common.empty')} icon="download" />
        </div>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          {groups.map((g) => (
            <section key={g.name} className="flex flex-col gap-3">
              <SectionTitle>{g.name}</SectionTitle>
              <RowList>
                {g.items.map((u) => (
                  <ListRow
                    key={`${u.platform}-${u.version}-${u._id}`}
                    icon="download"
                    title={`${isolate(u.version)} · ${u.platform}`}
                    subtitle={[`${(u.fileSize / MB).toFixed(1)} MB`, t('urux.downloads', { count: u.downloadCount ?? 0 }), formatDate(u.createdAt, lang)].join(' · ')}
                    trailing={<Switch label={u.version} value={u.isActive !== false} onValueChange={(v) => void onToggle(u, v)} />}
                  />
                ))}
              </RowList>
            </section>
          ))}
        </div>
      )}
    </ProjectScreen>
  );
}
