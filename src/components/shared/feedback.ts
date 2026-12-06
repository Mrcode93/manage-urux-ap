import { useTranslation } from 'react-i18next';

import { ApiError } from '@/features/projects/services/http';
import { i18n } from '@/i18n';

import type { IconName } from '@/components/ui';

import { pushDialog } from './dialogStore';

const KNOWN = new Set(['network', 'signedOut', 'notAdmin', 'badResponse']);

/** Human text for any error thrown by the API layer. */
export function errorText(error: unknown): string {
  if (error instanceof ApiError && KNOWN.has(error.message)) {
    return i18n.t(`errors.${error.message as 'network' | 'signedOut' | 'notAdmin' | 'badResponse'}`);
  }
  const message = error instanceof Error ? error.message : String(error);
  return i18n.t('errors.generic', { message });
}

export function useErrorText() {
  useTranslation(); // re-render on language change
  return errorText;
}

/**
 * Confirmation for irreversible or outward-facing actions only (permanent
 * deletes, broadcasts to users). Everything else just happens. Drawn by
 * DialogHost in the app's own design.
 */
export function confirmAction(opts: { title: string; message?: string; confirmLabel: string; destructive?: boolean; icon?: IconName }): Promise<boolean> {
  return new Promise((resolve) => pushDialog({ kind: 'confirm', ...opts, resolve }));
}

/** A short message with an OK button. */
export function notify(title: string, message?: string): Promise<void> {
  return new Promise((resolve) => pushDialog({ kind: 'notify', title, message, resolve }));
}

/** A menu of actions as a bottom sheet. Resolves with the chosen key, or undefined on cancel. */
export function chooseAction<K extends string>(title: string, options: { key: K; label: string; destructive?: boolean }[]): Promise<K | undefined> {
  return new Promise((resolve) => pushDialog({ kind: 'choose', title, options, resolve: (key) => resolve(key as K | undefined) }));
}
