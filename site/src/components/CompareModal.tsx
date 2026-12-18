import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface CompareModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  toolbar?: ReactNode;
  children: ReactNode;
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
  children,
}: CompareModalProps) {
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    const prevModalOpen = document.body.dataset.modalOpen;
    document.body.dataset.modalOpen = 'true';
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = prevOverflow;
      if (prevModalOpen === undefined) {
        delete document.body.dataset.modalOpen;
      } else {
        document.body.dataset.modalOpen = prevModalOpen;
      }
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/55 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="anim-pop-in flex h-[90vh] w-[95vw] max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-[#f8f7f4] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-white px-5 py-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-extrabold text-stone-900 sm:text-base">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-stone-500">{subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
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

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
