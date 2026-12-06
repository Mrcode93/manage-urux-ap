import { useTranslation } from 'react-i18next';

import { AppButton, Icon } from '@/components/ui';

import { Modal } from './Modal';
import { popDialog, useDialogStore, type Dialog } from './dialogStore';

/** Draws the first queued dialog (confirm, menu, message) and resolves it. */
export function DialogHost() {
  const dialog = useDialogStore((s) => s.queue[0]);
  if (!dialog) return null;
  return <DialogView key={dialogKey(dialog)} dialog={dialog} />;
}

const keys = new WeakMap<Dialog, number>();
let seq = 0;
function dialogKey(d: Dialog): number {
  let k = keys.get(d);
  if (k === undefined) {
    k = ++seq;
    keys.set(d, k);
  }
  return k;
}

function DialogView({ dialog }: { dialog: Dialog }) {
  const { t } = useTranslation();

  const close = () => {
    if (dialog.kind === 'confirm') dialog.resolve(false);
    else if (dialog.kind === 'choose') dialog.resolve(undefined);
    else dialog.resolve();
    popDialog();
  };

  if (dialog.kind === 'choose') {
    return (
      <Modal open onClose={close} width="max-w-sm">
        <div className="flex flex-col p-2">
          <p className="px-3 pb-2 pt-3 text-[13px] font-semibold text-ink-2">{dialog.title}</p>
          {dialog.options.map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => {
                dialog.resolve(o.key);
                popDialog();
              }}
              className={`rounded-lg px-3 py-2.5 text-start text-sm font-medium transition-colors hover:bg-surface ${o.destructive ? 'text-danger' : 'text-ink'}`}
            >
              {o.label}
            </button>
          ))}
          <button type="button" onClick={close} className="mt-1 rounded-lg border-t border-line px-3 py-2.5 text-start text-sm text-ink-2 hover:bg-surface">
            {t('common.cancel')}
          </button>
        </div>
      </Modal>
    );
  }

  const destructive = dialog.kind === 'confirm' && dialog.destructive;
  const icon = dialog.kind === 'confirm' ? (dialog.icon ?? (destructive ? 'info' : 'check')) : 'info';
  return (
    <Modal open onClose={close}>
      <div className="flex flex-col gap-4 p-6">
        <span className={`inline-flex size-11 items-center justify-center rounded-full ${destructive ? 'bg-danger/10 text-danger' : 'bg-accent/10 text-accent'}`}>
          <Icon name={icon} size={22} />
        </span>
        <div className="flex flex-col gap-1.5">
          <h2 className="text-[17px] font-semibold text-ink">{dialog.title}</h2>
          {dialog.message ? <p className="whitespace-pre-line break-words text-sm text-ink-2">{dialog.message}</p> : null}
        </div>
        <div className="flex justify-end gap-2 pt-1">
          {dialog.kind === 'confirm' ? (
            <>
              <AppButton label={t('common.cancel')} variant="secondary" onPress={close} />
              <AppButton
                label={dialog.confirmLabel}
                variant={destructive ? 'danger' : 'primary'}
                onPress={() => {
                  dialog.resolve(true);
                  popDialog();
                }}
              />
            </>
          ) : (
            <AppButton label={t('common.ok')} onPress={close} />
          )}
        </div>
      </div>
    </Modal>
  );
}
