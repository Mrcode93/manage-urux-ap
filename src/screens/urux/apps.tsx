import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { AppButton, AppText, ErrorState, ListRow, LoadingState, RowList, SectionTitle, Switch } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { useOptimisticToggle } from '@/features/overview/useOptimisticToggle';
import { FEATURE_CATEGORIES, type FeatureCategory, uruxApi, type UruxAppFull, type UruxFeatureFull } from '@/features/urux/api';
import { queryClient } from '@/services/queryClient';

/** A feature's key, as the desktop apps check it: resto_waiter_app, cloud-backups. */
const FEATURE_KEY = /^[a-z0-9][a-z0-9_-]{1,99}$/;

/** undefined = closed, null = new. */
type Editing<T> = T | null | undefined;

/** Desktop apps and their licence features: add, edit, turn on or off. */
export default function UruxAppsScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const apps = useQuery({ queryKey: keys.uruxAllApps, queryFn: uruxApi.allApps });
  const features = useQuery({ queryKey: keys.uruxAllFeatures, queryFn: uruxApi.allFeatures });
  const [appForm, setAppForm] = useState<Editing<UruxAppFull>>();
  const [featureForm, setFeatureForm] = useState<Editing<UruxFeatureFull>>();
  // A new feature started from an app's section belongs to that app.
  const [featureApp, setFeatureApp] = useState('');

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
    const map = new Map<string, { id: string; name: string; items: UruxFeatureFull[] }>();
    for (const f of features.data ?? []) {
      const key = f.app?._id ?? '';
      const group = map.get(key) ?? { id: key, name: f.app?.name ?? t('urux.noApp'), items: [] };
      group.items.push(f);
      map.set(key, group);
    }
    return [...map.values()];
  }, [features.data, t]);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.uruxAllApps }),
      queryClient.invalidateQueries({ queryKey: keys.uruxAllFeatures }),
      // Pickers elsewhere (codes, store plans) list the active apps and features.
      queryClient.invalidateQueries({ queryKey: keys.uruxApps }),
      queryClient.invalidateQueries({ queryKey: ['urux', 'features'] }),
    ]);

  // ── App form ────────────────────────────────────────────────────────────────
  const appFields: FieldSpec[] = [
    { key: 'name', label: t('urux.appName'), kind: 'text', required: true, hint: t('urux.appNameHint') },
    { key: 'description', label: t('urux.description'), kind: 'multiline', required: true },
    { key: 'icon', label: t('urux.appIcon'), kind: 'image', upload: uruxApi.uploadAppIcon },
    { key: 'active', label: t('urux.active'), kind: 'switch' },
  ];
  const appInitial: FormValues = appForm
    ? { name: appForm.name, description: appForm.description ?? '', icon: appForm.icon ?? '', active: appForm.is_active }
    : { active: true };
  const saveApp = async (v: FormValues) => {
    const icon = fv.str(v.icon);
    if (!icon) throw new Error(t('urux.iconRequired'));
    await uruxApi.saveApp(appForm?._id, { name: fv.str(v.name), description: fv.str(v.description), icon, is_active: fv.bool(v.active) });
    await refresh();
    notify(t('common.saved'));
  };

  // ── Feature form ────────────────────────────────────────────────────────────
  const featureFields: FieldSpec[] = [
    // The key is in codes and licences already issued: set once, never renamed here.
    ...(featureForm
      ? []
      : ([{ key: 'name', label: t('urux.featureKey'), kind: 'text', required: true, placeholder: 'resto_waiter_app', hint: t('urux.featureKeyHint') }] as FieldSpec[])),
    { key: 'description', label: t('urux.featureLabel'), kind: 'text', required: true, hint: t('urux.featureLabelHint') },
    { key: 'app', label: t('urux.app'), kind: 'select', required: true, options: (apps.data ?? []).map((a) => ({ value: a._id, label: a.name })) },
    { key: 'category', label: t('urux.category'), kind: 'select', required: true, options: FEATURE_CATEGORIES.map((c) => ({ value: c, label: t(`urux.categories.${c}`) })) },
    { key: 'active', label: t('urux.active'), kind: 'switch' },
  ];
  const featureInitial: FormValues = featureForm
    ? { description: featureForm.description ?? '', app: featureForm.app?._id ?? '', category: featureForm.category ?? 'premium', active: featureForm.is_active }
    : { app: featureApp, category: 'premium', active: true };
  const saveFeature = async (v: FormValues) => {
    const name = featureForm ? featureForm.name : fv.str(v.name).toLowerCase();
    if (!FEATURE_KEY.test(name)) throw new Error(t('urux.featureKeyInvalid'));
    if (fv.str(v.description).length < 5) throw new Error(t('urux.featureLabelShort'));
    await uruxApi.saveFeature(featureForm?._id, {
      name,
      description: fv.str(v.description),
      category: fv.str(v.category) as FeatureCategory,
      app_id: fv.str(v.app),
      is_active: fv.bool(v.active),
    });
    await refresh();
    notify(t('common.saved'));
  };
  const newFeature = (appId: string) => {
    setFeatureApp(appId);
    setFeatureForm(null);
  };

  return (
    <ProjectScreen
      project="urux"
      title={t('urux.apps')}
      subtitle={t('urux.appsDesc')}
      trailing={
        <>
          <AppButton label={t('urux.addFeature')} icon="plus" variant="secondary" onPress={() => newFeature('')} />
          <AppButton label={t('urux.addApp')} icon="plus" onPress={() => setAppForm(null)} />
        </>
      }
    >
      {apps.isLoading ? (
        <LoadingState />
      ) : apps.error ? (
        <ErrorState message={errorText(apps.error)} onRetry={() => void apps.refetch()} />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <section className="flex flex-col gap-3">
              <SectionTitle>{t('urux.appsSection')}</SectionTitle>
              <RowList>
                {(apps.data ?? []).map((a) => (
                  <ListRow
                    key={a._id}
                    icon="grid"
                    title={a.name}
                    subtitle={a.description}
                    onPress={() => setAppForm(a)}
                    chevron={false}
                    trailing={<Switch label={a.name} value={a.is_active} onValueChange={(v) => toggleApp(a, v)} />}
                  />
                ))}
              </RowList>
            </section>
            <div className="flex flex-col gap-6">
              {groups.map((g) => (
                <section key={g.id || g.name} className="flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <SectionTitle>{`${t('urux.featuresSection')} · ${g.name}`}</SectionTitle>
                    </div>
                    {g.id ? <AppButton label={t('urux.addHere')} icon="plus" variant="ghost" size="sm" onPress={() => newFeature(g.id)} /> : null}
                  </div>
                  <RowList>
                    {g.items.map((f) => (
                      <ListRow
                        key={f._id}
                        icon="check"
                        title={f.description || f.name}
                        subtitle={[f.name, f.category ? t(`urux.categories.${f.category}`, { defaultValue: f.category }) : ''].filter(Boolean).join(' · ')}
                        onPress={() => setFeatureForm(f)}
                        chevron={false}
                        trailing={<Switch label={f.description || f.name} value={f.is_active} onValueChange={(v) => toggleFeature(f, v)} />}
                      />
                    ))}
                  </RowList>
                </section>
              ))}
            </div>
          </div>
          <AppText variant="bodySm" color="textTertiary" align="center">
            {t('urux.tapToEdit')}
          </AppText>
        </div>
      )}
      <FormSheet
        visible={appForm !== undefined}
        title={appForm ? t('urux.editApp') : t('urux.addApp')}
        fields={appFields}
        initial={appInitial}
        submitLabel={t('common.save')}
        onSubmit={saveApp}
        onClose={() => setAppForm(undefined)}
      />
      <FormSheet
        visible={featureForm !== undefined}
        title={featureForm ? t('urux.editFeature') : t('urux.addFeature')}
        intro={
          featureForm ? (
            <AppText variant="bodySm" color="textSecondary">
              {t('urux.featureKeyFixed', { key: featureForm.name })}
            </AppText>
          ) : undefined
        }
        fields={featureFields}
        initial={featureInitial}
        submitLabel={t('common.save')}
        onSubmit={saveFeature}
        onClose={() => setFeatureForm(undefined)}
      />
    </ProjectScreen>
  );
}
