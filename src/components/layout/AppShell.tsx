import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

import { ProjectMark } from '@/components/shared/ProjectMark';
import { Icon, IconButton, type IconName } from '@/components/ui';
import { StatsToggle } from '@/features/overview/StatsToggle';
import { PROJECT_IDS, isProjectId, type ProjectId } from '@/features/projects/config';
import { useSessionStore } from '@/features/projects/store/sessionStore';
import { settingsActions, useSettingsStore } from '@/features/settings/store/settingsStore';
import { projectNav, type NavItem } from '@/navigation/nav';
import { routes } from '@/navigation/routes';
import { useScheme } from '@/theme/palette';

/** The project a path belongs to (`/urux/codes` → urux). */
function projectOf(pathname: string): ProjectId | undefined {
  const first = pathname.split('/')[1];
  if (isProjectId(first)) return first;
  if (first === 'login') {
    const second = pathname.split('/')[2];
    return isProjectId(second) ? second : undefined;
  }
  return undefined;
}

export function AppShell() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex min-h-full">
      {/* Fixed sidebar on wide screens, a drawer on narrow ones. */}
      <div className={`fixed inset-y-0 start-0 z-30 w-72 transition-transform ${menuOpen ? '' : 'max-lg:ltr:-translate-x-full max-lg:rtl:translate-x-full'}`}>
        <Sidebar pathname={pathname} />
      </div>
      {menuOpen ? <div className="animate-fade fixed inset-0 z-20 bg-black/30 lg:hidden" onClick={() => setMenuOpen(false)} /> : null}

      <div className="flex min-w-0 flex-1 flex-col lg:ps-72">
        <Topbar pathname={pathname} onMenu={() => setMenuOpen(true)} />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-16 pt-6 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Sidebar({ pathname }: { pathname: string }) {
  const { t } = useTranslation();
  const current = projectOf(pathname);
  const sessions = useSessionStore((s) => s.sessions);

  return (
    <nav className="scrollbar-thin flex h-full flex-col overflow-y-auto border-e border-line bg-background">
      <Link to={routes.home} className="flex items-center gap-3 px-5 pb-4 pt-5">
        <img src="/favicon.png" alt="" className="size-9 rounded-[10px]" />
        <div className="leading-tight">
          <p className="text-[15px] font-bold tracking-wide text-ink">COCKPIT</p>
          <p className="text-xs text-ink-3">{t('about.tagline')}</p>
        </div>
      </Link>

      <div className="flex flex-col gap-0.5 px-3">
        <SideLink to={routes.home} icon="home" label={t('home.greeting')} end />
      </div>

      <p className="px-6 pb-2 pt-6 text-[11px] font-semibold uppercase tracking-wider text-ink-3">{t('settings.accounts')}</p>
      <div className="flex flex-col gap-1 px-3">
        {PROJECT_IDS.map((id) => (
          <ProjectGroup key={id} project={id} open={current === id} signedIn={!!sessions[id]} pathname={pathname} />
        ))}
      </div>

      <div className="mt-auto flex flex-col gap-0.5 border-t border-line px-3 py-3">
        <SideLink to={routes.settings} icon="tune" label={t('tabs.settings')} />
      </div>
    </nav>
  );
}

function SideLink({ to, icon, label, end }: { to: string; icon: IconName; label: string; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors ${isActive ? 'bg-accent/10 font-semibold text-accent' : 'font-medium text-ink-2 hover:bg-surface hover:text-ink'}`
      }
    >
      <Icon name={icon} size={18} />
      <span className="truncate">{label}</span>
    </NavLink>
  );
}

function ProjectGroup({ project, open, signedIn, pathname }: { project: ProjectId; open: boolean; signedIn: boolean; pathname: string }) {
  const { t } = useTranslation();
  const sections = useMemo(() => projectNav(project, t), [project, t]);
  const onRoot = pathname === `/${project}`;
  return (
    <div className={`rounded-xl ${open ? 'bg-canvas pb-2' : ''}`}>
      <Link
        to={routes.project(project)}
        className={`flex h-11 items-center gap-3 rounded-xl px-3 transition-colors ${onRoot ? 'bg-accent/10' : 'hover:bg-surface'}`}
      >
        <ProjectMark project={project} size={26} />
        <span className={`flex-1 truncate text-sm ${open ? 'font-semibold text-ink' : 'font-medium text-ink-2'}`}>{t(`projects.${project}`)}</span>
        <span className={`size-2 rounded-full ${signedIn ? 'bg-success' : 'bg-line-strong'}`} title={signedIn ? t('common.active') : t('common.notSignedIn')} />
        <Icon name="chevronDown" size={14} color="textTertiary" className={`transition-transform ${open ? '' : 'ltr:-rotate-90 rtl:rotate-90'}`} />
      </Link>
      {open && signedIn ? (
        <div className="mt-1 flex flex-col gap-3 ps-3">
          {sections.map((s) => (
            <div key={s.title} className="flex flex-col gap-0.5">
              <p className="px-3 pb-1 pt-1 text-[11px] font-semibold text-ink-3">{s.title}</p>
              {s.items.map((item) => (
                <SideLink key={item.href} to={item.href} icon={item.icon} label={item.title} />
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Breadcrumb for the current page: project › page. */
function useCrumbs(pathname: string): { project?: ProjectId; item?: NavItem } {
  const { t } = useTranslation();
  const project = projectOf(pathname);
  if (!project || pathname.startsWith('/login')) return { project };
  const item = projectNav(project, t)
    .flatMap((s) => s.items)
    .find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  return { project, item };
}

function Topbar({ pathname, onMenu }: { pathname: string; onMenu: () => void }) {
  const { t } = useTranslation();
  const { project, item } = useCrumbs(pathname);
  const language = useSettingsStore((s) => s.language);
  const privacy = useSettingsStore((s) => s.privacyMode);
  const scheme = useScheme();

  return (
    <div className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-line bg-background/85 px-4 backdrop-blur-md sm:px-8">
      <IconButton icon="more" label="Menu" onPress={onMenu} className="lg:hidden" />
      <div className="flex min-w-0 flex-1 items-center gap-2 text-sm">
        {project ? (
          <>
            <Link to={routes.project(project)} className="flex items-center gap-2 font-medium text-ink-2 hover:text-ink">
              <ProjectMark project={project} size={20} />
              {t(`projects.${project}`)}
            </Link>
            {item ? (
              <>
                <Icon name="chevronForward" size={14} color="textTertiary" />
                <span className="truncate font-semibold text-ink">{item.title}</span>
              </>
            ) : null}
          </>
        ) : (
          <span className="font-semibold text-ink">{pathname.startsWith('/settings') ? t('tabs.settings') : t('home.greeting')}</span>
        )}
      </div>
      <StatsToggle />
      <IconButton icon="lock" label={t('settings.privacy')} active={privacy} onPress={() => settingsActions.setPrivacyMode(!privacy)} />
      <IconButton icon="contrast" label={t('settings.appearance')} onPress={() => settingsActions.setAppearance(scheme === 'dark' ? 'light' : 'dark')} />
      <button
        type="button"
        onClick={() => settingsActions.setLanguage(language === 'ar' ? 'en' : 'ar')}
        className="inline-flex h-9 items-center rounded-lg border border-line px-3 text-[13px] font-semibold text-ink-2 hover:bg-surface hover:text-ink"
      >
        {language === 'ar' ? 'EN' : 'ع'}
      </button>
    </div>
  );
}
