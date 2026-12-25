import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, pickFiles, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { copyText } from '@/components/shared/ListBody';
import { AppButton, AppInput, Badge, Card, EmptyState, ErrorState, Icon, LoadingState, SectionTitle, Segmented, SelectInput, Switch } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { useOptimisticToggle } from '@/features/overview/useOptimisticToggle';
import { CONTENT_APPS, FILE_CATEGORIES, contentApi, fileUrl, type ContentApp, type FileCategory, type SiteFile } from '@/features/urux/content';
import { useLanguage } from '@/hooks/useDirection';
import { router } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { queryClient } from '@/services/queryClient';
import { formatDate, isolate } from '@/utils/format';

type Tab = 'articles' | 'files';
// Coming back from an article opens the tab it was left on
let lastTab: Tab = 'articles';

const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** What urux.dev shows without a deploy: its articles and the files to download. */
export default function UruxContentScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>(lastTab);
  const change = (next: Tab) => {
    lastTab = next;
    setTab(next);
  };
  return (
    <ProjectScreen
      project="urux"
      title={t('cms.title')}
      subtitle={t('cms.desc')}
      trailing={tab === 'articles' ? <HeaderButton icon="plus" label={t('cms.newArticle')} onPress={() => router.push(routes.uruxArticle('new'))} /> : undefined}
    >
      <Segmented<Tab>
        className="self-start"
        value={tab}
        onChange={change}
        options={[
          { value: 'articles', label: t('cms.articles') },
          { value: 'files', label: t('cms.files') },
        ]}
      />
      {tab === 'articles' ? <Articles /> : <Files />}
    </ProjectScreen>
  );
}

function Articles() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const articles = useQuery({ queryKey: keys.uruxArticles, queryFn: contentApi.articles });

  if (articles.isLoading) return <LoadingState variant="cards" rows={3} />;
  if (articles.error) return <ErrorState message={errorText(articles.error)} onRetry={() => void articles.refetch()} />;
  if (!articles.data?.length) {
    return (
      <div className="card">
        <EmptyState message={t('cms.noArticles')} icon="notes" />
      </div>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {articles.data.map((a) => (
        <button key={a.id} type="button" onClick={() => router.push(routes.uruxArticle(a.id))} className="card flex flex-col overflow-hidden text-start transition-colors hover:border-line-strong">
          {a.cover ? (
            <img src={a.cover} alt="" loading="lazy" className="aspect-video w-full bg-muted object-cover" />
          ) : (
            <span className="flex aspect-video w-full items-center justify-center bg-surface text-ink-3">
              <Icon name="image" size={28} />
            </span>
          )}
          <span className="flex flex-1 flex-col gap-2 p-4">
            <span className="text-[15px] font-semibold leading-relaxed text-ink">{(lang === 'en' && a.title.en) || a.title.ar}</span>
            <span className="mt-auto flex items-center gap-2 text-[13px] text-ink-3">
              <Badge label={t(a.status === 'published' ? 'cms.published' : 'cms.draft')} tone={a.status === 'published' ? 'success' : 'neutral'} />
              {formatDate(a.status === 'published' ? a.publishedAt : a.updatedAt, lang)}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

const refreshFiles = () => queryClient.invalidateQueries({ queryKey: keys.uruxSiteFiles });

function Files() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [editing, setEditing] = useState<SiteFile>();
  const files = useQuery({ queryKey: keys.uruxSiteFiles, queryFn: contentApi.files });
  const toggle = useOptimisticToggle<SiteFile>({
    queryKey: keys.uruxSiteFiles,
    match: (a, b) => a.id === b.id,
    apply: (a, v) => ({ ...a, visible: v }),
    send: (a, v) => contentApi.updateFile(a.id, { visible: v }),
  });
  const apps = useAppOptions();

  const fields: FieldSpec[] = [
    { key: 'ar', label: t('cms.nameAr'), kind: 'text', required: true },
    { key: 'en', label: t('cms.nameEn'), kind: 'text' },
    { key: 'descAr', label: t('cms.aboutAr'), kind: 'multiline' },
    { key: 'descEn', label: t('cms.aboutEn'), kind: 'multiline' },
    { key: 'category', label: t('cms.category'), kind: 'select', options: FILE_CATEGORIES.map((c) => ({ value: c, label: t(`cms.categories.${c}`) })) },
    { key: 'app', label: t('cms.app'), kind: 'select', options: apps },
  ];
  const save = async (v: FormValues) => {
    if (!editing) return;
    await contentApi.updateFile(editing.id, {
      name: { ar: fv.str(v.ar), en: fv.str(v.en) },
      description: { ar: fv.str(v.descAr), en: fv.str(v.descEn) },
      category: fv.str(v.category) as FileCategory,
      app: fv.str(v.app) as ContentApp,
    });
    await refreshFiles();
  };
  const remove = async (f: SiteFile) => {
    const ok = await confirmAction({ title: t('common.delete'), message: t('cms.deleteFileConfirm', { name: isolate(f.name.ar) }), confirmLabel: t('common.delete'), destructive: true });
    if (!ok) return;
    try {
      await contentApi.removeFile(f.id);
      await refreshFiles();
    } catch (e) {
      void notify(errorText(e));
    }
  };

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
      <div className="xl:sticky xl:top-24">
        <AddFile />
      </div>
      <section className="flex flex-col gap-3">
        <SectionTitle>{t('cms.onSite')}</SectionTitle>
        {files.isLoading ? (
          <LoadingState variant="cards" rows={3} />
        ) : files.error ? (
          <ErrorState message={errorText(files.error)} onRetry={() => void files.refetch()} />
        ) : !files.data?.length ? (
          <div className="card">
            <EmptyState message={t('cms.noFiles')} icon="file" />
          </div>
        ) : (
          files.data.map((f) => (
            <Card key={f.id} className={f.visible ? '' : 'opacity-70'}>
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-ink">{(lang === 'en' && f.name.en) || f.name.ar}</p>
                  <p className="mt-1 truncate text-[13px] text-ink-3">{isolate(f.fileName)}</p>
                </div>
                <Switch label={t('cms.visible')} value={f.visible} onValueChange={(v) => toggle(f, v)} />
              </div>
              <p className="text-[13px] text-ink-2">
                {[t(`cms.categories.${f.category}`), f.app ? t(`cms.apps.${f.app}`) : '', isolate(fileSize(f.size)), t('urux.downloads', { count: f.downloads }), formatDate(f.createdAt, lang)].filter(Boolean).join(' · ')}
              </p>
              <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                <AppButton label={t('common.edit')} icon="edit" size="sm" variant="secondary" onPress={() => setEditing(f)} />
                {f.visible ? (
                  <AppButton label={t('cms.copyLink')} icon="link" size="sm" variant="secondary" onPress={() => void copyText(fileUrl(f.id)).then(() => notify(t('common.copied')))} />
                ) : null}
                <AppButton label={t('common.delete')} icon="trash" size="sm" variant="ghost" onPress={() => void remove(f)} />
              </div>
            </Card>
          ))
        )}
      </section>
      <FormSheet
        visible={!!editing}
        title={t('cms.editFile')}
        fields={fields}
        initial={editing ? { ar: editing.name.ar, en: editing.name.en, descAr: editing.description.ar, descEn: editing.description.en, category: editing.category, app: editing.app } : undefined}
        submitLabel={t('common.save')}
        onSubmit={save}
        onClose={() => setEditing(undefined)}
      />
    </div>
  );
}

function useAppOptions(): { value: ContentApp; label: string }[] {
  const { t } = useTranslation();
  return [{ value: '', label: t('cms.noApp') }, ...CONTENT_APPS.map((a) => ({ value: a, label: t(`cms.apps.${a}`) }))];
}

function AddFile() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const apps = useAppOptions();
  const [file, setFile] = useState<File>();
  const [ar, setAr] = useState('');
  const [en, setEn] = useState('');
  const [about, setAbout] = useState('');
  const [category, setCategory] = useState<FileCategory>('guide');
  const [app, setApp] = useState<ContentApp>('');
  const [visible, setVisible] = useState(true);
  const [progress, setProgress] = useState<number>();

  const pick = async () => {
    const [picked] = await pickFiles();
    if (picked) setFile(picked);
  };
  const upload = async () => {
    if (!file) return notify(t('cms.pickFirst'));
    if (!ar.trim()) return notify(t('form.required', { field: t('cms.nameAr') }));
    setProgress(0);
    try {
      await contentApi.addFile(file, { name: { ar: ar.trim(), en: en.trim() }, description: { ar: about.trim(), en: '' }, category, app }, visible, setProgress);
      setFile(undefined);
      setAr('');
      setEn('');
      setAbout('');
      await refreshFiles();
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setProgress(undefined);
    }
  };
  const busy = progress !== undefined;

  return (
    <Card className="gap-4">
      <p className="text-sm font-semibold text-ink">{t('cms.addFile')}</p>
      <button
        type="button"
        onClick={() => void pick()}
        disabled={busy}
        className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line-strong bg-surface px-4 py-5 text-sm text-ink-2 transition-colors hover:text-ink disabled:opacity-50"
      >
        <Icon name={file ? 'file' : 'upload'} size={22} />
        <span className="max-w-full break-all">{file ? `${isolate(file.name)} · ${isolate(fileSize(file.size))}` : t('cms.pickFile')}</span>
      </button>
      <AppInput label={t('cms.nameAr')} value={ar} onChangeText={setAr} maxLength={150} />
      <AppInput label={t('cms.nameEn')} value={en} onChangeText={setEn} maxLength={150} dir="ltr" />
      <AppInput label={t('cms.aboutAr')} value={about} onChangeText={setAbout} multiline rows={3} />
      <div className="grid grid-cols-2 gap-3">
        <SelectInput<FileCategory> label={t('cms.category')} value={category} onChange={setCategory} options={FILE_CATEGORIES.map((c) => ({ value: c, label: t(`cms.categories.${c}`) }))} />
        <SelectInput<ContentApp> label={t('cms.app')} value={app} onChange={setApp} options={apps} />
      </div>
      <div className="flex items-center gap-3">
        <span className="flex-1 text-sm text-ink">{t('cms.visible')}</span>
        <Switch label={t('cms.visible')} value={visible} onValueChange={setVisible} />
      </div>
      {busy ? (
        <p className="text-[13px] text-ink-2" aria-live="polite">
          {t('cms.uploading', { percent: Math.round(progress * 100) })}
        </p>
      ) : null}
      <AppButton label={t('cms.upload')} icon="upload" onPress={() => void upload()} loading={busy} />
    </Card>
  );
}
