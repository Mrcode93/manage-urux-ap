import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { AppButton, AppText, Chip, EmptyState, ErrorState, IconButton, ListRow, LoadingState, RowList } from '@/components/ui';
import { dnanirApi, type DraftGoal, type DraftTone, type NotificationTemplate } from '@/features/dnanir/api';
import { PRESET_GROUPS } from '@/features/dnanir/data/presetTemplates';
import { quickTimes, type QuickTime } from '@/features/dnanir/domain/schedule';
import { keys } from '@/features/overview/hooks';
import { AiDraftsPanel, DraftCard, TabStrip } from '@/features/overview/notifyParts';
import { Composer, EMPTY_DRAFT, isDraftReady, type Draft } from '@/features/overview/NotifyForm';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatDateTime } from '@/utils/format';

type Tab = 'send' | 'ai' | 'presets' | 'mine' | 'scheduled';
const GOALS: DraftGoal[] = ['engage', 'tip', 'feature', 'upgrade', 'reminder'];
const TONES: DraftTone[] = ['friendly', 'playful', 'professional', 'urgent'];

export default function DnanirNotificationsScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('send');
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);

  // Any template, preset or AI draft goes into the composer, ready to review and send.
  const use = (next: Draft) => {
    setDraft({ title: next.title, body: next.body });
    setTab('send');
  };

  return (
    <ProjectScreen project="dnanir" title={t('nc.title')} subtitle={t('nc.desc')}>
      <div className="max-w-3xl">
        <TabStrip<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'send', label: t('nc.compose') },
            { value: 'ai', label: t('nc.ai') },
            { value: 'presets', label: t('nc.presets') },
            { value: 'mine', label: t('nc.mine') },
            { value: 'scheduled', label: t('nc.scheduled') },
          ]}
        />
      </div>
      {tab === 'send' ? <SendTab draft={draft} setDraft={setDraft} /> : null}
      {tab === 'ai' ? <AiTab onUse={use} /> : null}
      {tab === 'presets' ? <PresetsTab onUse={use} /> : null}
      {tab === 'mine' ? <TemplatesTab onUse={use} /> : null}
      {tab === 'scheduled' ? <ScheduledTab /> : null}
    </ProjectScreen>
  );
}

const CARD_GRID = 'grid gap-4 md:grid-cols-2 2xl:grid-cols-3';

function SendTab({ draft, setDraft }: { draft: Draft; setDraft: (d: Draft) => void }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [busy, setBusy] = useState<'send' | 'schedule' | 'save'>();
  const [scheduling, setScheduling] = useState(false);
  const times = useMemo(() => (scheduling ? quickTimes(new Date()) : []), [scheduling]);
  const ready = isDraftReady(draft);
  const clean = { title: draft.title.trim(), body: draft.body.trim() };

  const run = async (kind: 'send' | 'schedule' | 'save', work: () => Promise<string>) => {
    setBusy(kind);
    try {
      const message = await work();
      void notify(message);
      if (kind !== 'save') setDraft(EMPTY_DRAFT);
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(undefined);
    }
  };

  const sendNow = async () => {
    const ok = await confirmAction({ title: t('notify.confirm', { audience: t('urfit.target.all') }), message: clean.title, confirmLabel: t('nc.sendNow') });
    if (!ok) return;
    void run('send', async () => {
      const sent = await dnanirApi.broadcast(clean.title, clean.body);
      return sent === undefined ? t('notify.sent') : t('notify.sentTo', { count: sent });
    });
  };

  const scheduleAt = async (time: QuickTime) => {
    const when = formatDateTime(time.at.toISOString(), lang);
    const ok = await confirmAction({ title: t('nc.scheduledOk', { when }), message: clean.title, confirmLabel: t('nc.schedule') });
    if (!ok) return;
    setScheduling(false);
    void run('schedule', async () => {
      await dnanirApi.schedule(clean.title, clean.body, time.at);
      void queryClient.invalidateQueries({ queryKey: keys.dnanirScheduled });
      return t('nc.scheduledOk', { when });
    });
  };

  const save = () =>
    run('save', async () => {
      await dnanirApi.saveTemplate(clean.title, clean.body);
      void queryClient.invalidateQueries({ queryKey: keys.dnanirTemplates });
      return t('nc.templateSaved');
    });

  return (
    <div className="max-w-3xl">
      <Composer
        draft={draft}
        onChange={setDraft}
        actions={
          <>
            <div className="flex flex-wrap gap-2">
              <AppButton label={t('nc.sendNow')} icon="send" onPress={() => void sendNow()} disabled={!ready} loading={busy === 'send'} />
              <AppButton label={t('nc.schedule')} icon="clock" variant="secondary" onPress={() => setScheduling((v) => !v)} disabled={!ready} loading={busy === 'schedule'} />
              <AppButton label={t('nc.saveTemplate')} icon="file" variant="secondary" onPress={() => void save()} disabled={!ready} loading={busy === 'save'} />
            </div>
            {scheduling && ready ? (
              <div className="flex flex-wrap gap-2">
                {times.map((time) => (
                  <Chip key={time.key} label={t(`nc.times.${time.key}`)} onPress={() => void scheduleAt(time)} />
                ))}
              </div>
            ) : null}
          </>
        }
      />
    </div>
  );
}

function AiTab({ onUse }: { onUse: (d: Draft) => void }) {
  const { t } = useTranslation();
  const [goal, setGoal] = useState<DraftGoal>('engage');
  const [tone, setTone] = useState<DraftTone>('friendly');
  return (
    <AiDraftsPanel
      onUse={onUse}
      generate={(brief, count) => dnanirApi.aiDrafts({ brief, goal, tone, count })}
      options={
        <>
          <AppText variant="labelMd" color="textSecondary">
            {t('nc.goal')}
          </AppText>
          <div className="flex flex-wrap gap-2">
            {GOALS.map((g) => (
              <Chip key={g} label={t(`nc.goals.${g}`)} selected={g === goal} onPress={() => setGoal(g)} />
            ))}
          </div>
          <AppText variant="labelMd" color="textSecondary">
            {t('nc.tone')}
          </AppText>
          <div className="flex flex-wrap gap-2">
            {TONES.map((x) => (
              <Chip key={x} label={t(`nc.tones.${x}`)} selected={x === tone} onPress={() => setTone(x)} />
            ))}
          </div>
        </>
      }
    />
  );
}

function PresetsTab({ onUse }: { onUse: (d: Draft) => void }) {
  const { t } = useTranslation();
  const [group, setGroup] = useState(PRESET_GROUPS[0]?.key ?? '');
  const presets = PRESET_GROUPS.find((g) => g.key === group);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {PRESET_GROUPS.map((g) => (
          <Chip key={g.key} label={`${g.emoji} ${g.label}`} selected={g.key === group} onPress={() => setGroup(g.key)} />
        ))}
      </div>
      {presets ? (
        <AppText variant="bodySm" color="textSecondary">
          {t('nc.bestTime', { time: presets.bestTime })}
        </AppText>
      ) : null}
      <div className={CARD_GRID}>
        {presets?.templates.map((p) => (
          <DraftCard key={p.title} draft={p} onUse={() => onUse(p)} />
        ))}
      </div>
    </>
  );
}

function TemplatesTab({ onUse }: { onUse: (d: Draft) => void }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const templates = useQuery({ queryKey: keys.dnanirTemplates, queryFn: dnanirApi.templates });
  const remove = useMutation({
    mutationFn: dnanirApi.deleteTemplate,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.dnanirTemplates }),
    onError: (e) => void notify(errorText(e)),
  });

  const onDelete = async (tpl: NotificationTemplate) => {
    const ok = await confirmAction({ title: t('nc.deleteTemplateConfirm', { title: tpl.title }), confirmLabel: t('nc.deleteTemplate'), destructive: true });
    if (ok) remove.mutate(tpl._id);
  };

  if (templates.isLoading) return <LoadingState variant="cards" />;
  if (templates.error) return <ErrorState message={errorText(templates.error)} onRetry={() => void templates.refetch()} />;
  if (!templates.data?.length) return <EmptyState message={t('nc.noTemplates')} icon="file" />;

  return (
    <div className={CARD_GRID}>
      {templates.data.map((tpl) => (
        <DraftCard key={tpl._id} draft={tpl} caption={tpl.label} onUse={() => onUse(tpl)} onLongPress={() => void onDelete(tpl)} />
      ))}
    </div>
  );
}

function ScheduledTab() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const scheduled = useQuery({ queryKey: keys.dnanirScheduled, queryFn: dnanirApi.scheduled });
  const cancel = useMutation({
    mutationFn: dnanirApi.cancelScheduled,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.dnanirScheduled }),
    onError: (e) => void notify(errorText(e)),
  });

  if (scheduled.isLoading) return <LoadingState />;
  if (scheduled.error) return <ErrorState message={errorText(scheduled.error)} onRetry={() => void scheduled.refetch()} />;
  if (!scheduled.data?.length) return <EmptyState message={t('nc.noScheduled')} icon="clock" />;

  return (
    <RowList>
      {scheduled.data.map((n) => (
        <ListRow
          key={n._id}
          icon="clock"
          title={n.title}
          subtitle={`${formatDateTime(n.scheduledFor, lang)} · ${n.body}`}
          trailing={
            <IconButton
              icon="close"
              tone="danger"
              label={t('nc.cancelScheduled')}
              onPress={async () => {
                const ok = await confirmAction({ title: t('nc.cancelScheduledConfirm', { title: n.title }), confirmLabel: t('nc.cancelScheduled'), destructive: true });
                if (ok) cancel.mutate(n._id);
              }}
            />
          }
        />
      ))}
    </RowList>
  );
}
