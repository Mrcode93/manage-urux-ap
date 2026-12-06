import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { AppInput, Card } from '@/components/ui';

export const TITLE_MAX = 45;
export const BODY_MAX = 160;

export interface Draft {
  title: string;
  body: string;
}

export const EMPTY_DRAFT: Draft = { title: '', body: '' };

export const isDraftReady = (d: Draft) => d.title.trim().length > 0 && d.body.trim().length > 0;

/**
 * Title + body of a push, with the same length limits as before and a live
 * preview of how it reads on a phone. Actions (send, schedule…) are passed in,
 * because each project offers different ones.
 */
export function Composer({ draft, onChange, actions }: { draft: Draft; onChange: (d: Draft) => void; actions: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Card className="gap-4">
      <div className="flex flex-col gap-1">
        <AppInput label={t('notify.title')} value={draft.title} onChangeText={(title) => onChange({ ...draft, title })} maxLength={TITLE_MAX} />
        <p className="text-end text-xs text-ink-3">{t('nc.chars', { count: draft.title.length, max: TITLE_MAX })}</p>
      </div>
      <div className="flex flex-col gap-1">
        <AppInput label={t('notify.body')} value={draft.body} onChangeText={(body) => onChange({ ...draft, body })} multiline maxLength={BODY_MAX} />
        <p className="text-end text-xs text-ink-3">{t('nc.chars', { count: draft.body.length, max: BODY_MAX })}</p>
      </div>
      {isDraftReady(draft) ? (
        <div className="flex items-start gap-3 rounded-2xl bg-surface p-3.5" aria-label="preview">
          <img src="/favicon.png" alt="" className="size-9 rounded-lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{draft.title}</p>
            <p className="line-clamp-3 text-[13px] text-ink-2">{draft.body}</p>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">{actions}</div>
    </Card>
  );
}
