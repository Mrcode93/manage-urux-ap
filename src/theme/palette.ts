import { useEffect, useSyncExternalStore } from 'react';

import { useSettingsStore } from '@/features/settings/store/settingsStore';
import { getDirection } from '@/i18n/languages';

import { DEFAULT_PALETTE, PALETTES, type BaseColors } from './palettes';

const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : undefined;

function useSystemDark(): boolean {
  return useSyncExternalStore(
    (cb) => {
      media?.addEventListener('change', cb);
      return () => media?.removeEventListener('change', cb);
    },
    () => !!media?.matches,
  );
}

/** The active light/dark scheme: the Settings choice, or the system's. */
export function useScheme(): 'light' | 'dark' {
  const appearance = useSettingsStore((s) => s.appearance);
  const systemDark = useSystemDark();
  return appearance === 'system' ? (systemDark ? 'dark' : 'light') : appearance;
}

/**
 * Writes the palette's colour roles as CSS variables on <html>, sets the dark
 * class, and the document's language and direction. Mounted once at the root.
 */
export function useDocumentTheme(): void {
  const stored = useSettingsStore((s) => s.palette);
  const language = useSettingsStore((s) => s.language);
  const scheme = useScheme();
  const palette = stored in PALETTES ? stored : DEFAULT_PALETTE;

  useEffect(() => {
    const root = document.documentElement;
    const colors: BaseColors = PALETTES[palette][scheme];
    for (const [key, value] of Object.entries(colors)) root.style.setProperty(`--c-${key}`, value);
    root.classList.toggle('dark', scheme === 'dark');
    root.style.colorScheme = scheme;
  }, [palette, scheme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dir = getDirection(language);
  }, [language]);
}
