import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { AppButton, AppText, Badge, EmptyState, ErrorState, ListRow, LoadingState, RowList, Segmented } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { AiDraftsPanel, DraftCard, TabStrip } from '@/features/overview/notifyParts';
import { Composer, EMPTY_DRAFT, isDraftReady, type Draft } from '@/features/overview/NotifyForm';
import { urfitApi, type NotifyTarget } from '@/features/urfit/api';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatDateTime } from '@/utils/format';

type Tab = 'send' | 'ai' | 'mine' | 'history';
const TARGETS: NotifyTarget[] = ['all', 'premium', 'free'];

export default function UrfitNotificationsScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('send');
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);

  const use = (next: Draft) => {
    setDraft({ title: next.title, body: next.body });
    setTab('send');
  };

  return (
    <ProjectScreen project="urfit" title={t('nc.title')} subtitle={t('nc.desc')}>
      <div className="max-w-2xl">
        <TabStrip<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'send', label: t('nc.compose') },
            { value: 'ai', label: t('nc.ai') },
            { value: 'mine', label: t('nc.mine') },
            { value: 'history', label: t('nc.history') },
          ]}
        />
      </div>
      {tab === 'send' ? <SendTab draft={draft} setDraft={setDraft} /> : null}
      {tab === 'ai' ? <AiDraftsPanel onUse={use} generate={urfitApi.aiDrafts} /> : null}
      {tab === 'mine' ? <TemplatesTab onUse={use} /> : null}
      {tab === 'history' ? <HistoryTab /> : null}
    </ProjectScreen>
  );
}

function SendTab({ draft, setDraft }: { draft: Draft; setDraft: (d: Draft) => void }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [target, setTarget] = useState<NotifyTarget>('all');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const audience = t(`urfit.target.${target}`);
    const ok = await confirmAction({ title: t('notify.confirm', { audience }), message: draft.title.trim(), confirmLabel: t('nc.sendNow') });
    if (!ok) return;
    setBusy(true);
    try {
      const count = await urfitApi.notify(draft.title.trim(), draft.body.trim(), target);
      void notify(count === undefined ? t('notify.sent') : t('notify.sentTo', { count }));
      setDraft(EMPTY_DRAFT);
      void queryClient.invalidateQueries({ queryKey: keys.urfitHistory });
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex max-w-3xl flex-col gap-3">
      <AppText variant="labelMd" color="textSecondary">
        {t('notify.audience')}
      </AppText>
      <div className="max-w-md">
        <Segmented<NotifyTarget> value={target} onChange={setTarget} options={TARGETS.map((v) => ({ value: v, label: t(`urfit.target.${v}`) }))} />
      </div>
      <Composer draft={draft} onChange={setDraft} actions={<AppButton label={t('nc.sendNow')} icon="send" onPress={() => void send()} disabled={!isDraftReady(draft)} loading={busy} />} />
    </div>
  );
}

function TemplatesTab({ onUse }: { onUse: (d: Draft) => void }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const templates = useQuery({ queryKey: keys.urfitTemplates, queryFn: urfitApi.templates });
  if (templates.isLoading) return <LoadingState variant="cards" />;
  if (templates.error) return <ErrorState message={errorText(templates.error)} onRetry={() => void templates.refetch()} />;
  if (!templates.data?.length) return <EmptyState message={t('nc.noTemplates')} icon="file" />;
  return (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {templates.data.map((tpl) => (
        <DraftCard key={tpl._id} draft={tpl} caption={tpl.name} onUse={() => onUse(tpl)} />
      ))}
    </div>
  );
}

function HistoryTab() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const history = useQuery({ queryKey: keys.urfitHistory, queryFn: urfitApi.history });

  if (history.isLoading) return <LoadingState />;
  if (history.error) return <ErrorState message={errorText(history.error)} onRetry={() => void history.refetch()} />;
  if (!history.data?.length) return <EmptyState message={t('nc.noHistory')} icon="bell" />;
  return (
    <RowList>
      {history.data.map((n) => (
        <ListRow
          key={n._id}
          icon="bell"
          title={n.title}
          subtitle={`${formatDateTime(n.createdAt, lang)} · ${t('nc.recipients', { count: n.recipientCount })} · ${n.body}`}
          trailing={<Badge label={t(`urfit.target.${n.target}`)} tone="accent" />}
        />
      ))}
    </RowList>
  );
}
