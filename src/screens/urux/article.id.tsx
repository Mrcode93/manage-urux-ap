import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { pickFiles } from '@/components/shared/FormSheet';
import { AppButton, AppInput, Badge, Card, ErrorState, Icon, IconButton, LoadingState, Segmented, SelectInput } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { ApiError } from '@/features/projects/services/http';
import { CONTENT_APPS, articleUrl, contentApi, isSlug, toSlug, type Article, type ArticleInput, type Bilingual, type ContentApp } from '@/features/urux/content';
import { renderMarkdown } from '@/features/urux/markdown';
import { router, useLocalSearchParams } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { queryClient } from '@/services/queryClient';
import { toLatinDigits } from '@/utils/format';

const IMAGES = 'image/jpeg,image/png,image/webp';
const EMPTY: ArticleInput = { slug: '', title: { ar: '', en: '' }, summary: { ar: '', en: '' }, body: { ar: '', en: '' }, cover: '', app: '' };
const inputOf = ({ slug, title, summary, body, cover, app }: ArticleInput): ArticleInput => ({ slug, title, summary, body, cover, app });
const same = (a: ArticleInput, b: ArticleInput) => JSON.stringify(inputOf(a)) === JSON.stringify(inputOf(b));

/** Writes one article of urux.dev/blog. `new` starts one. */
export default function UruxArticleScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { id = 'new' } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  // The editor keeps its own copy, so nothing refetched may replace what is being typed
  const article = useQuery({ queryKey: keys.uruxArticle(id), queryFn: () => contentApi.article(id), enabled: !isNew, refetchOnWindowFocus: false });

  if (isNew || article.data) return <Editor key={id} article={article.data} />;
  return (
    <ProjectScreen project="urux" title={t('cms.article')} back>
      {article.error ? <ErrorState message={errorText(article.error)} onRetry={() => void article.refetch()} /> : <LoadingState variant="cards" rows={2} />}
    </ProjectScreen>
  );
}

/** What was typed and not saved, kept on this device in case the page closes. */
const backup = {
  key: (id?: string) => `cockpit-article-${id ?? 'new'}`,
  read(id?: string): ArticleInput | undefined {
    try {
      const saved = JSON.parse(localStorage.getItem(backup.key(id)) ?? 'null') as ArticleInput | null;
      return saved?.title && saved.body ? { ...EMPTY, ...saved } : undefined;
    } catch {
      return undefined;
    }
  },
  write(id: string | undefined, input: ArticleInput) {
    try {
      localStorage.setItem(backup.key(id), JSON.stringify(inputOf(input)));
    } catch {
      // storage full or blocked: saving still works
    }
  },
  clear(id?: string) {
    try {
      localStorage.removeItem(backup.key(id));
    } catch {
      // nothing kept
    }
  },
};

function Editor({ article }: { article?: Article }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const id = article?.id;
  const [saved, setSaved] = useState<ArticleInput>(article ? inputOf(article) : EMPTY);
  const [value, setValue] = useState<ArticleInput>(() => backup.read(id) ?? saved);
  const [restored, setRestored] = useState(() => !same(value, saved));
  const [status, setStatus] = useState(article?.status ?? 'draft');
  const [slugFixed, setSlugFixed] = useState(!!article?.publishedAt);
  const [writing, setWriting] = useState<keyof Bilingual>('ar');
  const [busy, setBusy] = useState<'save' | 'publish' | 'cover'>();

  const dirty = !same(value, saved);
  const published = status === 'published';
  const set = (change: Partial<ArticleInput>) => setValue((v) => ({ ...v, ...change }));
  const setText = (field: 'title' | 'summary' | 'body', text: string) => setValue((v) => ({ ...v, [field]: { ...v[field], [writing]: text } }));

  useEffect(() => {
    if (dirty) backup.write(id, value);
    else backup.clear(id);
  }, [dirty, id, value]);

  const problem = () => {
    if (!value.title.ar.trim()) return t('form.required', { field: t('cms.titleAr') });
    if (!isSlug(value.slug)) return t('cms.badSlug');
    return undefined;
  };
  const explain = (e: unknown) => (e instanceof ApiError && e.status === 409 ? t('cms.slugTaken') : errorText(e));

  /** Saves what is typed; undefined when it could not. */
  const save = async (): Promise<Article | undefined> => {
    const wrong = problem();
    if (wrong) {
      void notify(wrong);
      return undefined;
    }
    try {
      const result = await contentApi.saveArticle(id, value);
      backup.clear(id);
      setSaved(value);
      setRestored(false);
      queryClient.setQueryData(keys.uruxArticle(result.id), result);
      void queryClient.invalidateQueries({ queryKey: keys.uruxArticles });
      return result;
    } catch (e) {
      void notify(explain(e));
      return undefined;
    }
  };

  const onSave = async () => {
    setBusy('save');
    const result = await save();
    setBusy(undefined);
    if (result && !id) router.replace(routes.uruxArticle(result.id));
  };

  const onPublish = async (on: boolean) => {
    const wrong = on ? (problem() ?? (value.body.ar.trim() ? undefined : t('cms.emptyBody'))) : undefined;
    if (wrong) return notify(wrong);
    const ok = await confirmAction({
      title: t(on ? 'cms.publish' : 'cms.unpublish'),
      message: on ? t('cms.publishConfirm', { slug: isolateSlug(value.slug) }) : t('cms.unpublishConfirm'),
      confirmLabel: t(on ? 'cms.publish' : 'cms.unpublish'),
      destructive: !on,
    });
    if (!ok) return;
    setBusy('publish');
    let target = id;
    try {
      if (on && (dirty || !id)) target = (await save())?.id;
      if (!target) return;
      const result = await contentApi.publishArticle(target, on);
      setStatus(result.status);
      setSlugFixed(!!result.publishedAt);
      queryClient.setQueryData(keys.uruxArticle(target), result);
      void queryClient.invalidateQueries({ queryKey: keys.uruxArticles });
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(undefined);
      // Saved for the first time: move to its own page, also when publishing failed after it
      if (target && !id) router.replace(routes.uruxArticle(target));
    }
  };

  const onDelete = async () => {
    if (!id) return;
    const ok = await confirmAction({ title: t('common.delete'), message: t('common.deleteConfirm', { name: value.title.ar }), confirmLabel: t('common.delete'), destructive: true });
    if (!ok) return;
    try {
      await contentApi.removeArticle(id);
      backup.clear(id);
      void queryClient.invalidateQueries({ queryKey: keys.uruxArticles });
      router.replace(routes.uruxContent);
    } catch (e) {
      void notify(errorText(e));
    }
  };

  const pickCover = async () => {
    const [file] = await pickFiles({ accept: IMAGES });
    if (!file) return;
    setBusy('cover');
    try {
      set({ cover: await contentApi.addImage(file) });
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(undefined);
    }
  };

  const dir = writing === 'ar' ? 'rtl' : 'ltr';
  return (
    <ProjectScreen
      project="urux"
      title={value.title.ar || t('cms.newArticle')}
      back
      trailing={
        <>
          <Badge label={t(published ? 'cms.published' : 'cms.draft')} tone={published ? 'success' : 'neutral'} />
          <AppButton label={dirty || !id ? t('common.save') : t('common.saved')} icon="check" variant="secondary" onPress={() => void onSave()} loading={busy === 'save'} disabled={!!busy || (!dirty && !!id)} />
          <AppButton label={t(published ? 'cms.unpublish' : 'cms.publish')} variant={published ? 'secondary' : 'primary'} onPress={() => void onPublish(!published)} loading={busy === 'publish'} disabled={!!busy} />
        </>
      }
    >
      {restored && dirty ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-sm text-ink-2">
          <Icon name="info" size={18} />
          <span className="flex-1">{t('cms.restored')}</span>
          <AppButton
            label={t('cms.discard')}
            size="sm"
            variant="ghost"
            onPress={() => {
              setValue(saved);
              setRestored(false);
            }}
          />
        </div>
      ) : null}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="gap-4">
          <Segmented<keyof Bilingual>
            className="self-start"
            value={writing}
            onChange={setWriting}
            options={[
              { value: 'ar', label: t('cms.arabic') },
              { value: 'en', label: t('cms.english') },
            ]}
          />
          <div dir={dir} className="flex flex-col gap-4">
            <AppInput label={t(writing === 'ar' ? 'cms.titleAr' : 'cms.titleEn')} value={value.title[writing]} onChangeText={(v) => setText('title', v)} maxLength={200} />
            <AppInput label={t('cms.summary')} hint={t('cms.summaryHint')} value={value.summary[writing]} onChangeText={(v) => setText('summary', v.slice(0, 400))} multiline rows={2} />
          </div>
          <BodyEditor key={writing} dir={dir} value={value.body[writing]} onChange={(v) => setText('body', v)} />
        </Card>
        <div className="flex flex-col gap-4 xl:sticky xl:top-24">
          <Card>
            <AppInput
              label={t('cms.slug')}
              hint={slugFixed ? t('cms.slugFixed') : t('cms.slugHint')}
              placeholder="choose-a-cashier"
              value={value.slug}
              onChangeText={(v) => set({ slug: v.toLowerCase().replace(/\s+/g, '-') })}
              disabled={slugFixed}
              maxLength={80}
              dir="ltr"
            />
            {!value.slug && toSlug(value.title.en) ? <AppButton label={t('cms.slugFromTitle')} size="sm" variant="ghost" onPress={() => set({ slug: toSlug(value.title.en) })} /> : null}
            {published ? (
              <a href={articleUrl(saved.slug)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-accent hover:underline">
                <Icon name="external" size={16} />
                {t('cms.openOnSite')}
              </a>
            ) : null}
          </Card>
          <Card>
            <p className="text-[13px] font-medium text-ink-2">{t('cms.cover')}</p>
            {value.cover ? <img src={value.cover} alt="" className="aspect-video w-full rounded-lg border border-line bg-muted object-cover" /> : null}
            <div className="flex flex-wrap gap-2">
              <AppButton label={t(value.cover ? 'form.replaceImage' : 'form.pickImage')} icon="image" size="sm" variant="secondary" onPress={() => void pickCover()} loading={busy === 'cover'} disabled={!!busy} />
              {value.cover ? <AppButton label={t('form.removeImage')} size="sm" variant="ghost" onPress={() => set({ cover: '' })} /> : null}
            </div>
            <p className="text-xs text-ink-3">{t('cms.coverHint')}</p>
          </Card>
          <Card>
            <SelectInput<ContentApp>
              label={t('cms.aboutApp')}
              value={value.app}
              onChange={(app) => set({ app })}
              options={[{ value: '', label: t('cms.noApp') }, ...CONTENT_APPS.map((a) => ({ value: a, label: t(`cms.apps.${a}`) }))]}
            />
            <p className="text-xs text-ink-3">{t('cms.aboutAppHint')}</p>
          </Card>
          {id && !published ? <AppButton label={t('cms.deleteArticle')} icon="trash" variant="ghost" onPress={() => void onDelete()} disabled={!!busy} /> : null}
        </div>
      </div>
    </ProjectScreen>
  );
}

// Left-to-right inside an Arabic sentence
const isolateSlug = (slug: string) => `\u2066urux.dev/blog/${slug}\u2069`;

function BodyEditor({ value, onChange, dir }: { value: string; onChange: (v: string) => void; dir: 'rtl' | 'ltr' }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [uploading, setUploading] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  // An image lands after its upload, in the text as it is by then
  const latest = useRef(value);
  latest.current = value;
  const html = useMemo(() => (mode === 'preview' ? renderMarkdown(value) : ''), [mode, value]);

  const replace = (from: number, to: number, text: string, select?: [number, number]) => {
    onChange(latest.current.slice(0, from) + text + latest.current.slice(to));
    requestAnimationFrame(() => {
      area.current?.focus();
      const [a, b] = select ?? [text.length, text.length];
      area.current?.setSelectionRange(from + a, from + b);
    });
  };
  /** Puts marks around the selection, or around a sample word. */
  const wrap = (before: string, after: string, sample: string) => {
    const el = area.current;
    if (!el) return;
    const picked = value.slice(el.selectionStart, el.selectionEnd) || sample;
    replace(el.selectionStart, el.selectionEnd, before + picked + after, [before.length, before.length + picked.length]);
  };
  /** Starts every selected line with a mark. */
  const prefix = (mark: string) => {
    const el = area.current;
    if (!el) return;
    const from = value.lastIndexOf('\n', el.selectionStart - 1) + 1;
    const lines = value.slice(from, el.selectionEnd).split('\n');
    replace(from, el.selectionEnd, lines.map((l) => mark + l).join('\n'));
  };
  const addImage = async () => {
    const [file] = await pickFiles({ accept: IMAGES });
    if (!file) return;
    setUploading(true);
    try {
      const url = await contentApi.addImage(file);
      const at = area.current?.selectionEnd ?? latest.current.length;
      replace(at, at, `\n\n![](${url})\n\n`);
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex-1 text-[13px] font-medium text-ink-2">{t('cms.body')}</span>
        <Segmented<'write' | 'preview'>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'write', label: t('cms.write') },
            { value: 'preview', label: t('cms.preview') },
          ]}
        />
      </div>
      {mode === 'write' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <AppButton label={t('cms.heading')} size="sm" variant="secondary" onPress={() => prefix('## ')} />
            <AppButton label={t('cms.bold')} size="sm" variant="secondary" onPress={() => wrap('**', '**', t('cms.sample'))} />
            <AppButton label={t('cms.list')} size="sm" variant="secondary" onPress={() => prefix('- ')} />
            <IconButton icon="link" label={t('common.link')} onPress={() => wrap('[', '](https://)', t('cms.sample'))} className="!size-8" />
            <AppButton label={t('common.image')} icon="image" size="sm" variant="secondary" onPress={() => void addImage()} loading={uploading} />
          </div>
          <textarea
            ref={area}
            dir={dir}
            value={value}
            onChange={(e) => onChange(toLatinDigits(e.target.value))}
            aria-label={t('cms.body')}
            className="scrollbar-thin min-h-[55vh] w-full resize-y rounded-lg border border-line bg-background p-4 text-[15px] leading-8 text-ink outline-none focus:border-accent"
          />
        </>
      ) : value.trim() ? (
        // Escaped by renderMarkdown: typed HTML comes out as text
        <div dir={dir} className="article-preview min-h-[55vh] rounded-lg border border-line p-5" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="rounded-lg border border-line p-5 text-sm text-ink-3">{t('cms.emptyBody')}</p>
      )}
    </div>
  );
}
