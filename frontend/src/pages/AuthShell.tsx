import type { ReactNode } from 'react';

export function AuthShell({
  title, subtitle, children, footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="flex min-h-[calc(100vh-113px)] items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <span className="text-[15px] font-semibold tracking-tight text-ink">Incubyte</span>
          <span className="ml-1.5 text-[13px] font-medium text-ink-ghost">Events</span>
        </div>
        <div className="rounded-lg border border-line bg-white p-6 sm:p-7">
          <h1 className="text-lg font-semibold tracking-tight text-ink">{title}</h1>
          <p className="mt-1 text-[13px] leading-5 text-ink-faint">{subtitle}</p>
          <div className="mt-5">{children}</div>
        </div>
        <p className="mt-4 text-center text-[13px] text-ink-faint">{footer}</p>
      </div>
    </main>
  );
}
