import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, MapPin, TicketX } from 'lucide-react';
import { api, describeError } from '../api/client';
import type { Booking } from '../api/types';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { Spinner } from '../components/Spinner';
import { PageHeader } from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { dateTime, money } from '../lib/format';

export function MyBookings() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const result = await api.myBookings(token);
      setBookings(result.data);
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  async function cancel() {
    if (!confirming || !token) return;
    setBusy(true);
    try {
      await api.cancelBooking(token, confirming.id);
      showToast('Booking cancelled. Seats are available again.');
      // Remove it right away so the list never shows a stale booking.
      setBookings((current) => current.filter((booking) => booking.id !== confirming.id));
      setConfirming(null);
      await load();
    } catch (caught) {
      showToast(describeError(caught), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page-container py-8 sm:py-10">
      <PageHeader
        title="My bookings"
        description="Review, manage and cancel your tickets."
        actions={<button type="button" className="btn-secondary" onClick={() => void load()}>Refresh</button>}
      />

      {error && (
        <div role="alert" className="mb-6 flex items-center gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{error}</span>
          <button className="font-medium underline underline-offset-2" onClick={() => void load()}>Retry</button>
        </div>
      )}

      {loading ? <Spinner label="Loading your bookings…" /> : bookings.length === 0 ? (
        <EmptyState icon={<TicketX className="h-4 w-4" />} title="No bookings yet"
          description="Browse upcoming events and book your first ticket." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-white">
          {bookings.map((booking) => (
            <article key={booking.id}
              className="flex flex-col gap-4 border-b border-line p-5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded border border-line px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                    <span className={`h-1.5 w-1.5 rounded-full ${booking.status === 'cancelled' ? 'bg-neutral-300' : 'bg-emerald-500'}`} aria-hidden="true" />
                    {booking.status === 'cancelled' ? 'Cancelled' : 'Confirmed'}
                  </span>
                  <span className="mono text-ink-ghost">{booking.id.slice(0, 8)}</span>
                </div>
                <h2 className="mt-2 text-[15px] font-semibold tracking-tight text-ink">
                  {booking.event?.name ?? 'Event unavailable'}
                </h2>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-muted">
                  {booking.event && (
                    <>
                      <span className="flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 text-ink-ghost" aria-hidden="true" />
                        {dateTime(booking.event.starts_at)}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-ink-ghost" aria-hidden="true" />
                        {booking.event.venue}
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-1.5 text-[12px] text-ink-ghost">Booked {dateTime(booking.booked_at)}</p>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-line pt-4 sm:min-w-[220px] sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                <div className="text-right">
                  <p className="text-[12px] text-ink-ghost">
                    {booking.tickets} ticket{booking.tickets > 1 ? 's' : ''} · {money(booking.unit_price)} each
                  </p>
                  <p className="mt-0.5 text-[15px] font-semibold text-ink">{money(booking.total_price)}</p>
                </div>
                {booking.can_cancel && (
                  <button type="button" className="btn-danger !px-2.5 !py-1.5 text-[13px]" onClick={() => setConfirming(booking)}>
                    Cancel booking
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {confirming && (
        <Modal title="Cancel this booking?" description="This cannot be undone. Your seats will be released."
          onClose={() => setConfirming(null)}>
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-[13px] text-red-700">
            <p className="font-medium">{confirming.event?.name}</p>
            <p className="mt-0.5">{confirming.tickets} ticket{confirming.tickets > 1 ? 's' : ''} · {money(confirming.total_price)}</p>
          </div>
          <div className="mt-5 flex gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => setConfirming(null)}>Keep booking</button>
            <button type="button" className="btn-danger-solid flex-1" onClick={cancel} disabled={busy}>
              {busy ? 'Cancelling…' : 'Yes, cancel'}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
