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
    <div className="inline-flex items-center rounded-md border border-line bg-white" aria-label="Ticket quantity">
      <button type="button" className="rounded-l-md p-1.5 text-ink-muted transition-colors hover:bg-neutral-50 hover:text-ink disabled:opacity-40"
        aria-label="Decrease ticket quantity" disabled={disabled || value <= 1}
        onClick={() => onChange(clamp(value - 1))}>
        <Minus className="h-3.5 w-3.5" />
      </button>
      <input
        type="number" min={1} max={max} value={value}
        aria-label="Number of tickets"
        onChange={(event) => {
          const parsed = Number(event.target.value);
          if (Number.isFinite(parsed)) onChange(clamp(Math.floor(parsed)));
        }}
        disabled={disabled}
        className="w-9 border-0 bg-transparent p-0 text-center text-[13px] font-medium text-ink focus:ring-0"
      />
      <button type="button" className="rounded-r-md p-1.5 text-ink-muted transition-colors hover:bg-neutral-50 hover:text-ink disabled:opacity-40"
        aria-label="Increase ticket quantity" disabled={disabled || value >= max}
        onClick={() => onChange(clamp(value + 1))}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
