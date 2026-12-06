import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { AppButton, Card, EmptyState, ErrorState, LoadingState, SectionTitle, Switch } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { useOptimisticToggle } from '@/features/overview/useOptimisticToggle';
import { ApiError } from '@/features/projects/services/http';
import { uruxApi } from '@/features/urux/api';
import { STORE_APP_IDS, storeApi, type StorePlan } from '@/features/urux/store';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatMoney } from '@/utils/format';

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
  const toggle = useOptimisticToggle<StorePlan>({
    queryKey: keys.uruxStorePlans,
    match: (a, b) => a._id === b._id,
    apply: (a, v) => ({ ...a, isActive: v }),
    send: (a, v) => storeApi.setPlanActive(a._id, v),
  });

  const sellable = (apps.data ?? []).filter((a) => (STORE_APP_IDS as readonly string[]).includes(a._id));
  const fields: FieldSpec[] = [
    ...(form ? [] : ([{ key: 'app', label: t('shop.app'), kind: 'select', required: true, options: sellable.map((a) => ({ value: a._id, label: a.name })) }] as FieldSpec[])),
    { key: 'ar', label: t('shop.nameAr'), kind: 'text', required: true },
    { key: 'en', label: t('shop.nameEn'), kind: 'text' },
    { key: 'price', label: `${t('shop.price')} (${t('common.iqd')})`, kind: 'number', required: true },
    { key: 'days', label: t('shop.days'), kind: 'number', hint: t('shop.daysHint') },
    { key: 'features', label: t('shop.features'), kind: 'multiselect', options: (features.data ?? []).map((f) => ({ value: f.name, label: f.description || f.name })) },
    { key: 'order', label: t('shop.order'), kind: 'number', hint: t('shop.orderHint') },
  ];
  const initial: FormValues | undefined = form
    ? {
        ar: form.name.ar,
        en: form.name.en ?? '',
        price: String(form.price),
        days: form.durationDays === null ? '' : String(form.durationDays),
        features: form.features,
        order: String(form.sortOrder),
      }
    : undefined;

  const save = async (v: FormValues) => {
    const chosen = fv.list(v.features);
    if (!chosen.length) throw new Error(t('shop.chooseFeatures'));
    await storeApi.savePlan(form?._id, {
      app: form ? undefined : fv.str(v.app),
      name: { ar: fv.str(v.ar), en: fv.str(v.en) },
      price: fv.num(v.price) ?? 0,
      durationDays: fv.num(v.days) ?? null,
      features: chosen,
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
                        {[p.durationDays ? t('urux.duration', { count: p.durationDays }) : t('urux.lifetime'), t('shop.featureCount', { count: p.features.length })].join(' · ')}
                      </p>
                    </div>
                    <Switch label={p.name.ar} value={p.isActive} onValueChange={(v) => void onToggle(p, v)} />
                  </div>
                  <p className="text-2xl font-semibold tracking-tight text-ink">{formatMoney(p.price, t('common.iqd'), lang)}</p>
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
