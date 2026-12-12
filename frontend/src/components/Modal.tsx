import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Modal({
  title, description, onClose, children, size = 'md',
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  size?: 'md' | 'lg';
}) {
  const titleId = useId();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex animate-fade-in items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6"
      role="dialog" aria-modal="true" aria-labelledby={titleId}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className={`max-h-[90vh] w-full overflow-y-auto rounded-t-xl border border-line bg-white p-6 shadow-pop sm:rounded-lg ${size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold tracking-tight text-ink">{title}</h2>
            {description && <p className="mt-1 text-[13px] leading-5 text-ink-faint">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog"
            className="-mr-1 -mt-1 rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-neutral-100 hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
