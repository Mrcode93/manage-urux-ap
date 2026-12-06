import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_LANGUAGE, type Language } from '@/i18n/languages';
import type { ProjectId } from '@/features/projects/config';
import { DEFAULT_PALETTE, type PaletteName } from '@/theme/palettes';

export type AppearancePreference = 'system' | 'light' | 'dark';
/** `classic`: full-width bar with labels · `floating`: dark floating pill bar. */
export type TabBarStyle = 'classic' | 'floating';
/** Tab the app opens on. */
export type StartTab = 'index' | ProjectId;

interface SettingsState {
  language: Language;
  appearance: AppearancePreference;
  /** Colour palette picked in Settings. */
  palette: PaletteName;
  tabBarStyle: TabBarStyle;
  /** Ask for Face ID / the device passcode when the app opens or comes back. */
  appLock: boolean;
  /** Mask money and counts everywhere (••••). */
  privacyMode: boolean;
  /** Push alerts per project; off = this phone is unregistered from that backend. */
  pushProjects: Record<ProjectId, boolean>;
  startTab: StartTab;
  /** The admin turned push alerts on; the token is re-registered on every launch. */
  pushEnabled: boolean;
  hydrated: boolean;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (): SettingsState => ({ language: DEFAULT_LANGUAGE, appearance: 'system', palette: DEFAULT_PALETTE, tabBarStyle: 'classic', appLock: false, privacyMode: false, pushProjects: { dnanir: true, urfit: true, urux: true }, startTab: 'index', pushEnabled: false, hydrated: false }),
    {
      name: 'settings',
      storage: createJSONStorage(() => window.localStorage),
      partialize: ({ language, appearance, palette, tabBarStyle, appLock, privacyMode, pushProjects, startTab, pushEnabled }) => ({
        language,
        appearance,
        palette,
        tabBarStyle,
        appLock,
        privacyMode,
        pushProjects,
        startTab,
        pushEnabled,
      }),
      onRehydrateStorage: () => () => useSettingsStore.setState({ hydrated: true }),
    },
  ),
);

export const settingsActions = {
  setLanguage: (language: Language) => useSettingsStore.setState({ language }),
  setAppearance: (appearance: AppearancePreference) => useSettingsStore.setState({ appearance }),
  setAppLock: (appLock: boolean) => useSettingsStore.setState({ appLock }),
  setPrivacyMode: (privacyMode: boolean) => useSettingsStore.setState({ privacyMode }),
  setPushProject: (project: ProjectId, on: boolean) =>
    useSettingsStore.setState((s) => ({ pushProjects: { ...s.pushProjects, [project]: on } })),
  setStartTab: (startTab: StartTab) => useSettingsStore.setState({ startTab }),
  setTabBarStyle: (tabBarStyle: TabBarStyle) => useSettingsStore.setState({ tabBarStyle }),
  setPalette: (palette: PaletteName) => useSettingsStore.setState({ palette }),
  setPushEnabled: (pushEnabled: boolean) => useSettingsStore.setState({ pushEnabled }),
};
