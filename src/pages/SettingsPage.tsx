import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/layout/ProjectScreen';
import { confirmAction, notify } from '@/components/shared/feedback';
import { ProjectMark } from '@/components/shared/ProjectMark';
import { AppButton, Icon, Segmented, Switch, type IconName } from '@/components/ui';
import { PROJECT_IDS, type ProjectId } from '@/features/projects/config';
import { sessionActions, useSessionStore } from '@/features/projects/store/sessionStore';
import { settingsActions, useSettingsStore, type AppearancePreference, type StartTab } from '@/features/settings/store/settingsStore';
import { LANGUAGE_NATIVE_NAMES, SUPPORTED_LANGUAGES, type Language } from '@/i18n/languages';
import { router } from '@/navigation/router';
import { routes } from '@/navigation/routes';
import { queryClient } from '@/services/queryClient';
import { DEFAULT_PALETTE, PALETTE_NAMES, PALETTES } from '@/theme/palettes';
import { useScheme } from '@/theme/palette';

export default function SettingsPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('tabs.settings')} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Accounts />
          <Look />
        </div>
        <div className="flex flex-col gap-6">
          <General />
          <Group title={t('settings.data')}>
            <Row
              icon="refresh"
              title={t('settings.clearCache')}
              subtitle={t('settings.clearCacheDesc')}
              end={
                <AppButton
                  label={t('common.refresh')}
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    queryClient.clear();
                    void queryClient.refetchQueries({ type: 'active' });
                    void notify(t('settings.cleared'));
                  }}
                />
              }
            />
          </Group>
          <Group title={t('about.title')}>
            <div className="flex flex-col gap-2 p-5 text-[13px] leading-6 text-ink-2">
              <p className="font-semibold text-ink">{t('about.tagline')}</p>
              <p>{t('about.privacy1')}</p>
              <p>{t('about.privacy3')}</p>
              <p className="text-ink-3">{t('about.publisher', { year: new Date().getFullYear() })}</p>
            </div>
          </Group>
        </div>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-[13px] font-semibold text-ink-2">{title}</h2>
      <div className="card divide-y divide-line overflow-hidden">{children}</div>
    </section>
  );
}

function Row({ icon, leading, title, subtitle, end }: { icon?: IconName; leading?: ReactNode; title: string; subtitle?: string; end?: ReactNode }) {
  return (
    <div className="flex min-h-16 items-center gap-3 px-4 py-3">
      {leading ??
        (icon ? (
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface text-ink-2">
            <Icon name={icon} size={18} />
          </span>
        ) : null)}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{title}</p>
        {subtitle ? <p className="text-[13px] text-ink-3">{subtitle}</p> : null}
      </div>
      {end}
    </div>
  );
}

function Accounts() {
  const { t } = useTranslation();
  const sessions = useSessionStore((s) => s.sessions);
  const anySession = PROJECT_IDS.some((id) => sessions[id]);

  const signOut = async (project: ProjectId) => {
    const name = t(`projects.${project}`);
    const ok = await confirmAction({ title: t('settings.signOutConfirm', { project: name }), confirmLabel: t('common.signOut'), destructive: true, icon: 'logout' });
    if (ok) await sessionActions.signOut(project);
  };

  const signOutAll = async () => {
    const ok = await confirmAction({ title: t('settings.signOutAll'), message: t('settings.signOutAllConfirm'), confirmLabel: t('common.signOut'), destructive: true, icon: 'logout' });
    if (!ok) return;
    for (const id of PROJECT_IDS) if (sessions[id]) await sessionActions.signOut(id);
  };

  return (
    <Group title={t('settings.accounts')}>
      {PROJECT_IDS.map((id) => (
        <Row
          key={id}
          leading={<ProjectMark project={id} size={36} />}
          title={t(`projects.${id}`)}
          subtitle={sessions[id] ? t('common.signedInAs', { name: sessions[id]?.displayName }) : t('common.notSignedIn')}
          end={
            sessions[id] ? (
              <AppButton label={t('common.signOut')} size="sm" variant="danger" icon="logout" onPress={() => void signOut(id)} />
            ) : (
              <AppButton label={t('common.signIn')} size="sm" icon="lock" onPress={() => router.push(routes.login(id))} />
            )
          }
        />
      ))}
      {anySession ? (
        <div className="flex justify-end px-4 py-3">
          <AppButton label={t('settings.signOutAll')} size="sm" variant="ghost" icon="logout" onPress={() => void signOutAll()} />
        </div>
      ) : null}
    </Group>
  );
}

function Look() {
  const { t } = useTranslation();
  const appearance = useSettingsStore((s) => s.appearance);
  const stored = useSettingsStore((s) => s.palette);
  const privacyMode = useSettingsStore((s) => s.privacyMode);
  const palette = stored in PALETTES ? stored : DEFAULT_PALETTE;
  const scheme = useScheme();

  return (
    <Group title={t('settings.appearance')}>
      <Row
        icon="contrast"
        title={t('settings.appearance')}
        end={
          <Segmented<AppearancePreference>
            value={appearance}
            onChange={settingsActions.setAppearance}
            options={[
              { value: 'system', label: t('settings.system') },
              { value: 'light', label: t('settings.light') },
              { value: 'dark', label: t('settings.dark') },
            ]}
          />
        }
      />
      <div className="flex flex-col gap-3 px-4 py-4">
        <p className="text-sm font-medium text-ink">{t('settings.palette')}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {PALETTE_NAMES.map((name) => {
            const c = PALETTES[name][scheme];
            const selected = name === palette;
            return (
              <button
                key={name}
                type="button"
                onClick={() => settingsActions.setPalette(name)}
                aria-pressed={selected}
                className={`flex flex-col items-start gap-2 rounded-lg border p-3 text-start transition-colors ${selected ? 'border-accent ring-2 ring-accent/20' : 'border-line hover:bg-surface'}`}
              >
                <span className="flex gap-1">
                  <span className="size-5 rounded-full border border-black/10" style={{ background: c.accent }} />
                  <span className="size-5 rounded-full border border-black/10" style={{ background: c.canvas }} />
                  <span className="size-5 rounded-full border border-black/10" style={{ background: c.text }} />
                </span>
                <span className="text-xs font-medium text-ink">{t(`settings.palettes.${name}`)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <Row icon="eyeOff" title={t('settings.privacy')} subtitle={t('settings.privacyDesc')} end={<Switch value={privacyMode} onValueChange={settingsActions.setPrivacyMode} label={t('settings.privacy')} />} />
    </Group>
  );
}

function General() {
  const { t } = useTranslation();
  const language = useSettingsStore((s) => s.language);
  const startTab = useSettingsStore((s) => s.startTab);
  const startLabel = (k: StartTab) => (k === 'index' ? t('settings.home') : t(`projects.${k}`));

  return (
    <Group title={t('settings.preferences')}>
      <Row
        icon="globe"
        title={t('settings.language')}
        end={<Segmented<Language> value={language} onChange={settingsActions.setLanguage} options={SUPPORTED_LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NATIVE_NAMES[l] }))} />}
      />
      <Row
        icon="home"
        title={t('settings.startTab')}
        end={
          <Segmented<StartTab>
            value={startTab}
            onChange={settingsActions.setStartTab}
            options={(['index', ...PROJECT_IDS] as StartTab[]).map((k) => ({ value: k, label: startLabel(k) }))}
          />
        }
      />
    </Group>
  );
}
