import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/ui';

/**
 * The page stops scrolling while any dialog or drawer is open. Counted, not saved and
 * restored: dialogs overlap (a form, then its "saved" notice) and close in any order,
 * and a restore of a value saved while another one was open would leave the page locked.
 */
let openLayers = 0;
function lockScroll() {
  openLayers += 1;
  document.body.style.overflow = 'hidden';
  return () => {
    openLayers = Math.max(0, openLayers - 1);
    if (openLayers === 0) document.body.style.overflow = '';
  };
}

function useEscape(onClose: () => void, active: boolean) {
  // The latest onClose, so a new function on each render doesn't re-run the lock
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    window.addEventListener('keydown', onKey);
    const unlock = lockScroll();
    return () => {
      window.removeEventListener('keydown', onKey);
      unlock();
    };
  }, [active]);
}

/** Centered dialog. */
export function Modal({ open, onClose, children, width = 'max-w-md' }: { open: boolean; onClose: () => void; children: ReactNode; width?: string }) {
  useEscape(onClose, open);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="animate-fade absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal className={`animate-pop relative w-full ${width} rounded-2xl border border-line bg-background shadow-2xl`}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Side panel that slides in from the end edge: forms and details. */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'max-w-[520px]',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  const { t } = useTranslation();
  useEscape(onClose, open);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="animate-fade absolute inset-0 bg-black/35" onClick={onClose} />
      <aside role="dialog" aria-modal aria-label={title} className={`animate-drawer relative flex h-full w-full ${width} flex-col border-s border-line bg-canvas shadow-2xl`}>
        <header className="flex items-center gap-3 border-b border-line bg-background px-6 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[17px] font-semibold text-ink">{title}</h2>
            {subtitle ? <p className="truncate text-[13px] text-ink-2">{subtitle}</p> : null}
          </div>
          <button type="button" onClick={onClose} aria-label={t('common.close')} className="inline-flex size-9 items-center justify-center rounded-lg text-ink-2 hover:bg-surface hover:text-ink">
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? <footer className="border-t border-line bg-background px-6 py-4">{footer}</footer> : null}
      </aside>
    </div>,
    document.body,
  );
}
