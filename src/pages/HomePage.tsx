import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PageHeader } from '@/components/layout/ProjectScreen';
import { useErrorText } from '@/components/shared/feedback';
import { ProjectMark } from '@/components/shared/ProjectMark';
import { AppButton, ErrorState, Icon, LoadingState, Segmented, StatGrid, StatTile } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { ProjectStats } from '@/features/overview/ProjectStats';
import { toggleStats, useStatsVisibility } from '@/features/overview/StatsToggle';
import { PROJECT_IDS, type ProjectId } from '@/features/projects/config';
import { useProjectSession } from '@/features/projects/store/sessionStore';
import { DailyBars, TopList, ltr, minutes } from '@/features/urux/SiteCharts';
import { siteApi, type GoogleReport, type SiteRange, type SiteStats } from '@/features/urux/site';
import { storeApi } from '@/features/urux/store';
import { useLanguage } from '@/hooks/useDirection';
import type { Language } from '@/i18n/languages';
import { router } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { queryClient } from '@/services/queryClient';
import { formatCount, formatMoney } from '@/utils/format';

const HOME_RANGES = [1, 7, 30] as const satisfies readonly SiteRange[];

/** The main page: the numbers that matter from every app, the urux.dev website first. */
export default function HomePage() {
  const { t } = useTranslation();
  const shown = useStatsVisibility((s) => s.shown);
  const [days, setDays] = useState<SiteRange>(7);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('home.greeting')}
        subtitle={t('home.subtitle')}
        trailing={
          shown ? (
            <>
              <Segmented
                value={String(days)}
                options={HOME_RANGES.map((d) => ({ value: String(d), label: d === 1 ? t('site.today') : t('site.days', { count: d }) }))}
                onChange={(v) => setDays(Number(v) as SiteRange)}
              />
              <AppButton label={t('common.refresh')} icon="refresh" variant="secondary" onPress={() => void queryClient.refetchQueries({ type: 'active' })} />
            </>
          ) : undefined
        }
      />
      {shown ? (
        <>
          <WebsiteSection days={days} />
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold text-ink">{t('home.apps')}</h2>
            <div className="grid gap-4 xl:grid-cols-3">
              {PROJECT_IDS.map((id) => (
                <ProjectCard key={id} project={id} />
              ))}
            </div>
          </section>
        </>
      ) : (
        <button
          type="button"
          onClick={toggleStats}
          className="flex h-48 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-sm font-medium text-ink-3 hover:bg-surface hover:text-ink-2"
        >
          <Icon name="eye" size={22} />
          {t('home.showStats')}
        </button>
      )}
    </div>
  );
}

/** urux.dev: Google Analytics when it is linked, the site's own counter until then. */
function WebsiteSection({ days }: { days: SiteRange }) {
  const { t } = useTranslation();
  const session = useProjectSession('urux');

  return (
    <section className="card flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
          <Icon name="globe" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-ink">{t('home.website')}</h2>
          <p className="text-[13px] text-ink-3">{t('home.websiteDesc')}</p>
        </div>
        {session ? (
          <Link to={routes.uruxSite} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-semibold text-ink-2 hover:bg-surface hover:text-ink">
            {t('home.details')}
            <Icon name="chevronForward" size={15} />
          </Link>
        ) : null}
      </div>
      {session ? <WebsiteNumbers days={days} /> : <AppButton label={t('common.signIn')} icon="lock" variant="secondary" onPress={() => router.push(routes.login('urux'))} className="self-start" />}
    </section>
  );
}

function WebsiteNumbers({ days }: { days: SiteRange }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const google = useQuery({ queryKey: keys.uruxSiteGoogle(days), queryFn: () => siteApi.google(days), refetchInterval: 5 * 60_000 });
  // Our own counter: downloads and store orders always, and everything when GA isn't linked yet.
  const counter = useQuery({ queryKey: keys.uruxSiteStats(days), queryFn: () => siteApi.stats(days), refetchInterval: 60_000 });
  const store = useQuery({ queryKey: keys.uruxStoreStats, queryFn: storeApi.stats });

  if (google.isLoading || counter.isLoading) return <LoadingState variant="stats" rows={0} />;
  if (google.error && counter.error) return <ErrorState message={errorText(google.error)} onRetry={() => void google.refetch()} />;
  const n = (v: number | undefined) => formatCount(v, lang);
  const monthRevenue = store.data?.month.reduce((sum, r) => sum + r.revenue, 0);
  const ga = google.data?.ready ? google.data : null;

  return (
    <>
      {ga ? <GoogleTiles report={ga} counter={counter.data} lang={lang} /> : <CounterTiles stats={counter.data} lang={lang} />}
      <StatGrid className="xl:grid-cols-4 2xl:grid-cols-4">
        <StatTile icon="download" label={t('home.urcashDownloads')} value={n(urcashDownloads(counter.data))} />
        <StatTile icon="cart" label={t('site.storeViews')} value={n(counter.data?.totals.storeViews)} />
        <StatTile icon="money" label={t('site.orders')} value={n(counter.data?.totals.orders)} />
        <StatTile icon="chart" label={t('shop.month')} value={formatMoney(monthRevenue, t('common.iqd'), lang)} />
      </StatGrid>
      {ga ? (
        <>
          {ga.series.length > 1 ? <DailyBars series={ga.series.map((d) => ({ day: d.day, views: d.views, visitors: d.users }))} lang={lang} /> : null}
          <div className="grid items-start gap-4 lg:grid-cols-3">
            <TopList title={t('site.ga.countries')} icon="globe" rows={ga.countries.slice(0, 5).map((r) => ({ ...r, visitors: 0 }))} lang={lang} label={(k) => t(`site.ga.country.${k}`, { defaultValue: k })} />
            <TopList title={t('site.refs')} icon="link" rows={ga.sources.slice(0, 5).map((r) => ({ ...r, visitors: 0 }))} lang={lang} label={(k) => (k === '(direct)' ? t('site.ga.direct') : ltr(k))} />
            <TopList title={t('site.pages')} icon="file" rows={ga.pages.slice(0, 5).map((r) => ({ key: r.key, count: r.count, visitors: 0 }))} lang={lang} label={ltr} />
          </div>
        </>
      ) : (
        <>
          {counter.data && counter.data.series.length > 1 ? <DailyBars series={counter.data.series} lang={lang} /> : null}
          {google.data && !google.data.ready ? (
            <Link to={routes.uruxSite} className="flex items-center gap-2 rounded-lg bg-warning/10 px-3 py-2 text-[13px] text-ink-2 hover:bg-warning/15">
              <Icon name="info" size={16} />
              {t('home.gaNotLinked')}
            </Link>
          ) : null}
        </>
      )}
    </>
  );
}

/** Downloads of UrCash from our counter (the site names them "UrCash …"). */
const urcashDownloads = (stats?: SiteStats) =>
  stats?.actions.filter((a) => a.type === 'download' && /urcash/i.test(a.label)).reduce((s, a) => s + a.count, 0);

function GoogleTiles({ report, counter, lang }: { report: Extract<GoogleReport, { ready: true }>; counter?: SiteStats; lang: Language }) {
  const { t } = useTranslation();
  const n = (v: number) => formatCount(v, lang);
  const { totals } = report;
  return (
    <StatGrid className="xl:grid-cols-5 2xl:grid-cols-5">
      <StatTile icon="users" label={t('site.ga.users')} value={n(totals.users)} hint={t('site.ga.newUsers', { n: n(totals.newUsers) })} />
      <StatTile icon="activity" label={t('site.liveNow')} value={n(Math.max(totals.liveNow, counter?.totals.liveNow ?? 0))} hint={t('site.liveHint')} />
      <StatTile icon="refresh" label={t('site.ga.sessions')} value={n(totals.sessions)} />
      <StatTile icon="eye" label={t('site.views')} value={n(totals.views)} />
      <StatTile icon="clock" label={t('site.ga.avgTime')} value={minutes(totals.avgSessionSeconds, lang)} />
    </StatGrid>
  );
}

function CounterTiles({ stats, lang }: { stats?: SiteStats; lang: Language }) {
  const { t } = useTranslation();
  const n = (v: number | undefined) => formatCount(v, lang);
  return (
    <StatGrid className="xl:grid-cols-3 2xl:grid-cols-3">
      <StatTile icon="users" label={t('site.visitors')} value={n(stats?.totals.visitors)} hint={t('site.visitorsHint')} />
      <StatTile icon="activity" label={t('site.liveNow')} value={n(stats?.totals.liveNow)} hint={t('site.liveHint')} />
      <StatTile icon="eye" label={t('site.views')} value={n(stats?.totals.views)} />
    </StatGrid>
  );
}

function ProjectCard({ project }: { project: ProjectId }) {
  const { t } = useTranslation();
  const session = useProjectSession(project);
  return (
    <section className="card flex flex-col gap-4 p-5">
      <Link to={routes.project(project)} className="group flex items-center gap-3">
        <ProjectMark project={project} size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] font-semibold text-ink">{t(`projects.${project}`)}</h3>
          <p className="truncate text-[13px] text-ink-2">{session ? t('common.signedInAs', { name: session.displayName }) : t('common.notSignedIn')}</p>
        </div>
        <Icon name="chevronForward" size={18} color="textTertiary" className="transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
      </Link>
      {session ? <ProjectStats project={project} compact /> : <AppButton label={t('common.signIn')} variant="secondary" icon="lock" onPress={() => router.push(routes.login(project))} />}
    </section>
  );
}
