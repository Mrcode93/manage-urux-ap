import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { useErrorText } from '@/components/shared/feedback';
import { ErrorState, ListRow, LoadingState, RowList, SectionTitle, Switch } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { useOptimisticToggle } from '@/features/overview/useOptimisticToggle';
import { uruxApi, type UruxAppFull, type UruxFeatureFull } from '@/features/urux/api';

export default function UruxAppsScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const apps = useQuery({ queryKey: keys.uruxAllApps, queryFn: uruxApi.allApps });
  const features = useQuery({ queryKey: keys.uruxAllFeatures, queryFn: uruxApi.allFeatures });

  const toggleApp = useOptimisticToggle<UruxAppFull>({
    queryKey: keys.uruxAllApps,
    match: (a, b) => a._id === b._id,
    apply: (a, v) => ({ ...a, is_active: v }),
    send: (a, v) => uruxApi.setAppActive(a._id, v),
  });
  const toggleFeature = useOptimisticToggle<UruxFeatureFull>({
    queryKey: keys.uruxAllFeatures,
    match: (a, b) => a._id === b._id,
    apply: (a, v) => ({ ...a, is_active: v }),
    send: (a, v) => uruxApi.setFeatureActive(a._id, v),
  });

  // Features grouped under their app, so each app's switches sit together.
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; items: UruxFeatureFull[] }>();
    for (const f of features.data ?? []) {
      const key = f.app?._id ?? '';
      const group = map.get(key) ?? { name: f.app?.name ?? t('urux.noApp'), items: [] };
      group.items.push(f);
      map.set(key, group);
    }
    return [...map.values()];
  }, [features.data, t]);

  return (
    <ProjectScreen project="urux" title={t('urux.apps')} subtitle={t('urux.appsDesc')}>
      {apps.isLoading ? (
        <LoadingState />
      ) : apps.error ? (
        <ErrorState message={errorText(apps.error)} onRetry={() => void apps.refetch()} />
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <section className="flex flex-col gap-3">
            <SectionTitle>{t('urux.appsSection')}</SectionTitle>
            <RowList>
              {(apps.data ?? []).map((a) => (
                <ListRow key={a._id} icon="grid" title={a.name} subtitle={a.description} trailing={<Switch label={a.name} value={a.is_active} onValueChange={(v) => toggleApp(a, v)} />} />
              ))}
            </RowList>
          </section>
          <div className="flex flex-col gap-6">
            {groups.map((g) => (
              <section key={g.name} className="flex flex-col gap-3">
                <SectionTitle>{`${t('urux.featuresSection')} · ${g.name}`}</SectionTitle>
                <RowList>
                  {g.items.map((f) => (
                    <ListRow
                      key={f._id}
                      icon="check"
                      title={f.name}
                      subtitle={[f.category, f.description].filter(Boolean).join(' · ')}
                      trailing={<Switch label={f.name} value={f.is_active} onValueChange={(v) => toggleFeature(f, v)} />}
                    />
                  ))}
                </RowList>
              </section>
            ))}
          </div>
        </div>
      )}
    </ProjectScreen>
  );
}
