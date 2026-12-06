import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

import { ProjectMark } from '@/components/shared/ProjectMark';
import { Icon, IconButton } from '@/components/ui';
import { StatsToggle } from '@/features/overview/StatsToggle';
import { PROJECT_IDS, isProjectId, type ProjectId } from '@/features/projects/config';
import { useSessionStore } from '@/features/projects/store/sessionStore';
import { settingsActions, useSettingsStore } from '@/features/settings/store/settingsStore';
import { projectNav, type NavSection } from '@/navigation/nav';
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

const inSection = (section: NavSection, pathname: string) => section.items.some((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));

/** No sidebar: one slim bar on top with the app switcher and the open app's pages beside it. */
export function AppShell() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-background/90 backdrop-blur-md">
        <TopBar pathname={pathname} />
      </header>
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-16 pt-6 sm:px-8">
        <Outlet />
      </main>
    </div>
  );
}

function TopBar({ pathname }: { pathname: string }) {
  const { t } = useTranslation();
  const language = useSettingsStore((s) => s.language);
  const privacy = useSettingsStore((s) => s.privacyMode);
  const scheme = useScheme();

  return (
    <div className="mx-auto flex h-12 w-full max-w-[1400px] items-center gap-2 px-4 sm:px-6">
      <Link to={routes.home} className="flex shrink-0 items-center gap-2" aria-label="Cockpit">
        <img src="/favicon.png" alt="" className="size-7 rounded-[8px]" />
        <span className="hidden text-sm font-bold tracking-wide text-ink xl:inline">COCKPIT</span>
      </Link>
      <span className="mx-1 h-5 w-px bg-line" aria-hidden />
      <AppSwitcher pathname={pathname} />
      <ProjectTabs pathname={pathname} />
      <span className="flex-1" />
      <StatsToggle />
      <IconButton icon="lock" label={t('settings.privacy')} active={privacy} onPress={() => settingsActions.setPrivacyMode(!privacy)} />
      <IconButton icon="contrast" label={t('settings.appearance')} onPress={() => settingsActions.setAppearance(scheme === 'dark' ? 'light' : 'dark')} />
      <button
        type="button"
        onClick={() => settingsActions.setLanguage(language === 'ar' ? 'en' : 'ar')}
        className="inline-flex h-9 items-center rounded-lg border border-line px-2.5 text-[13px] font-semibold text-ink-2 hover:bg-surface hover:text-ink"
      >
        {language === 'ar' ? 'EN' : 'ع'}
      </button>
      <NavLink
        to={routes.settings}
        aria-label={t('tabs.settings')}
        title={t('tabs.settings')}
        className={({ isActive }) =>
          `inline-flex size-9 items-center justify-center rounded-lg border border-line transition-colors ${isActive ? 'bg-accent/10 text-accent' : 'text-ink-2 hover:bg-surface hover:text-ink'}`
        }
      >
        <Icon name="tune" size={18} />
      </NavLink>
    </div>
  );
}

/** The open app, with an arrow: press it to switch to another app (or back to the home page). */
function AppSwitcher({ pathname }: { pathname: string }) {
  const { t } = useTranslation();
  const current = projectOf(pathname);
  const sessions = useSessionStore((s) => s.sessions);
  const onHome = pathname === routes.home;
  const onSettings = pathname.startsWith('/settings');

  return (
    <Menu
      label={t('nav.switchApp')}
      button={(open) => (
        <span className={`flex h-9 items-center gap-2 rounded-lg border px-2.5 transition-colors ${open ? 'border-accent/50 bg-accent/5' : 'border-line hover:bg-surface'}`}>
          {current ? (
            <ProjectMark project={current} size={22} />
          ) : (
            <span className="inline-flex size-6 items-center justify-center rounded-md bg-accent/10 text-accent">
              <Icon name={onSettings ? 'tune' : 'home'} size={15} />
            </span>
          )}
          <span className="max-w-40 truncate text-sm font-semibold text-ink">{current ? t(`projects.${current}`) : onSettings ? t('tabs.settings') : t('home.greeting')}</span>
          {current ? <span className={`size-2 rounded-full ${sessions[current] ? 'bg-success' : 'bg-line-strong'}`} /> : null}
          <Icon name="chevronDown" size={16} color="textTertiary" className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      )}
    >
      {(close) => (
        <div className="flex w-72 flex-col gap-0.5 p-1.5">
          <MenuLink to={routes.home} onPick={close} active={onHome}>
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-accent/10 text-accent">
              <Icon name="home" size={17} />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold text-ink">{t('home.greeting')}</span>
              <span className="block text-xs text-ink-3">{t('home.subtitle')}</span>
            </span>
          </MenuLink>
          <p className="px-3 pb-1 pt-2 text-[11px] font-semibold text-ink-3">{t('settings.accounts')}</p>
          {PROJECT_IDS.map((id) => (
            <MenuLink key={id} to={routes.project(id)} onPick={close} active={current === id}>
              <ProjectMark project={id} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">{t(`projects.${id}`)}</span>
                <span className="block truncate text-xs text-ink-3">{sessions[id] ? t('common.signedInAs', { name: sessions[id]?.displayName ?? '' }) : t('common.notSignedIn')}</span>
              </span>
              <span className={`size-2 rounded-full ${sessions[id] ? 'bg-success' : 'bg-line-strong'}`} />
            </MenuLink>
          ))}
        </div>
      )}
    </Menu>
  );
}

/** The open app's pages: its front page, then one menu per area. */
function ProjectTabs({ pathname }: { pathname: string }) {
  const { t } = useTranslation();
  const project = projectOf(pathname);
  const signedIn = useSessionStore((s) => (project ? !!s.sessions[project] : false));
  const sections = useMemo(() => (project ? projectNav(project, t) : []), [project, t]);
  if (!project || !signedIn || pathname.startsWith('/login')) return null;
  const root = routes.project(project);

  return (
    <nav className="no-scrollbar flex min-w-0 items-center gap-0.5 overflow-x-auto" aria-label={t(`projects.${project}`)}>
      <Link
        to={root}
        className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] transition-colors ${pathname === root ? 'bg-accent/10 font-semibold text-accent' : 'font-medium text-ink-2 hover:bg-surface hover:text-ink'}`}
      >
        <Icon name="grid" size={15} />
        <span className="hidden lg:inline">{t('nav.overview')}</span>
      </Link>
      {sections.map((section) => {
        const active = inSection(section, pathname);
        return (
          <Menu
            key={section.title}
            label={section.title}
            button={(open) => (
              <span
                className={`flex h-8 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[13px] transition-colors ${active ? 'bg-accent/10 font-semibold text-accent' : open ? 'bg-surface text-ink' : 'font-medium text-ink-2 hover:bg-surface hover:text-ink'}`}
              >
                {section.title}
                <Icon name="chevronDown" size={14} className={`opacity-60 transition-transform ${open ? 'rotate-180' : ''}`} />
              </span>
            )}
          >
            {(close) => (
              <div className="flex w-80 flex-col gap-0.5 p-1.5">
                {section.items.map((item) => (
                  <MenuLink key={item.href} to={item.href} onPick={close} active={pathname === item.href || pathname.startsWith(`${item.href}/`)}>
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <Icon name={item.icon} size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{item.title}</span>
                      <span className="block truncate text-xs text-ink-3">{item.subtitle}</span>
                    </span>
                  </MenuLink>
                ))}
              </div>
            )}
          </Menu>
        );
      })}
    </nav>
  );
}

function MenuLink({ to, active, onPick, children }: { to: string; active?: boolean; onPick: () => void; children: ReactNode }) {
  return (
    <Link to={to} onClick={onPick} role="menuitem" className={`flex items-center gap-3 rounded-lg px-2.5 py-2 transition-colors ${active ? 'bg-accent/10' : 'hover:bg-surface'}`}>
      {children}
    </Link>
  );
}

/**
 * A button that opens a panel under it. Closes on a pick, a click outside, Escape and navigation.
 * The panel is fixed to the viewport so the scrolling tab row can't clip it.
 */
function Menu({ label, button, children }: { label: string; button: (open: boolean) => ReactNode; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState({ top: 0, start: 0 });
  const ref = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!ref.current?.contains(target) && !panel.current?.contains(target)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const away = () => setOpen(false);
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', key);
    window.addEventListener('resize', away);
    window.addEventListener('scroll', away, true);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', key);
      window.removeEventListener('resize', away);
      window.removeEventListener('scroll', away, true);
    };
  }, [open]);

  const toggle = () => {
    const r = ref.current?.getBoundingClientRect();
    if (r) {
      const rtl = document.documentElement.dir === 'rtl';
      setPlace({ top: r.bottom + 6, start: rtl ? window.innerWidth - r.right : r.left });
    }
    setOpen((o) => !o);
  };

  return (
    <>
      <button ref={ref} type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={label} className="shrink-0 rounded-xl">
        {button(open)}
      </button>
      {open ? (
        <div
          ref={panel}
          role="menu"
          className="animate-fade card fixed z-40 max-h-[70vh] overflow-y-auto shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)]"
          style={{ top: place.top, insetInlineStart: Math.max(8, place.start) }}
        >
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </>
  );
}
