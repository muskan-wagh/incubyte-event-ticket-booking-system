import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CalendarCheck2, SearchX, Sparkles } from 'lucide-react';
import { api, describeError } from '../api/client';
import type { EventItem, SearchParams } from '../api/types';
import { EventCard } from '../components/EventCard';
import { SearchFilters } from '../components/SearchFilters';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { SkeletonGrid } from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { money } from '../lib/format';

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
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <section className="mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-600 to-indigo-500 px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" /> Curated experiences, one click away
            </span>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Find your next great event</h1>
            <p className="mt-3 text-sm text-indigo-100 sm:text-base">
              Discover concerts, conferences, sports and theatre. Pick your seats and book instantly.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3 rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
            <CalendarCheck2 className="h-8 w-8" />
            <div><p className="text-2xl font-extrabold">{events.length}</p><p className="text-xs text-indigo-100">events found</p></div>
          </div>
        </div>
      </section>

      <SearchFilters filters={filters} onChange={setFilters}
        onSubmit={() => { setFilters({ ...filters }); setReloadKey((value) => value + 1); }}
        onReset={() => { setFilters(EMPTY_FILTERS); setReloadKey((value) => value + 1); }}
        loading={loading} />

      {error && (
        <div role="alert" className="mb-6 flex flex-wrap items-center gap-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4" /><span className="flex-1">{error}</span>
          <button type="button" className="font-semibold underline" onClick={() => setReloadKey((value) => value + 1)}>Retry</button>
        </div>
      )}

      {loading ? <SkeletonGrid /> : events.length === 0 ? (
        <EmptyState icon={<SearchX className="h-7 w-7" />} title="No events found"
          description="Try different filters or check back soon — new events are added all the time."
          action={<button className="btn-secondary" onClick={() => { setFilters(EMPTY_FILTERS); setReloadKey((value) => value + 1); }}>Clear filters</button>} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event}
              onBook={(tickets) => setSelected({ event, tickets })} />
          ))}
        </div>
      )}

      {selected && (
        <Modal title="Confirm your booking" description="Review your ticket selection before continuing."
          onClose={() => setSelected(null)}>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-bold text-slate-900">{selected.event.name}</p>
            <p className="mt-1 text-sm text-slate-500">{selected.event.venue}</p>
            <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
              <span className="text-sm text-slate-500">{selected.tickets} × {money(selected.event.ticket_price)}</span>
              <span className="text-lg font-extrabold text-brand-700">
                {money(selected.event.ticket_price * selected.tickets)}
              </span>
            </div>
          </div>
          <div className="mt-5 flex gap-3">
            <button type="button" className="btn-secondary flex-1" onClick={() => setSelected(null)}>Go back</button>
            <button type="button" className="btn-primary flex-1" onClick={confirmBooking} disabled={bookingBusy}>
              {bookingBusy ? 'Booking…' : 'Confirm booking'}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
