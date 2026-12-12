import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, SearchX } from 'lucide-react';
import { api, describeError } from '../api/client';
import type { EventItem, SearchParams } from '../api/types';
import { EventCard } from '../components/EventCard';
import { SearchFilters } from '../components/SearchFilters';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { SkeletonGrid } from '../components/Spinner';
import { PageHeader } from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { dateTime, money } from '../lib/format';

const EMPTY_FILTERS: SearchParams = {};

export function Events() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<SearchParams>(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<{ event: EventItem; tickets: number } | null>(null);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const active = Object.values(filters).some((value) => value !== undefined && value !== '');
      const params: SearchParams = { ...filters };
      if (params.from) params.from = new Date(`${params.from}T00:00:00`).toISOString();
      if (params.to) params.to = new Date(`${params.to}T23:59:59`).toISOString();
      const result = active ? await api.searchEvents(token, params) : await api.listEvents(token);
      setEvents(result.data);
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setLoading(false);
    }
  }, [token, filters, reloadKey]);

  useEffect(() => { void load(); }, [load]);

  async function confirmBooking() {
    if (!selected || !token) return;
    setBookingBusy(true);
    try {
      const result = await api.book(token, selected.event.id, selected.tickets);
      setEvents((current) => current.map((event) => (
        event.id === selected.event.id ? { ...event, available_seats: result.available_seats } : event
      )));
      showToast(`${selected.tickets} ticket${selected.tickets > 1 ? 's' : ''} booked for ${selected.event.name}`);
      setSelected(null);
    } catch (caught) {
      showToast(describeError(caught), 'error');
    } finally {
      setBookingBusy(false);
    }
  }

  return (
    <main className="page-container py-8 sm:py-10">
      <PageHeader
        title="Events"
        description="Discover what's on and book your tickets."
        actions={!loading && (
          <p className="text-[13px] text-ink-ghost">
            {events.length} event{events.length === 1 ? '' : 's'}
          </p>
        )}
      />

      <SearchFilters filters={filters} onChange={setFilters}
        onSubmit={() => { setFilters({ ...filters }); setReloadKey((value) => value + 1); }}
        onReset={() => { setFilters(EMPTY_FILTERS); setReloadKey((value) => value + 1); }}
        loading={loading} />

      {error && (
        <div role="alert" className="mb-6 flex flex-wrap items-center gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{error}</span>
          <button type="button" className="font-medium underline underline-offset-2"
            onClick={() => setReloadKey((value) => value + 1)}>Retry</button>
        </div>
      )}

      {loading ? <SkeletonGrid /> : events.length === 0 ? (
        <EmptyState icon={<SearchX className="h-4 w-4" />} title="No events found"
          description="Try different filters or check back soon."
          action={<button className="btn-secondary" onClick={() => { setFilters(EMPTY_FILTERS); setReloadKey((value) => value + 1); }}>Clear filters</button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event}
              onBook={(tickets) => setSelected({ event, tickets })} />
          ))}
        </div>
      )}

      {selected && (
        <Modal title="Confirm booking" description="Review your selection before continuing."
          onClose={() => setSelected(null)}>
          <div className="rounded-md border border-line bg-neutral-50 p-4">
            <p className="text-sm font-medium text-ink">{selected.event.name}</p>
            <p className="mt-0.5 text-[13px] text-ink-faint">{selected.event.venue} · {dateTime(selected.event.starts_at)}</p>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[13px]">
              <span className="text-ink-faint">{selected.tickets} × {money(selected.event.ticket_price)}</span>
              <span className="font-semibold text-ink">{money(selected.event.ticket_price * selected.tickets)}</span>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => setSelected(null)}>Cancel</button>
            <button type="button" className="btn-primary flex-1" onClick={confirmBooking} disabled={bookingBusy}>
              {bookingBusy ? 'Booking…' : 'Confirm booking'}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
