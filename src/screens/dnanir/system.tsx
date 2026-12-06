import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { AppButton, AppInput, AppText, Badge, Card, ErrorState, LoadingState, SectionTitle, Switch } from '@/components/ui';
import { dnanirAdminApi, type SystemSettings } from '@/features/dnanir/adminApi';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDateTime } from '@/utils/format';

const KEY = ['dnanir', 'systemSettings'] as const;

/** "2026-12-01 18:00" ↔ ISO. Local time, like the old web panel's datetime input. */
const toLocalInput = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocalInput = (s: string): string | undefined => {
  const m = s.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?$/);
  if (!m) return undefined;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0));
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
};

export default function DnanirSystemScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const settings = useQuery({ queryKey: KEY, queryFn: dnanirAdminApi.settings });

  return (
    <ProjectScreen project="dnanir" title={t('dSystem.title')} subtitle={t('dSystem.desc')}>
      {settings.isLoading ? (
        <LoadingState variant="cards" rows={2} />
      ) : settings.error || !settings.data ? (
        <ErrorState message={errorText(settings.error)} onRetry={() => void settings.refetch()} />
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          {/* Keyed on the server copy so a refresh resets the forms. */}
          <Maintenance key={`m-${settings.dataUpdatedAt}`} settings={settings.data} />
          <Subscriptions key={`s-${settings.dataUpdatedAt}`} settings={settings.data} />
        </div>
      )}
    </ProjectScreen>
  );
}

function Maintenance({ settings }: { settings: SystemSettings }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const m = settings.maintenanceMode;
  const [enabled, setEnabled] = useState(m?.enabled ?? false);
  const [message, setMessage] = useState(m?.message ?? '');
  const [endsAt, setEndsAt] = useState(toLocalInput(m?.estimatedEndTime));
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (endsAt.trim() && !fromLocalInput(endsAt)) {
      void notify(t('dSystem.badDate'));
      return;
    }
    if (enabled && !m?.enabled && !(await confirmAction({ title: t('dSystem.maintenance'), message: t('dSystem.maintenanceConfirm'), confirmLabel: t('common.save'), destructive: true }))) return;
    setBusy(true);
    try {
      await dnanirAdminApi.saveSettings({ maintenanceMode: { enabled, message: message.trim(), estimatedEndTime: fromLocalInput(endsAt) } });
      await queryClient.invalidateQueries({ queryKey: KEY });
      void notify(t('common.saved'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{t('dSystem.maintenance')}</SectionTitle>
      <Card className="gap-4">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <AppText variant="labelLg">{t('dSystem.maintenanceOn')}</AppText>
            <AppText variant="bodySm" color="textSecondary">
              {t('dSystem.maintenanceHint')}
            </AppText>
          </div>
          <Switch value={enabled} onValueChange={setEnabled} label={t('dSystem.maintenanceOn')} />
        </div>
        <AppInput label={t('dSystem.message')} value={message} onChangeText={setMessage} multiline />
        <AppInput label={t('dSystem.endsAt')} value={endsAt} onChangeText={setEndsAt} placeholder="2026-12-01 18:00" dir="ltr" />
        <AppButton label={t('common.save')} icon="check" onPress={() => void save()} loading={busy} />
      </Card>
    </section>
  );
}

function Subscriptions({ settings }: { settings: SystemSettings }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const s = settings.subscriptions;
  const [launchAt, setLaunchAt] = useState(toLocalInput(s?.launchAt));
  const [limit, setLimit] = useState(String(s?.freeTransactionLimit ?? ''));
  // Defaults match the server's, so a server that has never saved them still shows the values in effect.
  const [trialDays, setTrialDays] = useState(String(s?.trialDays ?? 7));
  const [monthly, setMonthly] = useState(String(s?.monthlyFreeTransactions ?? 30));
  const [earlyDays, setEarlyDays] = useState(String(s?.earlyUserAccessDays ?? ''));
  const [busy, setBusy] = useState(false);
  const [launching, setLaunching] = useState(false);
  const launched = !!s?.enabled;

  const save = async () => {
    const at = fromLocalInput(launchAt);
    const counts = [limit, earlyDays, trialDays];
    if (!at || counts.some((v) => v.trim() === '' || !(Number(v) >= 0)) || !(Number(monthly) >= 1)) {
      void notify(t('dSystem.badSubs'));
      return;
    }
    setBusy(true);
    try {
      await dnanirAdminApi.saveSettings({
        subscriptions: {
          enabled: launched,
          launchAt: at,
          freeTransactionLimit: Number(limit),
          trialDays: Number(trialDays),
          monthlyFreeTransactions: Number(monthly),
          earlyUserAccessDays: Number(earlyDays),
        },
      });
      await queryClient.invalidateQueries({ queryKey: KEY });
      void notify(t('common.saved'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const launch = async () => {
    setLaunching(true);
    try {
      const p = await dnanirAdminApi.launchPreview();
      const ok = await confirmAction({
        title: t('dSystem.launch'),
        message: t('dSystem.launchConfirm', { users: formatCount(p.eligibleUsers, lang), days: p.accessDays, until: formatDateTime(p.expiresAt, lang) }),
        confirmLabel: t('dSystem.launch'),
        destructive: true,
      });
      if (!ok) return;
      const res = await dnanirAdminApi.launch();
      await queryClient.invalidateQueries({ queryKey: KEY });
      void notify(t('dSystem.launched', { users: formatCount(res.grantedUsers, lang) }));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setLaunching(false);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle action={<Badge label={launched ? t('dSystem.live') : t('dSystem.notLive')} tone={launched ? 'success' : 'warning'} />}>{t('dSystem.subscriptions')}</SectionTitle>
      <Card className="gap-4">
        <AppInput label={t('dSystem.launchAt')} value={launchAt} onChangeText={setLaunchAt} placeholder="2026-12-01 18:00" dir="ltr" />
        <div className="grid gap-4 sm:grid-cols-2">
          <AppInput label={t('dSystem.trialDays')} value={trialDays} onChangeText={setTrialDays} keyboardType="number-pad" />
          <AppInput label={t('dSystem.monthlyFree')} value={monthly} onChangeText={setMonthly} keyboardType="number-pad" />
          <AppInput label={t('dSystem.freeLimit')} value={limit} onChangeText={setLimit} keyboardType="number-pad" />
          <AppInput label={t('dSystem.earlyDays')} value={earlyDays} onChangeText={setEarlyDays} keyboardType="number-pad" />
        </div>
        {s?.earlyUsersGrantedAt ? (
          <AppText variant="bodySm" color="textSecondary">
            {t('dSystem.grantedAt', { date: formatDateTime(s.earlyUsersGrantedAt, lang) })}
          </AppText>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          {!launched ? <AppButton label={t('dSystem.launch')} icon="send" variant="secondary" onPress={() => void launch()} loading={launching} /> : null}
          <AppButton label={t('common.save')} icon="check" onPress={() => void save()} loading={busy} />
        </div>
      </Card>
    </section>
  );
}
