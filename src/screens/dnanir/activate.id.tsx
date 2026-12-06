import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { notify, useErrorText } from '@/components/shared/feedback';
import { AppButton, AppInput, AppText, Card, EmptyState, OptionRow, SectionTitle, Segmented, Switch } from '@/components/ui';
import { dnanirApi, type DnanirUser } from '@/features/dnanir/api';
import { ACTIVATION_DURATIONS, activationRequest, suggestPrice, type ActivationDuration, type PaymentMethod, type Tier } from '@/features/dnanir/domain/activation';
import { findInPaged } from '@/features/overview/cache';
import { keys } from '@/features/overview/hooks';
import { useLanguage } from '@/hooks/useDirection';
import { router, useLocalSearchParams } from '@/navigation/router';
import { queryClient } from '@/services/queryClient';
import { formatMoney } from '@/utils/format';

const METHODS: PaymentMethod[] = ['cash', 'transfer', 'other'];

/**
 * Pick tier + duration (with the price taken from the configured plans), then
 * review and optionally record the payment. The sale is written only after
 * activation succeeds, so a failed activation never leaves a charge behind.
 */
export default function DnanirActivateScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [user] = useState(() => findInPaged<DnanirUser>(queryClient, ['dnanir', 'users'], id));
  const [tier, setTier] = useState<Tier>('PRO');
  const [duration, setDuration] = useState<ActivationDuration>();
  const [record, setRecord] = useState(true);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [busy, setBusy] = useState(false);
  const plans = useQuery({ queryKey: keys.dnanirPlans, queryFn: dnanirApi.plans });

  if (!user) {
    return (
      <ProjectScreen project="dnanir" title={t('sub.activateTitle')} back>
        <EmptyState message={t('common.empty')} icon="person" />
      </ProjectScreen>
    );
  }
  const name = user.name || user.phone || user.email || user._id;

  const pick = (d: ActivationDuration) => {
    setDuration(d);
    const price = suggestPrice(plans.data ?? [], tier, d);
    setAmount(price.source === 'none' ? '' : String(price.amount));
  };

  const parsed = Number(amount);
  const amountValid = Number.isFinite(parsed) && parsed > 0;

  const activate = async () => {
    if (!duration) return;
    setBusy(true);
    try {
      await dnanirApi.updateUser(user._id, activationRequest(tier, duration));
    } catch (e) {
      void notify(errorText(e));
      setBusy(false);
      return;
    }
    let message = t('sub.activated', { tier });
    if (record && amountValid) {
      try {
        await dnanirApi.recordSale({
          user,
          saleType: duration.saleType,
          amount: parsed,
          paymentMethod: method,
          itemName: `${tier} — ${t(`sub.durations.${duration.key}`)}`,
          notes: `تفعيل يدوي من لوحة الإدارة (${tier})`,
        });
        message = t('sub.activatedWithSale', { amount: formatMoney(parsed, t('common.iqd'), lang) });
      } catch (e) {
        message = t('sub.saleFailed', { message: errorText(e) });
      }
    }
    // Tell the user on their phone; best-effort, never blocks the admin.
    void dnanirApi
      .notifyUser(user._id, t('sub.notifyUserTitle', { tier, lng: 'ar' }), t('sub.notifyUserBody', { tier, lng: 'ar' }))
      .catch(() => undefined);
    void queryClient.invalidateQueries({ queryKey: ['dnanir'] });
    setBusy(false);
    void notify(message);
    router.back();
  };

  return (
    <ProjectScreen project="dnanir" title={duration ? t('sub.review') : t('sub.activateTitle')} subtitle={name} back>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-3">
          <SectionTitle>{t('sub.tier')}</SectionTitle>
          <div className="max-w-sm">
            <Segmented<Tier>
              value={tier}
              onChange={(next) => {
                setTier(next);
                setDuration(undefined);
              }}
              options={[
                { value: 'PRO', label: 'Pro' },
                { value: 'BASIC', label: 'Basic' },
              ]}
            />
          </div>
          <SectionTitle>{t('sub.duration')}</SectionTitle>
          <div className="grid gap-2 md:grid-cols-2">
            {ACTIVATION_DURATIONS.map((d) => {
              const price = suggestPrice(plans.data ?? [], tier, d);
              return (
                <OptionRow
                  key={d.key}
                  label={t(`sub.durations.${d.key}`)}
                  detail={plans.isLoading ? '…' : price.source === 'none' ? t('sub.noPrice') : formatMoney(price.amount, t('common.iqd'), lang)}
                  selected={duration?.key === d.key}
                  onPress={() => pick(d)}
                />
              );
            })}
          </div>
        </div>

        {duration ? (
          <Card className="gap-4 xl:sticky xl:top-24">
            <div className="flex items-center gap-2">
              <AppText variant="labelLg" className="flex-1">
                {t('sub.recordSale')}
              </AppText>
              <Switch value={record} onValueChange={setRecord} label={t('sub.recordSale')} />
            </div>
            {record ? (
              <>
                <AppInput label={t('sub.amount')} value={amount} onChangeText={setAmount} keyboardType="number-pad" />
                <AppText variant="labelMd" color="textSecondary">
                  {t('sub.paymentMethod')}
                </AppText>
                <Segmented<PaymentMethod> value={method} onChange={setMethod} options={METHODS.map((m) => ({ value: m, label: t(`sub.methods.${m}`) }))} />
              </>
            ) : null}
            <AppButton
              label={`${t('sub.confirmActivate')} ${tier} — ${t(`sub.durations.${duration.key}`)}`}
              icon="check"
              onPress={() => void activate()}
              loading={busy}
              disabled={record && !amountValid}
            />
          </Card>
        ) : null}
      </div>
    </ProjectScreen>
  );
}
