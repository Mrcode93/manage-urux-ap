import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { AppButton, AppInput, AppText, Card, Chip, LoadingState, SectionTitle, Segmented } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { PAID_PLANS, PAYMENT_SOURCES, urfitApi, type PaidPlan, type PaymentSource } from '@/features/urfit/api';
import { useLanguage } from '@/hooks/useDirection';
import { router, useLocalSearchParams } from '@/navigation/router';
import { queryClient } from '@/services/queryClient';
import { formatDate, formatMoney } from '@/utils/format';

/**
 * "Record payment and activate": the server previews the price and the new end
 * date, the admin confirms the amount and source, and one call records it in
 * accounting and activates the plan.
 */
export default function UrfitPaymentScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [plan, setPlan] = useState<PaidPlan>('monthly');
  const [source, setSource] = useState<PaymentSource>('cash');
  // Typed amounts per plan; until the admin types one, the server's price for that plan is used.
  const [typed, setTyped] = useState<Partial<Record<PaidPlan, string>>>({});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const user = useQuery({ queryKey: keys.urfitUser(id), queryFn: () => urfitApi.user(id) });
  const preview = useQuery({ queryKey: ['urfit', 'preview', id, plan], queryFn: () => urfitApi.paymentPreview(id, plan) });

  const name = user.data?.user.name || user.data?.user.phone || '';
  const currency = preview.data?.currency ?? 'IQD';
  const amount = typed[plan] ?? (preview.data ? String(preview.data.amount) : '');
  const setAmount = (value: string) => setTyped((prev) => ({ ...prev, [plan]: value }));
  const parsed = Number(amount);
  const valid = Number.isFinite(parsed) && parsed > 0 && !!preview.data;

  const submit = async () => {
    const ok = await confirmAction({
      title: t('sub.recordPayment'),
      message: `${name} — ${t(`urfit.plan.${plan}`)} — ${formatMoney(parsed, currency, lang)}`,
      confirmLabel: t('sub.confirmActivate'),
    });
    if (!ok) return;
    setBusy(true);
    try {
      await urfitApi.recordPayment({ userId: id, plan, source, amount: parsed, currency, note: note.trim() });
      void queryClient.invalidateQueries({ queryKey: ['urfit'] });
      void notify(t('sub.paymentDone'));
      router.back();
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ProjectScreen project="urfit" title={t('sub.recordPayment')} subtitle={name} back>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-3">
          <SectionTitle>{t('sub.plan')}</SectionTitle>
          <Segmented<PaidPlan> value={plan} onChange={setPlan} options={PAID_PLANS.map((p) => ({ value: p, label: t(`urfit.plan.${p}`) }))} />
          <SectionTitle>{t('sub.source')}</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {PAYMENT_SOURCES.map((s) => (
              <Chip key={s} label={t(`sub.sources.${s}`)} selected={s === source} onPress={() => setSource(s)} />
            ))}
          </div>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <AppInput label={`${t('sub.amount')} (${currency})`} value={amount} onChangeText={setAmount} keyboardType="number-pad" />
            <AppInput label={t('sub.note')} value={note} onChangeText={setNote} />
          </div>
        </div>

        <Card className="min-h-36 justify-center xl:sticky xl:top-24">
          {preview.isLoading ? (
            <LoadingState variant="cards" rows={1} />
          ) : preview.error ? (
            <AppText color="danger">{errorText(preview.error)}</AppText>
          ) : preview.data ? (
            <>
              <AppText variant="headlineMd">{formatMoney(preview.data.amount, preview.data.currency, lang)}</AppText>
              <AppText color="textSecondary">{t('sub.newEnd', { date: formatDate(preview.data.endDate, lang) })}</AppText>
            </>
          ) : null}
          <AppButton label={t('sub.recordPayment')} icon="check" onPress={() => void submit()} loading={busy} disabled={!valid} />
        </Card>
      </div>
    </ProjectScreen>
  );
}
