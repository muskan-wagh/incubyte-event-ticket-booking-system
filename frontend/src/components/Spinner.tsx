export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-500" role="status">
      <span className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-brand-600" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="card animate-pulse p-5">
          <div className="mb-4 h-5 w-24 rounded bg-slate-100" />
          <div className="mb-2 h-6 w-3/4 rounded bg-slate-200" />
          <div className="mb-6 h-4 w-1/2 rounded bg-slate-100" />
          <div className="h-10 rounded-xl bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
