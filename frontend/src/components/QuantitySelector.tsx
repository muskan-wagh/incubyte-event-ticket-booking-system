import { Minus, Plus } from 'lucide-react';

export function QuantitySelector({
  value, max, onChange, disabled = false,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const clamp = (next: number) => Math.max(1, Math.min(max, next));
  return (
    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1" aria-label="Ticket quantity">
      <button type="button" className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
        aria-label="Decrease ticket quantity" disabled={disabled || value <= 1}
        onClick={() => onChange(clamp(value - 1))}>
        <Minus className="h-4 w-4" />
      </button>
      <input
        type="number" min={1} max={max} value={value}
        aria-label="Number of tickets"
        onChange={(event) => {
          const parsed = Number(event.target.value);
          if (Number.isFinite(parsed)) onChange(clamp(Math.floor(parsed)));
        }}
        disabled={disabled}
        className="w-12 border-0 bg-transparent text-center text-sm font-bold text-slate-900 focus:ring-0"
      />
      <button type="button" className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
        aria-label="Increase ticket quantity" disabled={disabled || value >= max}
        onClick={() => onChange(clamp(value + 1))}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
