import { useState } from 'react';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import type { SearchParams } from '../api/types';
import { TextField } from './FormField';

const TOP_LEVEL_KEYS: (keyof SearchParams)[] = ['name', 'category'];

export function SearchFilters({
  filters, onChange, onSubmit, onReset, loading = false,
}: {
  filters: SearchParams;
  onChange: (next: SearchParams) => void;
  onSubmit: () => void;
  onReset: () => void;
  loading?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const set = (key: keyof SearchParams, value: string) => onChange({ ...filters, [key]: value || undefined });
  const activeCount = (Object.keys(filters) as (keyof SearchParams)[])
    .filter((key) => !TOP_LEVEL_KEYS.includes(key) && filters[key] !== undefined && filters[key] !== '')
    .length;

  return (
    <form className="mb-6" onSubmit={(event) => { event.preventDefault(); onSubmit(); }} aria-label="Search events">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-ghost" aria-hidden="true" />
          <input
            className="input pl-9"
            placeholder="Search events by name…"
            aria-label="Search events by name"
            value={filters.name ?? ''}
            onChange={(event) => set('name', event.target.value)}
          />
        </div>
        <select
          className="input sm:w-44"
          aria-label="Filter by category"
          value={filters.category ?? ''}
          onChange={(event) => set('category', event.target.value)}
        >
          <option value="">All categories</option>
          <option value="concert">Concert</option>
          <option value="conference">Conference</option>
          <option value="sports">Sports</option>
          <option value="theatre">Theatre</option>
          <option value="other">Other</option>
        </select>
        <button type="button" className="btn-secondary" aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}>
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Filters
          {activeCount > 0 && (
            <span className="rounded bg-ink px-1.5 text-[11px] font-medium text-white">{activeCount}</span>
          )}
        </button>
        <button type="submit" className="btn-primary" disabled={loading}>
          <Search className="h-4 w-4" aria-hidden="true" />
          {loading ? 'Searching…' : 'Search'}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 grid gap-3 rounded-lg border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <TextField label="Venue" placeholder="e.g. Mumbai" value={filters.venue ?? ''}
            onChange={(event) => set('venue', event.target.value)} />
          <TextField label="From date" type="date" value={filters.from ?? ''}
            onChange={(event) => set('from', event.target.value)} />
          <TextField label="To date" type="date" value={filters.to ?? ''}
            onChange={(event) => set('to', event.target.value)} />
          <TextField label="Minimum price" type="number" min="0" placeholder="0" value={filters.minPrice ?? ''}
            onChange={(event) => set('minPrice', event.target.value)} />
          <TextField label="Maximum price" type="number" min="0" placeholder="Any" value={filters.maxPrice ?? ''}
            onChange={(event) => set('maxPrice', event.target.value)} />
          <div className="flex items-end lg:col-span-2">
            <button type="button" className="btn-ghost" onClick={onReset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset filters
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
