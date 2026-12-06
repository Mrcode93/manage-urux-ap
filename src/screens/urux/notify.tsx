import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { AppButton, Card, Chip } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { Composer, EMPTY_DRAFT, isDraftReady, type Draft } from '@/features/overview/NotifyForm';
import { uruxApi } from '@/features/urux/api';

export default function UruxNotifyScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [appId, setAppId] = useState('');
  const [busy, setBusy] = useState(false);
  const apps = useQuery({ queryKey: keys.uruxApps, queryFn: uruxApi.apps });
  const audience = appId ? (apps.data?.find((a) => a._id === appId)?.name ?? '') : t('urux.allApps');

  const send = async () => {
    const ok = await confirmAction({ title: t('notify.confirm', { audience }), message: draft.title.trim(), confirmLabel: t('nc.sendNow') });
    if (!ok) return;
    setBusy(true);
    try {
      const sent = await uruxApi.notify(draft.title.trim(), draft.body.trim(), appId);
      void notify(sent === undefined ? t('notify.sent') : t('notify.sentTo', { count: sent }));
      setDraft(EMPTY_DRAFT);
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ProjectScreen project="urux" title={t('nc.title')} subtitle={t('urux.notifyDesc')}>
      <div className="grid items-start gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <Card>
          <p className="text-[13px] font-semibold text-ink-2">{t('notify.audience')}</p>
          <div className="flex flex-wrap gap-2">
            {[{ _id: '', name: t('urux.allApps') }, ...(apps.data ?? [])].map((app) => (
              <Chip key={app._id || 'all'} label={app.name} selected={app._id === appId} onPress={() => setAppId(app._id)} />
            ))}
          </div>
        </Card>
        <div className="max-w-2xl">
          <Composer draft={draft} onChange={setDraft} actions={<AppButton label={t('nc.sendNow')} icon="send" onPress={() => void send()} disabled={!isDraftReady(draft)} loading={busy} />} />
        </div>
      </div>
    </ProjectScreen>
  );
}
