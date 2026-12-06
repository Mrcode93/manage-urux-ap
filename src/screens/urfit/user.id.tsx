import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FormValues } from '@/components/shared/FormSheet';
import { AppButton, AppText, Badge, Card, Chip, ErrorState, ListRow, LoadingState, RowList, SectionTitle } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { Composer, EMPTY_DRAFT, isDraftReady, type Draft } from '@/features/overview/NotifyForm';
import { FITNESS_ACTIONS, urfitAdminApi, type FitnessAction } from '@/features/urfit/adminApi';
import { SUBSCRIPTION_ACTIONS, urfitApi, type SubscriptionAction } from '@/features/urfit/api';
import { STATUS_TONE } from '@/features/urfit/status';
import { isPaidActive } from '@/features/urfit/UserRow';
import { useLanguage } from '@/hooks/useDirection';
import { router, useLocalSearchParams } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { queryClient } from '@/services/queryClient';
import { formatDate, formatDateTime, formatMoney } from '@/utils/format';
import { Field } from '../dnanir/user.id';

const EXTEND_DAYS = [7, 30, 90] as const;

export default function UrfitUserScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [busy, setBusy] = useState<string>();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [sending, setSending] = useState(false);
  const detail = useQuery({ queryKey: keys.urfitUser(id), queryFn: () => urfitApi.user(id) });

  if (detail.isLoading) {
    return (
      <ProjectScreen project="urfit" title={t('user.details')} back>
        <LoadingState variant="detail" />
      </ProjectScreen>
    );
  }
  if (detail.error || !detail.data) {
    return (
      <ProjectScreen project="urfit" title={t('user.details')} back>
        <ErrorState message={errorText(detail.error)} onRetry={() => void detail.refetch()} />
      </ProjectScreen>
    );
  }

  const { user, orders } = detail.data;
  const plan = user.subscription?.plan ?? 'free';
  const active = isPaidActive(user);
  const name = user.name || user.phone;

  const run = async (action: SubscriptionAction, days?: number) => {
    const label = action === 'extend' ? t('sub.extendDays', { count: days }) : t(`sub.actions.${action}`);
    const ok = await confirmAction({
      title: t('sub.actionConfirm', { action: label, name }),
      confirmLabel: label,
      destructive: action === 'cancel' || action === 'make_free',
    });
    if (!ok) return;
    setBusy(action + (days ?? ''));
    try {
      await urfitApi.subscriptionAction(user._id, action, days);
      await detail.refetch();
      void queryClient.invalidateQueries({ queryKey: ['urfit'] });
      void notify(t('sub.actionDone', { action: label }));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(undefined);
    }
  };

  const refreshAll = async () => {
    await detail.refetch();
    void queryClient.invalidateQueries({ queryKey: ['urfit', 'users'] });
  };

  const saveFlags = async (v: FormValues) => {
    await urfitAdminApi.updateUser(user._id, { isAdmin: fv.bool(v.isAdmin), isBlocked: fv.bool(v.isBlocked), unlimitedAI: fv.bool(v.unlimitedAI) });
    await refreshAll();
    void notify(t('common.saved'));
  };

  const fitness = async (action: FitnessAction) => {
    const ok = await confirmAction({
      title: t(`uUsers.fitness.${action}`),
      message: t(`uUsers.fitnessConfirm.${action}`, { name }),
      confirmLabel: t(`uUsers.fitness.${action}`),
      destructive: action === 'reset_plans',
    });
    if (!ok) return;
    setBusy(action);
    try {
      await urfitAdminApi.fitnessAction(user._id, action);
      await refreshAll();
      void notify(t('sub.actionDone', { action: t(`uUsers.fitness.${action}`) }));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(undefined);
    }
  };

  const more = async () => {
    const action = await chooseAction(name, [
      { key: 'reset', label: t('uUsers.resetLimit') },
      { key: 'delete', label: t('dUsers.delete'), destructive: true },
    ]);
    try {
      if (action === 'reset' && (await confirmAction({ title: t('uUsers.resetLimit'), message: t('uUsers.resetLimitConfirm', { name }), confirmLabel: t('uUsers.resetLimit') }))) {
        await urfitAdminApi.resetExerciseLimit(user._id);
        await refreshAll();
        void notify(t('uUsers.resetDone'));
      }
      if (action === 'delete' && (await confirmAction({ title: t('dUsers.delete'), message: t('common.deleteConfirm', { name }), confirmLabel: t('common.delete'), destructive: true }))) {
        await urfitAdminApi.deleteUser(user._id);
        void queryClient.invalidateQueries({ queryKey: ['urfit', 'users'] });
        void notify(t('common.deleted'));
        router.back();
      }
    } catch (e) {
      void notify(errorText(e));
    }
  };

  const sendToUser = async () => {
    setSending(true);
    try {
      const res = await urfitAdminApi.notifyUser(user._id, draft.title.trim(), draft.body.trim());
      setDraft(EMPTY_DRAFT);
      void notify(res.hasPushToken === false ? t('uUsers.noToken') : t('user.notifySent'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <ProjectScreen
      project="urfit"
      title={name}
      subtitle={t('user.details')}
      back
      trailing={
        <div className="flex gap-2">
          <HeaderButton icon="tune" label={t('uUsers.flags')} onPress={() => setEditing(true)} />
          <HeaderButton icon="more" label={t('plans.more')} onPress={() => void more()} />
        </div>
      }
    >
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <AppText variant="labelMd" color="textSecondary">
                {t('sub.current')}
              </AppText>
              <Badge label={t(`urfit.plan.${plan}`)} tone={active ? 'accent' : plan === 'free' ? 'neutral' : 'warning'} />
            </div>
            {plan !== 'free' && user.subscription?.endDate ? <AppText variant="headlineSm">{t('sub.expires', { date: formatDate(user.subscription.endDate, lang) })}</AppText> : null}
            <div className="flex flex-wrap items-center gap-3">
              <AppButton label={t('sub.recordPayment')} icon="money" onPress={() => router.push(routes.urfitPayment(user._id))} />
              <AppText variant="bodySm" color="textTertiary" className="flex-1">
                {t('sub.recordPaymentDesc')}
              </AppText>
            </div>
          </Card>

          <SectionTitle>{t('sub.quickActions')}</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {SUBSCRIPTION_ACTIONS.map((action) => (
              <Chip key={action} label={busy === action ? '…' : t(`sub.actions.${action}`)} onPress={() => void run(action)} />
            ))}
            {EXTEND_DAYS.map((days) => (
              <Chip key={days} label={busy === `extend${days}` ? '…' : t('sub.extendDays', { count: days })} onPress={() => void run('extend', days)} />
            ))}
          </div>

          <SectionTitle>{t('uUsers.plans')}</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {FITNESS_ACTIONS.map((action) => (
              <Chip key={action} label={busy === action ? '…' : t(`uUsers.fitness.${action}`)} onPress={() => void fitness(action)} />
            ))}
          </div>

          <Card className="gap-1">
            {user.isBlocked || user.isAdmin || user.unlimitedAI ? (
              <div className="mb-1 flex flex-wrap gap-2">
                {user.isBlocked ? <Badge label={t('uUsers.blocked')} tone="danger" /> : null}
                {user.isAdmin ? <Badge label={t('uUsers.admin')} tone="accent" /> : null}
                {user.unlimitedAI ? <Badge label={t('uUsers.unlimitedAI')} tone="success" /> : null}
              </div>
            ) : null}
            <Field label={t('user.phone')} value={user.phone} href={`tel:${user.phone}`} />
            {user.email ? <Field label={t('user.email')} value={user.email} href={`mailto:${user.email}`} /> : null}
            <Field label={t('user.joined')} value={formatDate(user.createdAt, lang)} />
          </Card>
        </div>

        <div className="flex flex-col gap-3">
          <SectionTitle>{t('user.orders')}</SectionTitle>
          {orders.length === 0 ? (
            <AppText color="textSecondary">{t('user.noOrders')}</AppText>
          ) : (
            <RowList>
              {orders.map((o) => (
                <ListRow
                  key={o._id}
                  icon="cart"
                  title={formatMoney(o.totalPrice, t('common.iqd'), lang)}
                  subtitle={formatDateTime(o.createdAt, lang)}
                  trailing={<Badge label={t(`urfit.status.${o.status}`)} tone={STATUS_TONE[o.status]} />}
                  onPress={() => router.push(routes.urfitOrder(o._id))}
                />
              ))}
            </RowList>
          )}

          <SectionTitle>{t('user.notify')}</SectionTitle>
          <Composer
            draft={draft}
            onChange={setDraft}
            actions={<AppButton label={t('common.send')} icon="send" onPress={() => void sendToUser()} disabled={!isDraftReady(draft)} loading={sending} />}
          />
        </div>
      </div>
      <FormSheet
        visible={editing}
        title={t('uUsers.flags')}
        fields={[
          { key: 'isBlocked', label: t('uUsers.blocked'), kind: 'switch', hint: t('uUsers.blockedHint') },
          { key: 'unlimitedAI', label: t('uUsers.unlimitedAI'), kind: 'switch', hint: t('uUsers.unlimitedHint') },
          { key: 'isAdmin', label: t('uUsers.isAdmin'), kind: 'switch', hint: t('uUsers.adminHint') },
        ]}
        initial={{ isBlocked: !!user.isBlocked, unlimitedAI: !!user.unlimitedAI, isAdmin: !!user.isAdmin }}
        submitLabel={t('common.save')}
        onSubmit={saveFlags}
        onClose={() => setEditing(false)}
      />
    </ProjectScreen>
  );
}
