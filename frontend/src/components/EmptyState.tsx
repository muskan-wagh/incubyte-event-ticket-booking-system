import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  title, description, icon, action,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line bg-white px-6 py-14 text-center">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md border border-line bg-neutral-50 text-ink-faint">
        {icon ?? <Inbox className="h-4 w-4" aria-hidden="true" />}
      </div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] leading-5 text-ink-faint">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
