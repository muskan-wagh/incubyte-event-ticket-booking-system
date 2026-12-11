import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import type { SearchParams } from '../api/types';
import { TextField, SelectField } from './FormField';

export function SearchFilters({
  filters, onChange, onSubmit, onReset, loading = false,
}: {
  filters: SearchParams;
  onChange: (next: SearchParams) => void;
  onSubmit: () => void;
  onReset: () => void;
  loading?: boolean;
}) {
  const set = (key: keyof SearchParams, value: string) => onChange({ ...filters, [key]: value || undefined });

  return (
    <form className="card mb-8 p-5" onSubmit={(event) => { event.preventDefault(); onSubmit(); }} aria-label="Search events">
      <div className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800">
        <SlidersHorizontal className="h-4 w-4 text-brand-600" /> Find your next event
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TextField label="Name" placeholder="e.g. summit" value={filters.name ?? ''}
          onChange={(event) => set('name', event.target.value)} />
        <TextField label="Venue" placeholder="e.g. Mumbai" value={filters.venue ?? ''}
          onChange={(event) => set('venue', event.target.value)} />
        <SelectField label="Category" value={filters.category ?? ''}
          onChange={(event) => set('category', event.target.value)}>
          <option value="">All categories</option>
          <option value="concert">Concert</option>
          <option value="conference">Conference</option>
          <option value="sports">Sports</option>
          <option value="theatre">Theatre</option>
          <option value="other">Other</option>
        </SelectField>
        <TextField label="Minimum price" type="number" min="0" placeholder="0" value={filters.minPrice ?? ''}
          onChange={(event) => set('minPrice', event.target.value)} />
        <TextField label="From date" type="date" value={filters.from ?? ''}
          onChange={(event) => set('from', event.target.value)} />
        <TextField label="To date" type="date" value={filters.to ?? ''}
          onChange={(event) => set('to', event.target.value)} />
        <TextField label="Maximum price" type="number" min="0" placeholder="Any" value={filters.maxPrice ?? ''}
          onChange={(event) => set('maxPrice', event.target.value)} />
        <div className="flex items-end gap-2">
          <button type="submit" className="btn-primary flex-1" disabled={loading}>
            <Search className="h-4 w-4" />{loading ? 'Searching…' : 'Search'}
          </button>
          <button type="button" className="btn-secondary" onClick={onReset} aria-label="Reset filters">
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </form>
  );
}
