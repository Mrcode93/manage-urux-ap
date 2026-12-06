import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FormValues } from '@/components/shared/FormSheet';
import { AppButton, Badge, Card, EmptyState, ErrorState, Icon, ListRow, LoadingState, RowList, SectionTitle, Segmented, StatGrid, StatTile, Switch } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { BANNER_TONES, SITE_RANGES, siteApi, type GaCount, type GoogleReport, type SiteCount, type SiteRange, type SiteSettings, type SiteStats } from '@/features/urux/site';
import { copyText } from '@/components/shared/ListBody';
import type { IconName } from '@/components/ui/Icon';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatDateTime } from '@/utils/format';
import type { Language } from '@/i18n/languages';

const SITE_URL = 'https://urux.dev';
/** Paths and hosts always read left to right, also inside Arabic. */
const ltr = (text: string) => `\u2066${text}\u2069`;

/** The urux.dev website: who visits, what they do, and what is switched on there. */
export default function UruxSiteScreen() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [days, setDays] = useState<SiteRange>(30);
  const [source, setSource] = useState<'google' | 'urux'>('google');
  const stats = useQuery({ queryKey: keys.uruxSiteStats(days), queryFn: () => siteApi.stats(days), refetchInterval: 60_000, enabled: source === 'urux' });
  const google = useQuery({ queryKey: keys.uruxSiteGoogle(days), queryFn: () => siteApi.google(days), refetchInterval: 5 * 60_000, enabled: source === 'google' });
  const settings = useQuery({ queryKey: keys.uruxSiteSettings, queryFn: siteApi.settings });

  const rangeLabel = (d: SiteRange) => (d === 1 ? t('site.today') : t('site.days', { count: d }));

  return (
    <ProjectScreen
      project="urux"
      title={t('site.title')}
      subtitle={t('site.desc')}
      trailing={
        <>
          <Segmented value={String(days)} options={SITE_RANGES.map((d) => ({ value: String(d), label: rangeLabel(d) }))} onChange={(v) => setDays(Number(v) as SiteRange)} />
          <a
            href={SITE_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-background px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface"
          >
            <Icon name="external" size={18} />
            {t('site.open')}
          </a>
        </>
      }
    >
      <Segmented
        className="self-start"
        value={source}
        options={[
          { value: 'google', label: t('site.sourceGoogle') },
          { value: 'urux', label: t('site.sourceUrux') },
        ]}
        onChange={setSource}
      />
      {source === 'google' ? (
        <>
          {google.isLoading ? <LoadingState variant="stats" /> : null}
          {google.error ? <ErrorState message={errorText(google.error)} onRetry={() => void google.refetch()} /> : null}
          {google.data ? <GoogleVisits report={google.data} lang={lang} onRetry={() => void google.refetch()} /> : null}
        </>
      ) : (
        <>
          {stats.isLoading ? <LoadingState variant="stats" /> : null}
          {stats.error ? <ErrorState message={errorText(stats.error)} onRetry={() => void stats.refetch()} /> : null}
          {stats.data ? <Visits stats={stats.data} lang={lang} /> : null}
        </>
      )}

      <SectionTitle>{t('site.control')}</SectionTitle>
      {settings.error ? <ErrorState message={errorText(settings.error)} onRetry={() => void settings.refetch()} /> : null}
      {settings.data ? <Controls settings={settings.data} lang={lang} /> : settings.isLoading ? <LoadingState variant="cards" /> : null}
    </ProjectScreen>
  );
}

function Visits({ stats, lang }: { stats: SiteStats; lang: Language }) {
  const { t } = useTranslation();
  const n = (v: number) => formatCount(v, lang);
  const { totals } = stats;
  const rate = totals.storeViews ? Math.round((totals.orders / totals.storeViews) * 100) : 0;
  const nothing = totals.views === 0 && stats.actions.length === 0;

  return (
    <>
      <StatGrid className="2xl:grid-cols-6 xl:grid-cols-6">
        <StatTile icon="users" label={t('site.visitors')} value={n(totals.visitors)} hint={t('site.visitorsHint')} />
        <StatTile icon="eye" label={t('site.views')} value={n(totals.views)} />
        <StatTile icon="activity" label={t('site.liveNow')} value={n(totals.liveNow)} hint={t('site.liveHint')} />
        <StatTile icon="download" label={t('site.downloads')} value={n(totals.downloads)} />
        <StatTile icon="cart" label={t('site.storeViews')} value={n(totals.storeViews)} />
        <StatTile icon="money" label={t('site.orders')} value={n(totals.orders)} hint={totals.storeViews ? t('site.rate', { rate: n(rate) }) : undefined} />
      </StatGrid>

      {nothing ? (
        <EmptyState icon="chart" message={t('site.empty')} />
      ) : (
        <>
          {stats.series.length > 1 ? <DailyBars series={stats.series} lang={lang} /> : null}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <TopList title={t('site.pages')} icon="file" rows={stats.pages} lang={lang} label={ltr} />
            <TopList title={t('site.refs')} icon="link" rows={stats.refs} lang={lang} label={ltr} empty={t('site.noRefs')} />
            <TopList
              title={t('site.actions')}
              icon="activity"
              rows={stats.actions.map((a) => ({ key: `${t(`site.action.${a.type}`)}${a.label ? ` · ${ltr(a.label)}` : ''}`, count: a.count, visitors: 0 }))}
              lang={lang}
              label={(k) => k}
              empty={t('site.noActions')}
            />
            <div className="flex flex-col gap-4">
              <TopList title={t('site.devices')} icon="device" rows={stats.devices} lang={lang} label={(k) => t(`site.device.${k}`, { defaultValue: k })} />
              <TopList title={t('site.langs')} icon="globe" rows={stats.langs} lang={lang} label={(k) => (k ? t(`site.lang.${k}`, { defaultValue: k }) : '—')} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

const RELEASE_APPS: Record<string, string> = { 'urcash-v2': 'UrCash', 'urcash-resto': 'UrCash Resto' };

const minutes = (seconds: number, lang: Language) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return lang === 'ar' ? `${m}د ${s}ث` : `${m}m ${s}s`;
};

/** The same site as Google Analytics counts it: real visitors, countries and sources. */
function GoogleVisits({ report, lang, onRetry }: { report: GoogleReport; lang: Language; onRetry: () => void }) {
  const { t } = useTranslation();
  if (!report.ready) return <GoogleSetup report={report} onRetry={onRetry} />;
  const n = (v: number) => formatCount(v, lang);
  const { totals } = report;
  const asRows = (rows: GaCount[]): SiteCount[] => rows.map((r) => ({ key: r.key, count: r.count, visitors: r.users ?? 0 }));
  const downloads = report.events.filter((e) => e.name === 'file_download');
  const otherEvents = report.events.filter((e) => e.name !== 'file_download');
  const fileOf = (link: string) => {
    const m = /\/releases\/([^/]+)\/files\/([^/]+)\/([^/]+)/.exec(link);
    if (!m) return ltr(link.replace(/^https?:\/\/(www\.)?/, '').split('?')[0] ?? link);
    const [, app = '', version = '', target = ''] = m;
    return `${RELEASE_APPS[app] ?? app} · ${t(`site.ga.target.${target}`, { defaultValue: target })} · ${ltr(version)}`;
  };

  return (
    <>
      <StatGrid className="2xl:grid-cols-6 xl:grid-cols-6">
        <StatTile icon="users" label={t('site.ga.users')} value={n(totals.users)} hint={t('site.ga.newUsers', { n: n(totals.newUsers) })} />
        <StatTile icon="activity" label={t('site.liveNow')} value={n(totals.liveNow)} hint={t('site.ga.liveHint')} />
        <StatTile icon="refresh" label={t('site.ga.sessions')} value={n(totals.sessions)} />
        <StatTile icon="eye" label={t('site.views')} value={n(totals.views)} />
        <StatTile icon="clock" label={t('site.ga.avgTime')} value={minutes(totals.avgSessionSeconds, lang)} />
        <StatTile icon="star" label={t('site.ga.engaged')} value={`${n(totals.engagementRate)}٪`} hint={t('site.ga.engagedHint')} />
      </StatGrid>
      {report.series.length > 1 ? <DailyBars series={report.series.map((d) => ({ day: d.day, views: d.views, visitors: d.users }))} lang={lang} /> : null}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <TopList title={t('site.ga.countries')} icon="globe" rows={asRows(report.countries)} lang={lang} label={(k) => t(`site.ga.country.${k}`, { defaultValue: k })} />
        <TopList title={t('site.ga.cities')} icon="globe" rows={asRows(report.cities)} lang={lang} label={(k) => (k === '(not set)' ? t('site.ga.unknown') : k)} />
        <TopList title={t('site.refs')} icon="link" rows={asRows(report.sources)} lang={lang} label={(k) => (k === '(direct)' ? t('site.ga.direct') : ltr(k))} />
        <TopList title={t('site.pages')} icon="file" rows={asRows(report.pages)} lang={lang} label={ltr} />
        <TopList
          title={t('site.ga.downloads')}
          icon="download"
          rows={downloads.map((e) => ({ key: e.link ? fileOf(e.link) : t('site.action.download'), count: e.count, visitors: 0 }))}
          lang={lang}
          label={(k) => k}
          empty={t('site.ga.noDownloads')}
        />
        <div className="flex flex-col gap-4">
          <TopList title={t('site.devices')} icon="device" rows={asRows(report.devices)} lang={lang} label={(k) => t(`site.device.${k}`, { defaultValue: k })} />
          {otherEvents.length ? (
            <TopList title={t('site.ga.events')} icon="activity" rows={otherEvents.map((e) => ({ key: t(`site.ga.event.${e.name}`, { defaultValue: e.name }), count: e.count, visitors: 0 }))} lang={lang} label={(k) => k} />
          ) : null}
        </div>
      </div>
    </>
  );
}

/** What to do so the server can read Google Analytics. */
function GoogleSetup({ report, onRetry }: { report: Extract<GoogleReport, { ready: false }>; onRetry: () => void }) {
  const { t } = useTranslation();
  const steps = report.reason === 'NO_ACCOUNT' ? [t('site.ga.setup.account')] : [
    ...(report.reason === 'NO_PROPERTY' ? [t('site.ga.setup.property')] : []),
    t('site.ga.setup.viewer'),
  ];
  return (
    <Card>
      <div className="flex items-center gap-2">
        <Icon name="info" size={18} />
        <span className="font-semibold text-ink">{t(`site.ga.why.${report.reason}`, { defaultValue: report.message ?? report.reason })}</span>
      </div>
      <ol className="list-decimal space-y-1 ps-5 text-sm text-ink-2">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {report.account ? (
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-md bg-muted px-2 py-1 text-[13px] text-ink" dir="ltr">
            {report.account}
          </code>
          <AppButton
            label={t('site.ga.copyEmail')}
            icon="copy"
            variant="secondary"
            size="sm"
            onPress={() => {
              void copyText(report.account ?? '');
              void notify(t('common.copied'));
            }}
          />
        </div>
      ) : null}
      {report.message && report.reason !== 'NO_ACCESS' ? <p className="text-xs text-ink-3" dir="ltr">{report.message}</p> : null}
      <div>
        <AppButton label={t('site.ga.check')} icon="refresh" variant="secondary" size="sm" onPress={onRetry} />
      </div>
    </Card>
  );
}

/** Views per day: one series, so no legend; the hovered day shows views and visitors. */
function DailyBars({ series, lang }: { series: SiteStats['series']; lang: Language }) {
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

function TopList({ title, icon, rows, lang, label, empty }: { title: string; icon: IconName; rows: SiteCount[]; lang: Language; label: (key: string) => string; empty?: string }) {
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

function Controls({ settings, lang }: { settings: SiteSettings; lang: Language }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [editing, setEditing] = useState<'banner' | 'store'>();
  const [busy, setBusy] = useState(false);
  const { banner, store } = settings;

  const save = async (input: Parameters<typeof siteApi.save>[0]) => {
    const next = await siteApi.save(input);
    queryClient.setQueryData(keys.uruxSiteSettings, next);
    void notify(t('site.saved'));
  };
  const quick = async (input: Parameters<typeof siteApi.save>[0], confirm?: { title: string; message: string; label: string; destructive?: boolean }) => {
    if (confirm && !(await confirmAction({ title: confirm.title, message: confirm.message, confirmLabel: confirm.label, destructive: confirm.destructive }))) return;
    setBusy(true);
    try {
      await save(input);
    } catch (e) {
      void notify(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const text = (v: { ar: string; en: string }) => (lang === 'en' && v.en) || v.ar || v.en;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card>
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold text-ink">{t('site.banner')}</span>
          <Switch
            value={banner.on}
            disabled={busy || (!banner.text.ar && !banner.text.en)}
            label={t('site.bannerOn')}
            onValueChange={(on) => void quick({ banner: { on } })}
          />
        </div>
        <p className="text-sm text-ink-2">{banner.text.ar || banner.text.en ? text(banner.text) : t('site.bannerNone')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Badge label={banner.on ? t('site.shown') : t('site.hidden')} tone={banner.on ? 'success' : 'neutral'} />
          <Badge label={t(`site.tone.${banner.tone}`)} />
          {banner.link ? <span className="text-xs text-ink-3">{ltr(banner.link)}</span> : null}
          <span className="flex-1" />
          <AppButton label={t('site.edit')} icon="edit" variant="secondary" size="sm" onPress={() => setEditing('banner')} />
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold text-ink">{t('site.store')}</span>
          <Switch
            value={store.open}
            disabled={busy}
            label={t('site.storeOpen')}
            onValueChange={(open) =>
              void quick(
                { store: { open } },
                open ? undefined : { title: t('site.closeStore'), message: t('site.closeStoreConfirm'), label: t('site.closeStore'), destructive: true },
              )
            }
          />
        </div>
        <p className="text-sm text-ink-2">{store.open ? t('site.storeIsOpen') : text(store.message) || t('site.storeClosedDefault')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Badge label={store.open ? t('site.open_') : t('site.closed')} tone={store.open ? 'success' : 'warning'} />
          <span className="flex-1" />
          <AppButton label={t('site.editMessage')} icon="edit" variant="secondary" size="sm" onPress={() => setEditing('store')} />
        </div>
      </Card>

      {settings.updatedAt ? (
        <p className="text-xs text-ink-3 lg:col-span-2">{t('site.updated', { when: formatDateTime(settings.updatedAt, lang), who: settings.updatedBy || '—' })}</p>
      ) : null}

      <FormSheet
        visible={editing === 'banner'}
        title={t('site.banner')}
        fields={[
          { key: 'on', label: t('site.bannerOn'), kind: 'switch' },
          { key: 'ar', label: t('site.textAr'), kind: 'multiline', placeholder: t('site.bannerExample') },
          { key: 'en', label: t('site.textEn'), kind: 'multiline' },
          { key: 'link', label: t('site.link'), kind: 'text', hint: t('site.linkHint'), placeholder: '/store' },
          { key: 'tone', label: t('site.toneLabel'), kind: 'select', options: BANNER_TONES.map((v) => ({ value: v, label: t(`site.tone.${v}`) })) },
        ]}
        initial={{ on: banner.on, ar: banner.text.ar, en: banner.text.en, link: banner.link, tone: banner.tone }}
        submitLabel={t('common.save')}
        onSubmit={(v: FormValues) =>
          save({ banner: { on: fv.bool(v.on), text: { ar: fv.str(v.ar), en: fv.str(v.en) }, link: fv.str(v.link), tone: fv.str(v.tone) as SiteSettings['banner']['tone'] } })
        }
        onClose={() => setEditing(undefined)}
        intro={<p className="text-sm text-ink-2">{t('site.bannerIntro')}</p>}
      />
      <FormSheet
        visible={editing === 'store'}
        title={t('site.store')}
        fields={[
          { key: 'open', label: t('site.storeOpen'), kind: 'switch' },
          { key: 'ar', label: t('site.messageAr'), kind: 'multiline', placeholder: t('site.storeClosedDefault') },
          { key: 'en', label: t('site.messageEn'), kind: 'multiline' },
        ]}
        initial={{ open: store.open, ar: store.message.ar, en: store.message.en }}
        submitLabel={t('common.save')}
        onSubmit={(v: FormValues) => save({ store: { open: fv.bool(v.open), message: { ar: fv.str(v.ar), en: fv.str(v.en) } } })}
        onClose={() => setEditing(undefined)}
        intro={<p className="text-sm text-ink-2">{t('site.storeIntro')}</p>}
      />
    </div>
  );
}
