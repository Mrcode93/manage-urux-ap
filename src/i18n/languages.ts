// Languages come from the brief. Arabic-market apps: ['ar', 'en'] with 'ar' default. Otherwise start
// from ['en'] (+ the languages asked for). When you add one, extend LANGUAGE_NATIVE_NAMES, INTL_LOCALE
// and (if right-to-left, e.g. fa/ku/ur) RTL_LANGUAGES below — `useDirection` picks it up automatically.
export const SUPPORTED_LANGUAGES = ['ar', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export type LayoutDirection = 'rtl' | 'ltr';

export const DEFAULT_LANGUAGE: Language = 'ar';

const RTL_LANGUAGES: ReadonlySet<Language> = new Set<Language>(['ar']);

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export function getDirection(language: Language): LayoutDirection {
  return RTL_LANGUAGES.has(language) ? 'rtl' : 'ltr';
}

/** Native language names — always shown in their own script. */
export const LANGUAGE_NATIVE_NAMES: Record<Language, string> = {
  ar: 'العربية',
  en: 'English',
};

/**
 * BCP-47 tags used for `Intl` formatting. Arabic pins the Gregorian calendar
 * (some Arabic regions default to Hijri) and Western digits (0-9), which the
 * app uses in every language.
 */
export const INTL_LOCALE: Record<Language, string> = {
  ar: 'ar-u-ca-gregory-nu-latn',
  en: 'en-US',
};

export function detectDeviceLanguage(): Language {
  for (const tag of navigator.languages ?? []) {
    const code = tag.split('-')[0];
    if (isLanguage(code)) return code;
  }
  return DEFAULT_LANGUAGE;
}
