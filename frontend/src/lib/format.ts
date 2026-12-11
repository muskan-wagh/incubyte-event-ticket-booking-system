export const money = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);

export const dateTime = (value: string) =>
  new Intl.DateTimeFormat('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
  }).format(new Date(value));

export const categoryClasses: Record<string, string> = {
  concert: 'bg-fuchsia-50 text-fuchsia-700',
  conference: 'bg-brand-50 text-brand-700',
  sports: 'bg-amber-50 text-amber-700',
  theatre: 'bg-emerald-50 text-emerald-700',
  other: 'bg-slate-100 text-slate-600',
};
