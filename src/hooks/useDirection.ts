import { useSettingsStore } from '@/features/settings/store/settingsStore';
import { getDirection, type Language, type LayoutDirection } from '@/i18n/languages';

export function useLanguage(): Language {
  return useSettingsStore((s) => s.language);
}

export function useDirection(): { language: Language; direction: LayoutDirection; isRTL: boolean } {
  const language = useLanguage();
  const direction = getDirection(language);
  return { language, direction, isRTL: direction === 'rtl' };
}
