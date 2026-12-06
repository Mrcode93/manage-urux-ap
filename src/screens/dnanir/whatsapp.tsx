import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { AppButton, AppInput, AppText, Badge, Card, Chip, ChipRow, ErrorState, ListRow, LoadingState, RowList, SectionTitle, type BadgeTone } from '@/components/ui';
import { dnanirAdminApi, type BroadcastJob, type WhatsAppState } from '@/features/dnanir/adminApi';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDateTime } from '@/utils/format';

const STATUS_KEY = ['dnanir', 'whatsapp', 'status'] as const;
const JOBS_KEY = ['dnanir', 'whatsapp', 'jobs'] as const;
const STATE_TONE: Record<WhatsAppState, BadgeTone> = { connected: 'success', qr_ready: 'warning', initializing: 'warning', disconnected: 'neutral' };
const JOB_TONE: Record<BroadcastJob['status'], BadgeTone> = { running: 'accent', completed: 'success', failed: 'danger', stopped: 'neutral' };
type Audience = 'all' | 'pro' | 'free';

export default function DnanirWhatsAppScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  // Poll while the session is coming up (QR waiting to be scanned) and while a broadcast runs.
  const status = useQuery({
    queryKey: STATUS_KEY,
    queryFn: dnanirAdminApi.whatsappStatus,
    refetchInterval: (q) => (q.state.data && q.state.data.state !== 'connected' && q.state.data.state !== 'disconnected' ? 3000 : false),
  });
  const jobs = useQuery({
    queryKey: JOBS_KEY,
    queryFn: dnanirAdminApi.whatsappJobs,
    refetchInterval: (q) => (q.state.data?.some((j) => j.status === 'running') ? 4000 : false),
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState<Audience>('all');
  const [limit, setLimit] = useState('');
  const [sending, setSending] = useState(false);

  const s = status.data;
  const toggle = async () => {
    setBusy(true);
    try {
      if (s?.state === 'connected') {
        if (!(await confirmAction({ title: t('wa.disconnect'), message: t('wa.disconnectConfirm'), confirmLabel: t('wa.disconnect'), destructive: true }))) return;
        await dnanirAdminApi.whatsappDisconnect();
      } else {
        await dnanirAdminApi.whatsappConnect();
      }
      await queryClient.invalidateQueries({ queryKey: STATUS_KEY });
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const broadcast = async () => {
    const text = message.trim();
    const max = limit.trim() ? Number(limit) : undefined;
    if (!text || (max !== undefined && !(max > 0))) {
      void notify(t('wa.invalid'));
      return;
    }
    if (!(await confirmAction({ title: t('wa.broadcast'), message: t('wa.broadcastConfirm', { audience: t(`wa.audience.${audience}`) }), confirmLabel: t('common.send') }))) return;
    setSending(true);
    try {
      await dnanirAdminApi.whatsappBroadcast({
        message: text,
        filter: { ...(audience === 'all' ? {} : { isPro: audience === 'pro' }), ...(max ? { limit: max } : {}) },
      });
      setMessage('');
      await queryClient.invalidateQueries({ queryKey: JOBS_KEY });
      void notify(t('wa.started'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setSending(false);
    }
  };

  const stop = async (job: BroadcastJob) => {
    if (!(await confirmAction({ title: t('common.stop'), message: t('wa.stopConfirm'), confirmLabel: t('common.stop'), destructive: true }))) return;
    try {
      await dnanirAdminApi.whatsappStop(job.id);
      await queryClient.invalidateQueries({ queryKey: JOBS_KEY });
    } catch (e) {
      void notify(errorText(e));
    }
  };

  return (
    <ProjectScreen project="dnanir" title={t('wa.title')} subtitle={t('wa.desc')}>
      <div className="grid items-start gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="xl:sticky xl:top-24">
          {status.isLoading ? (
            <LoadingState variant="cards" rows={1} />
          ) : status.error || !s ? (
            <ErrorState message={errorText(status.error)} onRetry={() => void status.refetch()} />
          ) : (
            <Card className="gap-4">
              <div className="flex items-center gap-2">
                <AppText variant="labelLg" className="flex-1 [unicode-bidi:plaintext]">
                  {s.phone ? `+${s.phone}` : t('wa.noPhone')}
                </AppText>
                <Badge label={t(`wa.state.${s.state}`)} tone={STATE_TONE[s.state]} />
              </div>
              {s.state === 'qr_ready' && s.qr ? (
                <div className="flex flex-col items-center gap-2">
                  <img src={s.qr} alt="" className="size-60 rounded-xl bg-white object-contain p-2" />
                  <AppText variant="bodySm" color="textSecondary" className="text-center">
                    {t('wa.scan')}
                  </AppText>
                </div>
              ) : null}
              <AppButton
                label={s.state === 'connected' ? t('wa.disconnect') : t('wa.connect')}
                icon={s.state === 'connected' ? 'logout' : 'link'}
                variant={s.state === 'connected' ? 'danger' : 'primary'}
                onPress={() => void toggle()}
                loading={busy || s.state === 'initializing'}
              />
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <SectionTitle>{t('wa.broadcast')}</SectionTitle>
          <Card className="gap-4">
            <AppInput label={t('wa.message')} value={message} onChangeText={setMessage} multiline />
            <div className="flex flex-wrap items-end gap-4">
              <ChipRow>
                {(['all', 'pro', 'free'] as const).map((a) => (
                  <Chip key={a} label={t(`wa.audience.${a}`)} selected={audience === a} onPress={() => setAudience(a)} />
                ))}
              </ChipRow>
              <AppInput label={t('wa.limit')} value={limit} onChangeText={setLimit} keyboardType="number-pad" className="w-40" />
              <div className="ms-auto">
                <AppButton label={t('common.send')} icon="send" onPress={() => void broadcast()} loading={sending} disabled={s?.state !== 'connected'} />
              </div>
            </div>
            {s && s.state !== 'connected' ? (
              <AppText variant="bodySm" color="textTertiary">
                {t('wa.connectFirst')}
              </AppText>
            ) : null}
          </Card>

          {jobs.data?.length ? (
            <>
              <SectionTitle>{t('wa.jobs')}</SectionTitle>
              <RowList>
                {jobs.data.map((j) => (
                  <ListRow
                    key={j.id}
                    icon="send"
                    title={j.message.slice(0, 80)}
                    subtitle={[
                      t('wa.progress', { sent: formatCount(j.sent, lang), total: formatCount(j.total, lang), failed: formatCount(j.failed, lang) }),
                      j.filterLabel,
                      formatDateTime(j.startedAt, lang),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    trailing={<Badge label={t(`wa.job.${j.status}`)} tone={JOB_TONE[j.status]} />}
                    onPress={j.status === 'running' ? () => void stop(j) : undefined}
                  />
                ))}
              </RowList>
            </>
          ) : null}
        </div>
      </div>
    </ProjectScreen>
  );
}
