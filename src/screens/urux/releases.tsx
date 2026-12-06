import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { pickFiles } from '@/components/shared/FormSheet';
import { AppButton, AppInput, Badge, Card, EmptyState, ErrorState, LoadingState, SectionTitle, Segmented } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { isReleaseVersion, planUpload } from '@/features/urux/domain/releaseFiles';
import { RELEASE_APPS, releasesApi, type AppRelease, type ReleaseApp } from '@/features/urux/releases';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatDate, isolate } from '@/utils/format';

const MB = 1024 * 1024;
const refresh = (app: ReleaseApp) => queryClient.invalidateQueries({ queryKey: [...keys.uruxReleases, app] });

/** The new UrCash apps: pick one, create a version, upload its Mac and Windows files, then publish it. */
export default function UruxReleasesScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [app, setApp] = useState<ReleaseApp>('urcash-v2');
  const releases = useQuery({ queryKey: [...keys.uruxReleases, app], queryFn: () => releasesApi.list(app) });

  return (
    <ProjectScreen project="urux" title={t('releases.title')} subtitle={t('releases.desc')}>
      <Segmented<ReleaseApp> value={app} onChange={setApp} options={RELEASE_APPS.map((a) => ({ value: a, label: t(`releases.apps.${a}`) }))} />
      <div className="grid items-start gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="xl:sticky xl:top-24">
          <CreateForm app={app} />
        </div>
        <section className="flex flex-col gap-3">
          <SectionTitle>{t('releases.versions')}</SectionTitle>
          {releases.isLoading ? (
            <LoadingState variant="cards" rows={3} />
          ) : releases.error ? (
            <ErrorState message={errorText(releases.error)} onRetry={() => void releases.refetch()} />
          ) : !releases.data?.length ? (
            <div className="card">
              <EmptyState message={t('releases.empty')} icon="upload" />
            </div>
          ) : (
            releases.data.map((r) => <ReleaseCard key={r.id} app={app} release={r} />)
          )}
        </section>
      </div>
    </ProjectScreen>
  );
}

function CreateForm({ app }: { app: ReleaseApp }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [version, setVersion] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    const v = version.trim();
    if (!isReleaseVersion(v)) return notify(t('releases.badVersion'));
    setBusy(true);
    try {
      await releasesApi.create(app, v, notes.trim());
      setVersion('');
      setNotes('');
      await refresh(app);
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="gap-4">
      <p className="text-sm font-semibold text-ink">{t('releases.create')}</p>
      <AppInput label={t('updates.version')} placeholder="1.0.0" value={version} onChangeText={setVersion} dir="ltr" />
      <AppInput label={t('updates.description')} value={notes} onChangeText={setNotes} multiline maxLength={1000} />
      <AppButton label={t('releases.create')} icon="plus" onPress={() => void create()} loading={busy} />
    </Card>
  );
}

function ReleaseCard({ app, release }: { app: ReleaseApp; release: AppRelease }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [busy, setBusy] = useState<'upload' | 'publish'>();
  const [progress, setProgress] = useState('');
  const published = release.status === 'published';

  const upload = async () => {
    const picked = await pickFiles({ multiple: true });
    if (!picked.length) return;
    const plan = planUpload(picked);
    const label = (f: (typeof plan.files)[number]) => `${t(`releases.targets.${f.target}`)} · ${t(`releases.kinds.${f.kind}`)}`;
    if (!plan.files.length) {
      return notify(t('releases.nothing'), plan.problems.map((p) => `${isolate(p.name)}: ${t(`releases.problems.${p.reason}`)}`).join('\n') || undefined);
    }
    const summary = [
      ...plan.files.map((f) => `${label(f)}${f.kind === 'installer' && f.target === 'windows-x86_64' && !f.signature ? ` (${t('releases.noAutoUpdate')})` : ''}`),
      ...plan.problems.map((p) => `✕ ${isolate(p.name)}: ${t(`releases.problems.${p.reason}`)}`),
    ].join('\n');
    if (!(await confirmAction({ title: t('releases.uploadTo', { version: isolate(release.version) }), message: summary, confirmLabel: t('releases.upload') }))) return;

    setBusy('upload');
    try {
      for (const [i, f] of plan.files.entries()) {
        const show = (done: number) => setProgress(`${i + 1}/${plan.files.length} · ${label(f)} · ${Math.round(done * 100)}%`);
        show(0);
        await releasesApi.upload(app, release.version, f, show);
      }
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(undefined);
      setProgress('');
      // Files sent before a failure are already attached.
      void refresh(app);
    }
  };

  const setPublished = async (on: boolean) => {
    const ok = await confirmAction({
      title: t(on ? 'releases.publish' : 'releases.unpublish'),
      message: t(on ? 'releases.publishConfirm' : 'releases.unpublishConfirm', { version: isolate(release.version) }),
      confirmLabel: t(on ? 'releases.publish' : 'releases.unpublish'),
      destructive: !on,
    });
    if (!ok) return;
    setBusy('publish');
    try {
      await releasesApi.publish(app, release.version, on);
      await refresh(app);
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(undefined);
    }
  };

  const remove = async () => {
    const ok = await confirmAction({ title: t('releases.delete'), message: t('releases.deleteConfirm', { version: isolate(release.version) }), confirmLabel: t('releases.delete'), destructive: true });
    if (!ok) return;
    try {
      await releasesApi.remove(app, release.version);
      await refresh(app);
    } catch (e) {
      void notify(errorText(e));
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-3">
        <p className="flex-1 font-mono text-[17px] font-semibold text-ink">{isolate(release.version)}</p>
        <span className="text-[13px] text-ink-3">{formatDate(release.publishedAt ?? release.createdAt, lang)}</span>
        <Badge label={t(published ? 'releases.published' : 'releases.draft')} tone={published ? 'success' : 'neutral'} />
      </div>
      {release.notes ? <p className="whitespace-pre-line text-[13px] text-ink-2">{release.notes}</p> : null}
      {release.assets.length ? (
        <div className="divide-y divide-line rounded-lg border border-line">
          {release.assets.map((a) => (
            <div key={`${a.target}-${a.kind}`} className="flex items-center gap-3 px-3 py-2 text-[13px]">
              <span className="flex-1 text-ink">{`${t(`releases.targets.${a.target}`)} · ${t(`releases.kinds.${a.kind}`)}`}</span>
              <span className="text-ink-3">{[`${(a.size / MB).toFixed(1)} MB`, t('urux.downloads', { count: a.downloads })].join(' · ')}</span>
            </div>
          ))}
        </div>
      ) : null}
      {progress ? (
        <p className="text-[13px] text-ink-2" aria-live="polite">
          {progress}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2 pt-1">
        <AppButton label={t('releases.upload')} icon="upload" size="sm" variant={release.assets.length ? 'secondary' : 'primary'} onPress={() => void upload()} loading={busy === 'upload'} disabled={!!busy} />
        {release.assets.length ? (
          <AppButton
            label={t(published ? 'releases.unpublish' : 'releases.publish')}
            size="sm"
            variant={published ? 'secondary' : 'primary'}
            onPress={() => void setPublished(!published)}
            loading={busy === 'publish'}
            disabled={!!busy}
          />
        ) : null}
        {!published ? <AppButton label={t('releases.delete')} size="sm" variant="ghost" icon="trash" onPress={() => void remove()} disabled={!!busy} /> : null}
      </div>
    </Card>
  );
}
