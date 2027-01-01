import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, pickFiles, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { AppButton, AppInput, Card, EmptyState, ErrorState, LoadingState, SectionTitle, Switch } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { useOptimisticToggle } from '@/features/overview/useOptimisticToggle';
import { ApiError } from '@/features/projects/services/http';
import { uruxApi } from '@/features/urux/api';
import { isReleaseVersion } from '@/features/urux/domain/releaseFiles';
import { isFileApp, STORE_APP_IDS, storeApi, type StoreFile, type StorePlan } from '@/features/urux/store';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatDate, formatMoney, isolate } from '@/utils/format';

/** What the store sells. A plan nobody ordered can be deleted; a sold one is turned off instead. */
export default function UruxStorePlansScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  // undefined = closed, null = new
  const [form, setForm] = useState<StorePlan | null>();
  const plans = useQuery({ queryKey: keys.uruxStorePlans, queryFn: storeApi.plans });
  const apps = useQuery({ queryKey: keys.uruxApps, queryFn: uruxApi.apps });
  const features = useQuery({ queryKey: keys.uruxFeatures(''), queryFn: () => uruxApi.features() });
  const files = useQuery({ queryKey: keys.uruxStoreFiles, queryFn: storeApi.files });
  const toggle = useOptimisticToggle<StorePlan>({
    queryKey: keys.uruxStorePlans,
    match: (a, b) => a._id === b._id,
    apply: (a, v) => ({ ...a, isActive: v }),
    send: (a, v) => storeApi.setPlanActive(a._id, v),
  });

  const sellable = (apps.data ?? []).filter((a) => (STORE_APP_IDS as readonly string[]).includes(a._id) || isFileApp(a._id));
  // A new plan's app is chosen in the form itself, so both hints say what a file needs.
  const fileForm = isFileApp(form?.app?._id);
  const fields: FieldSpec[] = [
    ...(form ? [] : ([{ key: 'app', label: t('shop.app'), kind: 'select', required: true, options: sellable.map((a) => ({ value: a._id, label: a.name })) }] as FieldSpec[])),
    { key: 'ar', label: t('shop.nameAr'), kind: 'text', required: true },
    { key: 'en', label: t('shop.nameEn'), kind: 'text' },
    { key: 'price', label: `${t('shop.price')} (${t('common.iqd')})`, kind: 'number', required: true },
    { key: 'oldPrice', label: `${t('shop.oldPrice')} (${t('common.iqd')})`, kind: 'number', hint: t('shop.oldPriceHint') },
    ...(fileForm ? [] : ([
    { key: 'days', label: t('shop.days'), kind: 'number', hint: t('shop.daysHint') },
    { key: 'features', label: t('shop.features'), kind: 'multiselect', options: (features.data ?? []).map((f) => ({ value: f.name, label: f.description || f.name })), hint: t('shop.featuresHint') },
    ] as FieldSpec[])),
    { key: 'order', label: t('shop.order'), kind: 'number', hint: t('shop.orderHint') },
  ];
  const initial: FormValues | undefined = form
    ? {
        ar: form.name.ar,
        en: form.name.en ?? '',
        price: String(form.price),
        oldPrice: form.oldPrice ? String(form.oldPrice) : '',
        days: form.durationDays === null ? '' : String(form.durationDays),
        features: form.features,
        order: String(form.sortOrder),
      }
    : undefined;

  const save = async (v: FormValues) => {
    const chosen = fv.list(v.features);
    const file = isFileApp(form ? form.app?._id : fv.str(v.app));
    if (!file && !chosen.length) throw new Error(t('shop.chooseFeatures'));
    const price = fv.num(v.price) ?? 0;
    const oldPrice = fv.num(v.oldPrice) || null;
    if (oldPrice !== null && oldPrice <= price) throw new Error(t('shop.oldPriceLow'));
    await storeApi.savePlan(form?._id, {
      app: form ? undefined : fv.str(v.app),
      name: { ar: fv.str(v.ar), en: fv.str(v.en) },
      price,
      oldPrice,
      durationDays: file ? null : (fv.num(v.days) ?? null),
      features: file ? [] : chosen,
      sortOrder: fv.num(v.order) ?? 0,
    });
    await queryClient.invalidateQueries({ queryKey: keys.uruxStorePlans });
    void notify(t('common.saved'));
  };

  const onToggle = async (p: StorePlan, value: boolean) => {
    // Turning it on puts it on sale at once: confirm that direction.
    if (value) {
      const ok = await confirmAction({ title: p.name.ar, message: t('shop.onConfirm', { price: formatMoney(p.price, t('common.iqd'), lang) }), confirmLabel: t('shop.turnOn') });
      if (!ok) return;
    }
    toggle(p, value);
  };

  const remove = async (p: StorePlan) => {
    const ok = await confirmAction({ title: p.name.ar, message: t('shop.deleteConfirm'), confirmLabel: t('shop.deletePlan'), destructive: true });
    if (!ok) return;
    try {
      await storeApi.deletePlan(p._id);
      await queryClient.invalidateQueries({ queryKey: keys.uruxStorePlans });
      void notify(t('shop.deleted'));
    } catch (e) {
      void notify(e instanceof ApiError && e.status === 409 ? t('shop.planSold') : errorText(e));
    }
  };

  const groups = new Map<string, StorePlan[]>();
  for (const p of plans.data ?? []) {
    const name = p.app?.name ?? '—';
    groups.set(name, [...(groups.get(name) ?? []), p]);
  }

  return (
    <ProjectScreen project="urux" title={t('shop.plans')} subtitle={t('shop.plansDesc')} trailing={<HeaderButton icon="plus" label={t('shop.addPlan')} onPress={() => setForm(null)} />}>
      {files.data?.length ? (
        <div className="grid gap-4 xl:grid-cols-3">
          {files.data.map((f) => <FileCard key={f.app} file={f} />)}
        </div>
      ) : null}
      {plans.isLoading ? (
        <LoadingState variant="cards" />
      ) : plans.error ? (
        <ErrorState message={errorText(plans.error)} onRetry={() => void plans.refetch()} />
      ) : !plans.data?.length ? (
        <div className="card">
          <EmptyState message={t('shop.noPlans')} icon="tag" />
        </div>
      ) : (
        [...groups.entries()].map(([name, items]) => (
          <section key={name} className="flex flex-col gap-3">
            <SectionTitle>{name}</SectionTitle>
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {items.map((p) => (
                <Card key={p._id} className={p.isActive ? '' : 'opacity-70'}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[17px] font-semibold text-ink">{(lang === 'en' && p.name.en) || p.name.ar}</p>
                      <p className="text-[13px] text-ink-2">
                        {[p.durationDays ? t('urux.duration', { count: p.durationDays }) : t('urux.lifetime'), isFileApp(p.app?._id) ? t('shop.asFile') : t('shop.featureCount', { count: p.features.length })].join(' · ')}
                      </p>
                    </div>
                    <Switch label={p.name.ar} value={p.isActive} onValueChange={(v) => void onToggle(p, v)} />
                  </div>
                  <p className="text-2xl font-semibold tracking-tight text-ink">
                    {formatMoney(p.price, t('common.iqd'), lang)}
                    {p.oldPrice && p.oldPrice > p.price ? <s className="ms-3 text-[15px] font-normal tracking-normal text-ink-2">{formatMoney(p.oldPrice, t('common.iqd'), lang)}</s> : null}
                  </p>
                  <div className="flex gap-2 border-t border-line pt-3">
                    <AppButton label={t('shop.editPlan')} icon="edit" size="sm" variant="secondary" onPress={() => setForm(p)} />
                    <AppButton label={t('shop.deletePlan')} icon="trash" size="sm" variant="ghost" onPress={() => void remove(p)} />
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ))
      )}
      <FormSheet
        visible={form !== undefined}
        title={form ? t('shop.editPlan') : t('shop.addPlan')}
        fields={fields}
        initial={initial}
        submitLabel={t('common.save')}
        onSubmit={save}
        onClose={() => setForm(undefined)}
      />
    </ProjectScreen>
  );
}

/** Something sold as a zip: which version buyers get now, and sending a newer one. */
function FileCard({ file }: { file: StoreFile }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [version, setVersion] = useState('');
  const [notes, setNotes] = useState({ ar: '', en: '' });
  const [progress, setProgress] = useState<string>();

  const upload = async () => {
    const v = version.trim();
    if (!isReleaseVersion(v)) return notify(t('releases.badVersion'));
    const [picked] = await pickFiles({ accept: '.zip' });
    if (!picked) return;
    // The editions look alike: never put a dearer one's file behind a cheaper price.
    if (!picked.name.startsWith(`${file.app}-`)) return notify(t('shop.fileWrong'), t('shop.fileWrongText', { expected: isolate(`${file.app}-${v}.zip`), name: isolate(picked.name) }));
    const ok = await confirmAction({ title: file.name, message: [t('shop.fileConfirm', { name: isolate(picked.name), version: isolate(v) }), file.current && !notes.ar.trim() ? t('shop.noNotes') : ''].filter(Boolean).join('\n'), confirmLabel: t('shop.fileUpload') });
    if (!ok) return;
    const show = (done: number) => setProgress(`${Math.round(done * 100)}%`);
    show(0);
    try {
      await storeApi.uploadFile(file.app, v, notes, picked, show);
      setVersion('');
      setNotes({ ar: '', en: '' });
      // The first upload also creates the app its plans belong to.
      await Promise.all([keys.uruxStoreFiles, keys.uruxApps].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      void notify(t('shop.fileDone'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setProgress(undefined);
    }
  };

  return (
    <Card className="gap-3">
      <div>
        <p className="text-[17px] font-semibold text-ink">{t('shop.fileTitle', { name: file.name })}</p>
        <p className="text-[13px] text-ink-2">
          {file.current
            ? [isolate(file.current.version), isolate(`${(file.current.size / 1024 / 1024).toFixed(1)} MB`), formatDate(file.current.uploadedAt, lang)].join(' · ')
            : t('shop.fileNone')}
        </p>
      </div>
      {/* Nobody has an older version than the first. */}
      {file.current ? (
        <>
          <AppInput label={t('shop.notesAr')} hint={t('shop.notesHint')} value={notes.ar} onChangeText={(ar) => setNotes((n) => ({ ...n, ar }))} multiline rows={3} maxLength={2000} dir="rtl" />
          <AppInput label={t('shop.notesEn')} value={notes.en} onChangeText={(en) => setNotes((n) => ({ ...n, en }))} multiline rows={3} maxLength={2000} dir="ltr" />
        </>
      ) : null}
      <div className="flex flex-wrap items-end gap-3">
        <AppInput label={t('updates.version')} placeholder="1.0.0" value={version} onChangeText={setVersion} dir="ltr" />
        <AppButton label={progress ?? t('shop.fileUpload')} icon="upload" onPress={() => void upload()} loading={progress !== undefined} />
      </div>
    </Card>
  );
}
