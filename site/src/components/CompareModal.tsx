import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface CompareModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  toolbar?: ReactNode;
  portalClassName?: string;
  dialogClassName?: string;
  headerDataPrintHide?: boolean;
  children: ReactNode;
}

const InsideModalContext = createContext(false);

export function useInsideModal(): boolean {
  return useContext(InsideModalContext);
}

interface ModalStackEntry {
  close: () => void;
  panelRef: React.RefObject<HTMLDivElement | null>;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const openModalStack: ModalStackEntry[] = [];
let savedBodyOverflow = '';
let savedBodyModalOpen: string | undefined;
let keyListenerAttached = false;

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    return el.offsetParent !== null || el.getClientRects().length > 0;
  });
}

function handleGlobalKeyDown(e: KeyboardEvent): void {
  const top = openModalStack[openModalStack.length - 1];
  if (!top) return;

  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    top.close();
    return;
  }

  if (e.key === 'Tab') {
    const panel = top.panelRef.current;
    if (!panel) return;
    const focusables = getFocusableElements(panel);
    if (focusables.length === 0) {
      e.preventDefault();
      panel.focus();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (e.shiftKey) {
      if (!active || active === first || !panel.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (!active || active === last || !panel.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  }
}

function pushModal(entry: ModalStackEntry): void {
  if (openModalStack.length === 0) {
    savedBodyOverflow = document.body.style.overflow;
    savedBodyModalOpen = document.body.dataset.modalOpen;
    document.body.dataset.modalOpen = 'true';
    document.body.style.overflow = 'hidden';
    if (!keyListenerAttached) {
      window.addEventListener('keydown', handleGlobalKeyDown, true);
      keyListenerAttached = true;
    }
  }
  openModalStack.push(entry);
}

function removeModal(entry: ModalStackEntry): void {
  const idx = openModalStack.indexOf(entry);
  if (idx >= 0) {
    openModalStack.splice(idx, 1);
  }
  if (openModalStack.length === 0) {
    if (keyListenerAttached) {
      window.removeEventListener('keydown', handleGlobalKeyDown, true);
      keyListenerAttached = false;
    }
    document.body.style.overflow = savedBodyOverflow;
    if (savedBodyModalOpen === undefined) {
      delete document.body.dataset.modalOpen;
    } else {
      document.body.dataset.modalOpen = savedBodyModalOpen;
    }
  }
}

export function shouldAutoOpenModal(modalId: string): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash || '';
  const qIdx = hash.indexOf('?');
  const queryStr = qIdx >= 0 ? hash.slice(qIdx + 1) : window.location.search.replace(/^\?/, '');
  if (!queryStr) return false;
  const params = new URLSearchParams(queryStr);
  return params.get('modal') === modalId;
}

export function CompareModal({
  open,
  onClose,
  title,
  subtitle,
  toolbar,
  portalClassName,
  dialogClassName,
  headerDataPrintHide = false,
  children,
}: CompareModalProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const entry: ModalStackEntry = {
      close: () => onCloseRef.current(),
      panelRef,
    };
    pushModal(entry);

    // Move focus into the dialog if focus isn't already inside it.
    const focusTimer = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      if (panel.contains(document.activeElement)) return;
      const focusables = getFocusableElements(panel);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        panel.focus();
      }
    });

    return () => {
      window.cancelAnimationFrame(focusTimer);
      removeModal(entry);
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-stone-950/55 p-3 backdrop-blur-xs sm:p-5${portalClassName ? ` ${portalClassName}` : ''}`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`anim-pop-in flex h-[90vh] w-[95vw] max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-[#f8f7f4] shadow-2xl focus:outline-none${dialogClassName ? ` ${dialogClassName}` : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          data-print-hide={headerDataPrintHide ? 'true' : undefined}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-white px-5 py-3"
        >
          <div className="min-w-0">
            <h3 className="truncate text-sm font-extrabold text-stone-900 sm:text-base">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-stone-500">{subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2" data-print-hide="true">
            {toolbar}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-bold text-stone-800 transition hover:bg-stone-200/80"
            >
              <X className="h-3.5 w-3.5" />
              关闭浮窗 (Esc)
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <InsideModalContext.Provider value={true}>
            {children}
          </InsideModalContext.Provider>
        </div>
      </div>
    </div>,
    document.body,
  );
}
