import { i18n } from './instance';
import { initReactI18next } from 'react-i18next';

import { toLatinDigits } from '@/utils/format';

import type { Language } from './languages';
import ar from './locales/ar.json';
import en from './locales/en.json';

export const resources = {
  ar: { translation: ar },
  en: { translation: en },
} as const;

// Fast Refresh re-runs this module when a locale file changes: push the new
// strings into the live instance instead of showing raw keys until a reload.
if (i18n.isInitialized) {
  for (const [lng, bundle] of Object.entries(resources))
    i18n.addResourceBundle(lng, 'translation', bundle.translation, true, true);
}

/** Emitted on the i18n instance when privacy mode flips (see utils/format setPrivacyMasking). */
export const PRIVACY_EVENT = 'privacyChanged';

export function initI18n(language: Language): typeof i18n {
  if (i18n.isInitialized) {
    if (i18n.language !== language) void i18n.changeLanguage(language);
    return i18n;
  }
  void i18n
    .use(initReactI18next)
    .use({
      // Western digits (0-9) in every translation, whatever produced the number.
      type: 'postProcessor',
      name: 'latinDigits',
      process: (value: string) => toLatinDigits(value),
    })
    .init({
      postProcess: ['latinDigits'],
      resources,
      lng: language,
      fallbackLng: 'en',
      initAsync: false,
      interpolation: { escapeValue: false },
      // Re-render translated screens on privacy-mode changes too, so masked numbers update everywhere.
      react: { bindI18n: `languageChanged ${PRIVACY_EVENT}` },
      returnNull: false,
    });
  return i18n;
}

// Dev: when a locale JSON changes, Fast Refresh re-runs this module — push the
// new strings into the live instance so edits show without a full reload.
if (i18n.isInitialized) {
  for (const [lng, bundle] of Object.entries(resources)) {
    i18n.addResourceBundle(lng, 'translation', bundle.translation, true, true);
  }
}

export function setI18nLanguage(language: Language): void {
  if (i18n.language !== language) void i18n.changeLanguage(language);
}

export { i18n };
export * from './languages';
