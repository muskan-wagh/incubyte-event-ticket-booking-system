export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-ink-faint" role="status">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-ink" />
      <span className="text-[13px]">{label}</span>
    </div>
  );
}

export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-lg border border-line bg-white p-5">
          <div className="flex items-center justify-between">
            <div className="h-3 w-16 rounded bg-neutral-100" />
            <div className="h-3 w-20 rounded bg-neutral-100" />
          </div>
          <div className="mt-4 h-4 w-3/4 rounded bg-neutral-100" />
          <div className="mt-3 h-3 w-1/2 rounded bg-neutral-100" />
          <div className="mt-2 h-3 w-2/5 rounded bg-neutral-100" />
          <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
            <div className="h-4 w-20 rounded bg-neutral-100" />
            <div className="h-8 w-28 rounded bg-neutral-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
