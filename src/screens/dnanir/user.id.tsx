import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FormValues } from '@/components/shared/FormSheet';
import { AppButton, AppText, Badge, Card, EmptyState, SectionTitle } from '@/components/ui';
import { dnanirAdminApi } from '@/features/dnanir/adminApi';
import { dnanirApi, type DnanirUser } from '@/features/dnanir/api';
import { expiryOf, tierOf } from '@/features/dnanir/UserRow';
import { findInPaged } from '@/features/overview/cache';
import { Composer, EMPTY_DRAFT, isDraftReady, type Draft } from '@/features/overview/NotifyForm';
import { useLanguage } from '@/hooks/useDirection';
import { router, useLocalSearchParams } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDate } from '@/utils/format';

const USERS_PREFIX = ['dnanir', 'users'];

export default function DnanirUserScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [user, setUser] = useState(() => findInPaged<DnanirUser>(queryClient, USERS_PREFIX, id));
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState(false);
  const cloud = useQuery({ queryKey: ['dnanir', 'cloudSummary', id], queryFn: () => dnanirAdminApi.cloudSummary(id) });

  // Coming back from activation: refetch the lists and re-read this user from them.
  useEffect(() => {
    void queryClient
      .refetchQueries({ queryKey: USERS_PREFIX, type: 'all' })
      .then(() => setUser((prev) => findInPaged<DnanirUser>(queryClient, USERS_PREFIX, id) ?? prev));
  }, [id]);

  if (!user) {
    return (
      <ProjectScreen project="dnanir" title={t('user.details')} back>
        <EmptyState message={t('common.empty')} icon="person" />
      </ProjectScreen>
    );
  }

  const name = user.name || user.phone || user.email || user._id;
  const tier = tierOf(user);
  const expiry = expiryOf(user);

  const cancel = async () => {
    const ok = await confirmAction({ title: t('sub.cancel'), message: t('sub.cancelConfirm', { name }), confirmLabel: t('sub.cancel'), destructive: true });
    if (!ok) return;
    setBusy(true);
    try {
      await dnanirApi.updateUser(user._id, { subscriptionTier: 'FREE' });
      setUser({ ...user, subscriptionTier: 'FREE', isPro: false });
      void queryClient.invalidateQueries({ queryKey: ['dnanir'] });
      void notify(t('sub.cancelled'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const sendToUser = async () => {
    setSending(true);
    try {
      await dnanirApi.notifyUser(user._id, draft.title.trim(), draft.body.trim());
      setDraft(EMPTY_DRAFT);
      void notify(t('user.notifySent'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setSending(false);
    }
  };

  const saveEdit = async (v: FormValues) => {
    const body = { name: fv.str(v.name), email: fv.optStr(v.email), phone: fv.optStr(v.phone), isActive: fv.bool(v.isActive) };
    await dnanirApi.updateUser(user._id, body);
    setUser({ ...user, ...body });
    void queryClient.invalidateQueries({ queryKey: USERS_PREFIX });
    void notify(t('common.saved'));
  };

  const remove = async () => {
    if (!(await confirmAction({ title: t('dUsers.delete'), message: t('common.deleteConfirm', { name }), confirmLabel: t('common.delete'), destructive: true }))) return;
    try {
      await dnanirAdminApi.deleteUser(user._id);
      void queryClient.invalidateQueries({ queryKey: USERS_PREFIX });
      void notify(t('common.deleted'));
      router.back();
    } catch (e) {
      void notify(errorText(e));
    }
  };

  const more = async () => {
    const action = await chooseAction(name, [
      { key: 'sync', label: t('dUsers.syncData') },
      { key: 'delete', label: t('dUsers.delete'), destructive: true },
    ]);
    if (action === 'sync') router.push(routes.dnanirSyncData(user._id));
    if (action === 'delete') void remove();
  };

  const loginMethod = [user.phone ? t('user.phone') : null, user.googleId ? 'Google' : null, user.appleId ? 'Apple' : null].filter(Boolean).join(' · ');

  return (
    <ProjectScreen
      project="dnanir"
      title={name}
      subtitle={t('user.details')}
      back
      trailing={
        <div className="flex gap-2">
          <HeaderButton icon="edit" label={t('common.edit')} onPress={() => setEditing(true)} />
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
              <Badge label={tier === 'FREE' ? t('sub.free') : tier} tone={tier === 'FREE' ? 'neutral' : 'accent'} />
            </div>
            {tier !== 'FREE' ? <AppText variant="headlineSm">{expiry ? t('sub.expires', { date: formatDate(expiry, lang) }) : t('sub.lifetime')}</AppText> : null}
            <div className="flex flex-wrap gap-2">
              <AppButton label={t('sub.activate')} icon="shield" onPress={() => router.push(routes.dnanirActivate(user._id))} />
              {tier !== 'FREE' ? <AppButton label={t('sub.cancel')} variant="danger" onPress={() => void cancel()} loading={busy} /> : null}
            </div>
          </Card>

          <Card className="gap-1">
            {user.phone ? <Field label={t('user.phone')} value={user.phone} href={`tel:${user.phone}`} /> : null}
            {user.email ? <Field label={t('user.email')} value={user.email} href={`mailto:${user.email}`} /> : null}
            {loginMethod ? <Field label={t('user.login')} value={loginMethod} /> : null}
            <Field label={t('user.joined')} value={formatDate(user.createdAt, lang)} />
            {user.referralCount ? <Field label={t('user.referrals')} value={formatCount(user.referralCount, lang)} /> : null}
            {user.isActive === false ? <Field label={t('common.status')} value={t('common.inactive')} /> : null}
          </Card>

          {cloud.data ? (
            <Card className="gap-1">
              <AppText variant="titleMd" className="mb-1">
                {t('dUsers.cloud')}
              </AppText>
              <Field label={t('dUsers.records')} value={formatCount(cloud.data.v2.count, lang)} onPress={() => router.push(routes.dnanirSyncData(user._id))} />
              <Field label={t('dUsers.legacy')} value={t('dUsers.legacyLine', { expenses: cloud.data.v1.expenses, incomes: cloud.data.v1.incomes, items: cloud.data.v1.items })} />
              <Field label={t('dUsers.snapshot')} value={cloud.data.snapshot ? formatDate(cloud.data.snapshot.exportedAt, lang) : '—'} />
            </Card>
          ) : null}
        </div>

        <section className="flex flex-col gap-3">
          <SectionTitle>{t('user.notify')}</SectionTitle>
          <Composer
            draft={draft}
            onChange={setDraft}
            actions={<AppButton label={t('common.send')} icon="send" onPress={() => void sendToUser()} disabled={!isDraftReady(draft)} loading={sending} />}
          />
        </section>
      </div>
      <FormSheet
        visible={editing}
        title={t('dUsers.edit')}
        fields={[
          { key: 'name', label: t('common.name'), kind: 'text', required: true },
          { key: 'phone', label: t('common.phone'), kind: 'phone' },
          { key: 'email', label: t('common.email'), kind: 'email' },
          { key: 'isActive', label: t('dUsers.accountActive'), kind: 'switch', hint: t('dUsers.accountActiveHint') },
        ]}
        initial={{ name: user.name ?? '', phone: user.phone ?? '', email: user.email ?? '', isActive: user.isActive !== false }}
        submitLabel={t('common.save')}
        onSubmit={saveEdit}
        onClose={() => setEditing(false)}
      />
    </ProjectScreen>
  );
}

export function Field({ label, value, onPress, href }: { label: string; value: string; onPress?: () => void; href?: string }) {
  const valueClass = 'min-w-0 truncate text-sm font-medium [unicode-bidi:plaintext]';
  return (
    <div className="flex min-h-9 items-center justify-between gap-3">
      <span className="text-[13px] font-medium text-ink-2">{label}</span>
      {href ? (
        <a href={href} className={`${valueClass} text-accent hover:underline`}>
          {value}
        </a>
      ) : onPress ? (
        <button type="button" onClick={onPress} className={`${valueClass} text-accent hover:underline`}>
          {value}
        </button>
      ) : (
        <span className={`${valueClass} text-ink`}>{value}</span>
      )}
    </div>
  );
}
