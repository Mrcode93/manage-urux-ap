import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { AppButton, AppInput, AppText, Badge, Card, EmptyState, ErrorState, LoadingState, Switch } from '@/components/ui';
import { dnanirAdminApi, type PlanInput } from '@/features/dnanir/adminApi';
import { dnanirApi, type DnanirPlan } from '@/features/dnanir/api';
import { keys } from '@/features/overview/hooks';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatMoney } from '@/utils/format';

/** The plans users can buy: add, edit every field, switch on or off, change the price, delete. */
export default function DnanirPlansScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const plans = useQuery({ queryKey: keys.dnanirPlans, queryFn: dnanirApi.plans });
  // undefined = closed, null = new plan
  const [form, setForm] = useState<DnanirPlan | null>();

  const fields: FieldSpec[] = [
    { key: 'name', label: t('common.name'), kind: 'text', required: true },
    { key: 'description', label: t('common.description'), kind: 'multiline' },
    { key: 'tier', label: t('plans.tier'), kind: 'select', required: true, options: [{ value: 'PRO', label: 'Pro' }, { value: 'BASIC', label: 'Basic' }] },
    { key: 'price', label: t('common.price'), kind: 'number', required: true },
    { key: 'currency', label: t('common.currency'), kind: 'select', required: true, options: [{ value: 'IQD', label: t('common.iqd') }, { value: 'USD', label: 'USD' }] },
    { key: 'durationValue', label: t('plans.durationValue'), kind: 'number', required: true },
    {
      key: 'durationUnit',
      label: t('plans.durationUnit'),
      kind: 'select',
      required: true,
      options: (['day', 'month', 'year', 'lifetime'] as const).map((u) => ({ value: u, label: t(`plans.units.${u}`) })),
    },
    { key: 'type', label: t('plans.type'), kind: 'select', options: [{ value: 'recurring', label: t('plans.recurring') }, { value: 'one-time', label: t('plans.oneTime') }] },
    { key: 'badge', label: t('plans.badge'), kind: 'text' },
    { key: 'sortOrder', label: t('common.order'), kind: 'number' },
    { key: 'features', label: t('plans.features'), kind: 'multiline', hint: t('form.oneLine') },
    { key: 'isActive', label: t('plans.active'), kind: 'switch' },
  ];
  const toBody = (v: FormValues): PlanInput => ({
    name: fv.str(v.name),
    description: fv.optStr(v.description),
    tier: fv.str(v.tier) as DnanirPlan['tier'],
    price: fv.num(v.price) ?? 0,
    currency: fv.str(v.currency),
    durationValue: fv.num(v.durationValue) ?? 1,
    durationUnit: fv.str(v.durationUnit) as DnanirPlan['durationUnit'],
    type: (fv.optStr(v.type) as DnanirPlan['type']) ?? 'recurring',
    badge: fv.optStr(v.badge),
    sortOrder: fv.num(v.sortOrder),
    features: fv.lines(v.features),
    isActive: fv.bool(v.isActive),
  });
  const save = async (v: FormValues) => {
    if (form) await dnanirAdminApi.updatePlan(form._id, toBody(v));
    else await dnanirAdminApi.createPlan(toBody(v));
    await queryClient.invalidateQueries({ queryKey: keys.dnanirPlans });
    void notify(t('common.saved'));
  };
  const more = async (p: DnanirPlan) => {
    const action = await chooseAction(p.name, [
      { key: 'edit', label: t('plans.editAll') },
      { key: 'delete', label: t('plans.delete'), destructive: true },
      { key: 'forever', label: t('plans.deleteForever'), destructive: true },
    ]);
    if (action === 'edit') setForm(p);
    try {
      if (action === 'delete' && (await confirmAction({ title: t('plans.delete'), message: t('plans.deleteConfirm', { name: p.name }), confirmLabel: t('common.delete'), destructive: true }))) {
        await dnanirAdminApi.deletePlan(p._id);
      } else if (action === 'forever' && (await confirmAction({ title: t('plans.deleteForever'), message: t('plans.deleteForeverConfirm', { name: p.name }), confirmLabel: t('common.delete'), destructive: true }))) {
        await dnanirAdminApi.deletePlanForever(p._id);
      } else return;
      await queryClient.invalidateQueries({ queryKey: keys.dnanirPlans });
    } catch (e) {
      void notify(errorText(e));
    }
  };

  const sorted = [...(plans.data ?? [])].sort((a, b) => (a.tier === b.tier ? a.price - b.price : a.tier === 'PRO' ? -1 : 1));

  return (
    <ProjectScreen project="dnanir" title={t('plans.title')} subtitle={t('plans.desc')} trailing={<HeaderButton icon="plus" label={t('plans.add')} onPress={() => setForm(null)} />}>
      {plans.isLoading ? (
        <LoadingState variant="cards" />
      ) : plans.error ? (
        <ErrorState message={errorText(plans.error)} onRetry={() => void plans.refetch()} />
      ) : !sorted.length ? (
        <EmptyState message={t('common.empty')} icon="shield" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {sorted.map((p) => (
            <PlanCard key={p._id} plan={p} onMore={() => void more(p)} />
          ))}
        </div>
      )}
      <FormSheet
        visible={form !== undefined}
        title={form ? form.name : t('plans.add')}
        fields={fields}
        initial={
          form
            ? {
                name: form.name,
                description: form.description ?? '',
                tier: form.tier,
                price: String(form.price),
                currency: form.currency,
                durationValue: String(form.durationValue),
                durationUnit: form.durationUnit,
                type: form.type ?? 'recurring',
                badge: form.badge ?? '',
                sortOrder: form.sortOrder != null ? String(form.sortOrder) : '',
                features: (form.features ?? []).join('\n'),
                isActive: form.isActive,
              }
            : { tier: 'PRO', currency: 'IQD', durationValue: '1', durationUnit: 'month', type: 'recurring', isActive: true }
        }
        submitLabel={form ? t('common.save') : t('common.create')}
        onSubmit={save}
        onClose={() => setForm(undefined)}
      />
    </ProjectScreen>
  );
}

function PlanCard({ plan, onMore }: { plan: DnanirPlan; onMore: () => void }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(String(plan.price));

  const update = useMutation({
    mutationFn: (body: Parameters<typeof dnanirApi.updatePlan>[1]) => dnanirApi.updatePlan(plan._id, body),
    // Optimistic: flip the switch / price immediately, roll back if the server refuses.
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: keys.dnanirPlans });
      const previous = queryClient.getQueryData<DnanirPlan[]>(keys.dnanirPlans);
      queryClient.setQueryData<DnanirPlan[]>(keys.dnanirPlans, (rows) => rows?.map((r) => (r._id === plan._id ? { ...r, ...body } : r)));
      return { previous };
    },
    onError: (e, _b, ctx) => {
      queryClient.setQueryData(keys.dnanirPlans, ctx?.previous);
      void notify(errorText(e));
    },
    onSuccess: () => setEditing(false),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.dnanirPlans }),
  });

  const length = plan.durationUnit === 'lifetime' ? t('plans.units.lifetime') : `${formatCount(plan.durationValue, lang)} ${t(`plans.units.${plan.durationUnit}`)}`;

  return (
    <Card className={plan.isActive ? '' : 'opacity-70'}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <AppText variant="headlineSm">{plan.name}</AppText>
          <AppText variant="bodySm" color="textSecondary">
            {[plan.tier, length, plan.type === 'one-time' ? t('plans.oneTime') : plan.type ? t('plans.recurring') : undefined].filter(Boolean).join(' · ')}
          </AppText>
        </div>
        <Switch label={plan.name} value={plan.isActive} onValueChange={(isActive) => update.mutate({ isActive })} />
      </div>
      <div className="flex items-center gap-2">
        <AppText variant="headlineMd" className="flex-1">
          {formatMoney(plan.price, plan.currency === 'IQD' ? t('common.iqd') : plan.currency, lang)}
        </AppText>
        {plan.badge ? <Badge label={plan.badge} tone="accent" /> : null}
        <Badge label={plan.isActive ? t('plans.active') : t('plans.hidden')} tone={plan.isActive ? 'success' : 'neutral'} />
      </div>
      {plan.description ? (
        <AppText variant="bodySm" color="textSecondary">
          {plan.description}
        </AppText>
      ) : null}
      <div className="mt-auto flex items-center gap-2 border-t border-line pt-3">
        {editing ? (
          <>
            <AppInput value={price} onChangeText={setPrice} keyboardType="number-pad" className="flex-1" autoFocus />
            <AppButton label={t('common.cancel')} variant="ghost" onPress={() => setEditing(false)} />
            <AppButton
              label={t('plans.saved')}
              icon="check"
              loading={update.isPending}
              disabled={!(Number(price) >= 0) || price === ''}
              onPress={() => update.mutate({ price: Number(price) })}
            />
          </>
        ) : (
          <>
            <AppButton label={t('plans.editPrice')} icon="edit" variant="secondary" size="sm" onPress={() => setEditing(true)} className="flex-1" />
            <AppButton label={t('plans.more')} icon="more" variant="secondary" size="sm" onPress={onMore} />
          </>
        )}
      </div>
    </Card>
  );
}
