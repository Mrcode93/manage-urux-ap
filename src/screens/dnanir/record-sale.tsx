import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { notify, useErrorText } from '@/components/shared/feedback';
import { AppButton, AppInput, Card, Chip, Segmented } from '@/components/ui';
import { dnanirApi } from '@/features/dnanir/api';
import { ACTIVATION_DURATIONS, suggestPrice, type ActivationDuration, type PaymentMethod, type Tier } from '@/features/dnanir/domain/activation';
import { keys } from '@/features/overview/hooks';
import { router } from '@/navigation/router';
import { queryClient } from '@/services/queryClient';

const METHODS: PaymentMethod[] = ['cash', 'transfer', 'other'];

function Field({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] font-medium text-ink-2">{title}</p>
      {children}
    </div>
  );
}

/**
 * A sale that didn't come through the app (cash, transfer…): plan and length,
 * amount (suggested from the configured plans), payment method and a note.
 * It does not activate anything; activation lives on the user's page.
 */
export default function DnanirRecordSaleScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [customer, setCustomer] = useState('');
  const [tier, setTier] = useState<Tier>('PRO');
  const [duration, setDuration] = useState<ActivationDuration>(ACTIVATION_DURATIONS[0]!);
  const [typed, setTyped] = useState<string>();
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const plans = useQuery({ queryKey: keys.dnanirPlans, queryFn: dnanirApi.plans });

  // The plan price fills the amount until the admin types their own.
  const suggestion = suggestPrice(plans.data ?? [], tier, duration);
  const amount = typed ?? (suggestion.source === 'none' ? '' : String(suggestion.amount));
  const parsed = Number(amount);
  const valid = customer.trim().length > 0 && Number.isFinite(parsed) && parsed > 0;

  const save = async () => {
    setBusy(true);
    try {
      await dnanirApi.createSale({
        customerName: customer.trim(),
        subscriptionType: duration.saleType,
        totalAmount: parsed,
        paymentMethod: method,
        itemName: `${tier} — ${t(`sub.durations.${duration.key}`)}`,
        notes: notes.trim(),
      });
      void queryClient.invalidateQueries({ queryKey: ['dnanir', 'sales'] });
      void notify(t('acc.saved'));
      router.back();
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ProjectScreen project="dnanir" title={t('acc.recordSale')} subtitle={t('acc.recordSaleDesc')} back>
      <Card className="max-w-2xl gap-5 p-6">
        <AppInput label={t('acc.customer')} icon="person" value={customer} onChangeText={setCustomer} autoFocus />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field title={t('sub.tier')}>
            <Segmented<Tier>
              value={tier}
              onChange={(v) => {
                setTier(v);
                setTyped(undefined);
              }}
              options={[
                { value: 'PRO', label: 'Pro' },
                { value: 'BASIC', label: 'Basic' },
              ]}
            />
          </Field>
          <Field title={t('sub.paymentMethod')}>
            <Segmented<PaymentMethod> value={method} onChange={setMethod} options={METHODS.map((m) => ({ value: m, label: t(`sub.methods.${m}`) }))} />
          </Field>
        </div>
        <Field title={t('sub.duration')}>
          <div className="flex flex-wrap gap-2">
            {ACTIVATION_DURATIONS.map((d) => (
              <Chip
                key={d.key}
                label={t(`sub.durations.${d.key}`)}
                selected={d.key === duration.key}
                onPress={() => {
                  setDuration(d);
                  setTyped(undefined);
                }}
              />
            ))}
          </div>
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <AppInput label={`${t('sub.amount')} (${t('common.iqd')})`} value={amount} onChangeText={setTyped} keyboardType="number-pad" />
          <AppInput label={t('sub.note')} value={notes} onChangeText={setNotes} />
        </div>
        <div className="flex justify-end gap-2 border-t border-line pt-5">
          <AppButton label={t('common.cancel')} variant="secondary" onPress={() => router.back()} />
          <AppButton label={t('acc.recordSale')} icon="check" onPress={() => void save()} loading={busy} disabled={!valid} />
        </div>
      </Card>
    </ProjectScreen>
  );
}
