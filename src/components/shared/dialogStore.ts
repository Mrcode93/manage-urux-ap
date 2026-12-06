import { create } from 'zustand';

import type { IconName } from '@/components/ui';

/**
 * One queue for every app dialog (confirm, choice menu, message). Callers get
 * a promise; the DialogHost at the root draws the first item in the app's own
 * design and resolves it. Queued so two prompts never stack on screen.
 */
export type Dialog =
  | {
      kind: 'confirm';
      title: string;
      message?: string;
      confirmLabel: string;
      destructive?: boolean;
      /** Badge icon; defaults to a caution mark for destructive actions, a check otherwise. */
      icon?: IconName;
      resolve: (ok: boolean) => void;
    }
  | {
      kind: 'choose';
      title: string;
      options: { key: string; label: string; destructive?: boolean }[];
      resolve: (key: string | undefined) => void;
    }
  | { kind: 'notify'; title: string; message?: string; resolve: () => void };

interface DialogState {
  queue: Dialog[];
}

export const useDialogStore = create<DialogState>()(() => ({ queue: [] }));

export function pushDialog(dialog: Dialog): void {
  useDialogStore.setState((s) => ({ queue: [...s.queue, dialog] }));
}

/** Closes the current dialog; the host calls this after resolving it. */
export function popDialog(): void {
  useDialogStore.setState((s) => ({ queue: s.queue.slice(1) }));
}
