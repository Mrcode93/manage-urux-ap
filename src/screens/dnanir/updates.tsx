import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { ListBody } from '@/components/shared/ListBody';
import { AppButton, AppInput, AppText, Badge, Card, ListRow, SectionTitle, Segmented, Switch } from '@/components/ui';
import { dnanirApi, type AppUpdate } from '@/features/dnanir/api';
import { keys } from '@/features/overview/hooks';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatDate, isolate } from '@/utils/format';

type Platform = AppUpdate['platform'];

export default function DnanirUpdatesScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const updates = useQuery({ queryKey: keys.dnanirUpdates, queryFn: dnanirApi.updates });

  const remove = useMutation({
    mutationFn: dnanirApi.deleteUpdate,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.dnanirUpdates }),
    onError: (e) => void notify(errorText(e)),
  });

  const sorted = [...(updates.data ?? [])].sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));

  return (
    <ProjectScreen project="dnanir" title={t('updates.title')} subtitle={t('updates.desc')}>
      <div className="grid items-start gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="xl:sticky xl:top-24">
          <CreateForm />
        </div>
        <section className="flex flex-col gap-3">
          <SectionTitle>{t('updates.title')}</SectionTitle>
          <ListBody
            query={updates}
            rows={sorted}
            emptyIcon="download"
            render={(u) => (
              <ListRow
                key={u._id}
                icon="download"
                title={isolate(u.version)}
                subtitle={[t(`updates.platforms.${u.platform}`), formatDate(u.releaseDate, lang), u.description].filter(Boolean).join(' · ')}
                trailing={
                  u.mandatory ? (
                    <Badge label={t('updates.mandatory')} tone="warning" />
                  ) : (
                    <Badge label={t(`updates.${u.status}`)} tone={u.status === 'active' ? 'success' : 'neutral'} />
                  )
                }
                onPress={async () => {
                  const action = await chooseAction(u.version, [{ key: 'delete', label: t('updates.delete'), destructive: true }]);
                  if (action !== 'delete') return;
                  const ok = await confirmAction({ title: t('updates.delete'), message: t('updates.deleteConfirm', { version: u.version }), confirmLabel: t('updates.delete'), destructive: true });
                  if (ok) remove.mutate(u._id);
                }}
              />
            )}
          />
        </section>
      </div>
    </ProjectScreen>
  );
}

function CreateForm() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [version, setVersion] = useState('');
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState<Platform>('all');
  const [mandatory, setMandatory] = useState(false);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!version.trim() || !description.trim()) return void notify(t('updates.invalid'));
    // A mandatory update blocks every user on an older version until they update: confirm it.
    if (mandatory) {
      const ok = await confirmAction({ title: t('updates.mandatory'), message: `${version.trim()} — ${t(`updates.platforms.${platform}`)}`, confirmLabel: t('updates.create') });
      if (!ok) return;
    }
    setBusy(true);
    try {
      await dnanirApi.createUpdate({ version: version.trim(), description: description.trim(), platform, mandatory });
      void queryClient.invalidateQueries({ queryKey: keys.dnanirUpdates });
      setVersion('');
      setDescription('');
      setMandatory(false);
      void notify(t('updates.created'));
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="gap-4">
      <AppInput label={t('updates.version')} placeholder="1.4.0" value={version} onChangeText={setVersion} dir="ltr" />
      <AppInput label={t('updates.description')} value={description} onChangeText={setDescription} multiline maxLength={500} />
      <AppText variant="labelMd" color="textSecondary">
        {t('updates.platform')}
      </AppText>
      <Segmented<Platform> value={platform} onChange={setPlatform} options={(['all', 'ios', 'android'] as const).map((p) => ({ value: p, label: t(`updates.platforms.${p}`) }))} />
      <div className="flex items-center gap-2">
        <AppText variant="labelLg" className="flex-1">
          {t('updates.mandatory')}
        </AppText>
        <Switch value={mandatory} onValueChange={setMandatory} label={t('updates.mandatory')} />
      </div>
      <AppButton label={t('updates.create')} icon="plus" onPress={() => void create()} loading={busy} />
    </Card>
  );
}
