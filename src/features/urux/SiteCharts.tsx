import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import { Card, ListRow, RowList, SectionTitle } from '@/components/ui';
import type { IconName } from '@/components/ui/Icon';
import type { SiteCount, SiteStats } from '@/features/urux/site';
import type { Language } from '@/i18n/languages';
import { formatCount } from '@/utils/format';

/** Paths and hosts always read left to right, also inside Arabic. */
export const ltr = (text: string) => `\u2066${text}\u2069`;

export const minutes = (seconds: number, lang: Language) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return lang === 'ar' ? `${m}د ${s}ث` : `${m}m ${s}s`;
};

const RELEASE_APPS: Record<string, string> = { 'urcash-v2': 'UrCash', 'urcash-resto': 'UrCash Resto' };

/** «UrCash · Windows · 0.1.0» from a release download link; any other link as its address. */
export function downloadLabel(link: string, t: TFunction): string {
  const m = /\/releases\/([^/]+)\/files\/([^/]+)\/([^/]+)/.exec(link);
  if (!m) return ltr(link.replace(/^https?:\/\/(www\.)?/, '').split('?')[0] ?? link);
  const [, app = '', version = '', target = ''] = m;
  return `${RELEASE_APPS[app] ?? app} · ${t(`site.ga.target.${target}`, { defaultValue: target })} · ${ltr(version)}`;
}

/** Views per day: one series, so no legend; the hovered day shows views and visitors. */
export function DailyBars({ series, lang }: { series: SiteStats['series']; lang: Language }) {
  const { t } = useTranslation();
  const [hover, setHover] = useState<number>();
  const max = Math.max(1, ...series.map((d) => d.views));
  const shown = hover === undefined ? undefined : series[hover];
  const day = (iso: string) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-IQ-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-ink-2">{t('site.perDay')}</span>
        <span className="text-xs text-ink-3" aria-live="polite">
          {shown ? `${day(shown.day)} · ${t('site.viewsN', { count: shown.views, n: formatCount(shown.views, lang) })} · ${t('site.visitorsN', { count: shown.visitors, n: formatCount(shown.visitors, lang) })}` : t('site.maxDay', { n: formatCount(max, lang) })}
        </span>
      </div>
      <div className="relative h-40 border-b border-line" dir="ltr" onMouseLeave={() => setHover(undefined)}>
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line" />
        <div className="flex h-full items-end gap-[2px]">
          {series.map((d, i) => (
            <div
              key={d.day}
              className="flex h-full min-w-0 flex-1 items-end"
              onMouseEnter={() => setHover(i)}
              role="img"
              aria-label={`${day(d.day)}: ${d.views}`}
            >
              <div
                className={`w-full rounded-t-[4px] transition-colors ${hover === i ? 'bg-accent' : 'bg-accent/70'}`}
                style={{ height: d.views ? `${Math.max(2, (d.views / max) * 100)}%` : 0 }}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="flex justify-between text-[11px] text-ink-3" dir="ltr">
        <span>{day(series[0]?.day ?? '')}</span>
        <span>{day(series.at(-1)?.day ?? '')}</span>
      </div>
    </Card>
  );
}

export function TopList({ title, icon, rows, lang, label, empty }: { title: string; icon: IconName; rows: SiteCount[]; lang: Language; label: (key: string) => string; empty?: string }) {
  const { t } = useTranslation();
  const total = rows.reduce((s, r) => s + r.count, 0) || 1;
  return (
    <div className="flex flex-col gap-2">
      <SectionTitle>{title}</SectionTitle>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-3">{empty ?? t('site.none')}</p>
      ) : (
        <RowList>
          {rows.map((r) => (
            <ListRow
              key={r.key || '—'}
              icon={icon}
              title={label(r.key)}
              subtitle={r.visitors ? t('site.visitorsN', { count: r.visitors, n: formatCount(r.visitors, lang) }) : undefined}
              trailing={
                <span className="flex items-center gap-2 text-sm text-ink">
                  <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:inline-block" aria-hidden>
                    <span className="block h-full rounded-full bg-accent/70" style={{ width: `${Math.round((r.count / total) * 100)}%` }} />
                  </span>
                  {formatCount(r.count, lang)}
                </span>
              }
            />
          ))}
        </RowList>
      )}
    </div>
  );
}
