import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { AppButton, AppInput, AppText, Card, ErrorState, LoadingState, Segmented, Switch } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { urfitApi, type StoreSettings } from '@/features/urfit/api';
import { queryClient } from '@/services/queryClient';

export default function UrfitStoreScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const settings = useQuery({ queryKey: keys.urfitStore, queryFn: urfitApi.storeSettings });
  return (
    <ProjectScreen project="urfit" title={t('store.title')} subtitle={t('store.desc')}>
      {settings.isLoading ? (
        <LoadingState variant="cards" />
      ) : settings.error || !settings.data ? (
        <ErrorState message={errorText(settings.error)} onRetry={() => void settings.refetch()} />
      ) : (
        // Keyed on the loaded data so the form starts from the server's values.
        <Form key={JSON.stringify(settings.data)} initial={settings.data} />
      )}
    </ProjectScreen>
  );
}

function Form({ initial }: { initial: StoreSettings }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [status, setStatus] = useState(initial.status);
  const [fee, setFee] = useState(String(initial.deliveryFee ?? 0));
  const [freeAll, setFreeAll] = useState(initial.freeDeliveryEnabled);
  const [thresholdOn, setThresholdOn] = useState(initial.freeDeliveryThreshold != null);
  const [threshold, setThreshold] = useState(initial.freeDeliveryThreshold != null ? String(initial.freeDeliveryThreshold) : '');
  const [busy, setBusy] = useState(false);
  const iqd = t('common.iqd');

  const save = async () => {
    // Closing the store stops all orders: confirm only that direction.
    if (status === 'coming_soon' && initial.status === 'open') {
      const ok = await confirmAction({ title: t('store.comingSoon'), message: t('store.confirmClose'), confirmLabel: t('store.save'), destructive: true });
      if (!ok) return;
    }
    setBusy(true);
    try {
      await urfitApi.saveStoreSettings({
        ...initial,
        status,
        deliveryFee: Math.max(0, Math.round(Number(fee) || 0)),
        freeDeliveryEnabled: freeAll,
        freeDeliveryThreshold: thresholdOn ? Math.max(0, Math.round(Number(threshold) || 0)) : null,
      });
      void queryClient.invalidateQueries({ queryKey: keys.urfitStore });
      void notify(t('store.saved'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (label: string, value: boolean, onChange: (v: boolean) => void) => (
    <div className="flex min-h-10 items-center gap-2">
      <AppText variant="labelLg" className="flex-1">
        {label}
      </AppText>
      <Switch value={value} onValueChange={onChange} label={label} />
    </div>
  );

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Card>
        <AppText variant="labelMd" color="textSecondary">
          {t('store.status')}
        </AppText>
        <Segmented<StoreSettings['status']>
          value={status}
          onChange={setStatus}
          options={[
            { value: 'open', label: t('store.open') },
            { value: 'coming_soon', label: t('store.comingSoon') },
          ]}
        />
      </Card>
      <Card>
        <AppInput label={`${t('store.deliveryFee')} (${iqd})`} value={fee} onChangeText={setFee} keyboardType="number-pad" />
        {toggle(t('store.freeDelivery'), freeAll, setFreeAll)}
        {toggle(t('store.threshold'), thresholdOn, setThresholdOn)}
        {thresholdOn ? <AppInput label={`${t('store.thresholdAmount')} (${iqd})`} value={threshold} onChangeText={setThreshold} keyboardType="number-pad" /> : null}
      </Card>
      <div className="flex justify-end">
        <AppButton label={t('store.save')} icon="check" onPress={() => void save()} loading={busy} />
      </div>
    </div>
  );
}
