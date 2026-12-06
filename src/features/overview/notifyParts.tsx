import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useErrorText } from '@/components/shared/feedback';
import { AppButton, AppInput, Chip, EmptyState, ErrorState, Icon, Segmented } from '@/components/ui';

import type { Draft } from './NotifyForm';

/** Tabs across the top of a section. */
export function TabStrip<T extends string>({ value, tabs, onChange }: { value: T; tabs: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return <Segmented value={value} options={tabs} onChange={onChange} />;
}

/** A ready text (template, preset or AI draft): click to put it in the composer. */
export function DraftCard({ draft, caption, onUse, onLongPress }: { draft: Draft; caption?: string; onUse: () => void; onLongPress?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="card group flex items-start gap-3 p-4">
      <button type="button" onClick={onUse} title={t('nc.use')} className="min-w-0 flex-1 text-start">
        {caption ? <p className="text-xs text-ink-3">{caption}</p> : null}
        <p className="text-sm font-semibold text-ink">{draft.title}</p>
        <p className="text-[13px] text-ink-2">{draft.body}</p>
      </button>
      <div className="flex shrink-0 gap-1">
        {onLongPress ? (
          <button type="button" onClick={onLongPress} aria-label={t('common.edit')} className="inline-flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-surface hover:text-ink">
            <Icon name="more" size={16} />
          </button>
        ) : null}
        <button type="button" onClick={onUse} aria-label={t('nc.use')} className="inline-flex size-8 items-center justify-center rounded-lg text-accent hover:bg-accent/10">
          <Icon name="edit" size={16} />
        </button>
      </div>
    </div>
  );
}

const COUNTS = [3, 5, 8] as const;

/**
 * AI writing panel shared by the projects: a brief, how many drafts, optional
 * project-specific options, then the drafts to pick from. Nothing is sent or
 * saved until the admin picks a draft and sends it from the composer.
 */
export function AiDraftsPanel({ generate, options, onUse }: { generate: (brief: string, count: number) => Promise<Draft[]>; options?: ReactNode; onUse: (d: Draft) => void }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [brief, setBrief] = useState('');
  const [count, setCount] = useState<number>(5);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const run = async () => {
    setBusy(true);
    setError(undefined);
    try {
      setDrafts(await generate(brief.trim(), count));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 text-sm text-ink-2">
        <Icon name="assistant" color="accent" />
        <span>{t('nc.aiTitle')}</span>
      </div>
      <AppInput label={t('nc.brief')} placeholder={t('nc.briefHint')} value={brief} onChangeText={setBrief} multiline maxLength={300} />
      {options}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-medium text-ink-2">{t('nc.count')}</span>
        {COUNTS.map((n) => (
          <Chip key={n} label={String(n)} selected={n === count} onPress={() => setCount(n)} />
        ))}
        <div className="flex-1" />
        <AppButton label={t('nc.generate')} icon="assistant" onPress={() => void run()} loading={busy} disabled={!brief.trim()} />
      </div>
      {error ? <ErrorState message={error} onRetry={() => void run()} /> : null}
      {!error && drafts.length === 0 && !busy ? <EmptyState message={t('nc.noDrafts')} icon="assistant" /> : null}
      <div className="grid gap-3 lg:grid-cols-2">
        {drafts.map((d, i) => (
          <DraftCard key={`${i}-${d.title}`} draft={d} onUse={() => onUse(d)} />
        ))}
      </div>
    </div>
  );
}
