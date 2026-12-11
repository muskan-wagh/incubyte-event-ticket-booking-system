import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, MapPin, TicketX } from 'lucide-react';
import { api, describeError } from '../api/client';
import type { Booking } from '../api/types';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { Spinner } from '../components/Spinner';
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
      setConfirming(null);
      await load();
    } catch (caught) {
      showToast(describeError(caught), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-600">Your reservations</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-500">Review, manage and cancel your tickets.</p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => void load()}>Refresh</button>
      </div>

      {error && (
        <div role="alert" className="mb-6 flex items-center gap-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4" /><span className="flex-1">{error}</span>
          <button className="font-semibold underline" onClick={() => void load()}>Retry</button>
        </div>
      )}

      {loading ? <Spinner label="Loading your bookings…" /> : bookings.length === 0 ? (
        <EmptyState icon={<TicketX className="h-7 w-7" />} title="No bookings yet"
          description="Browse upcoming events and book your first ticket — it takes just a few seconds." />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <article key={booking.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex-1">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className={`badge ${booking.status === 'cancelled' ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'}`}>
                    {booking.status}
                  </span>
                  <span className="badge bg-slate-50 font-mono text-[11px] text-slate-400">{booking.id.slice(0, 8)}</span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">{booking.event?.name ?? 'Event unavailable'}</h2>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-500">
                  {booking.event && (
                    <>
                      <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-brand-500" />{dateTime(booking.event.starts_at)}</span>
                      <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-brand-500" />{booking.event.venue}</span>
                    </>
                  )}
                </div>
                <p className="mt-2 text-xs text-slate-400">Booked {dateTime(booking.booked_at)}</p>
              </div>

              <div className="flex items-center justify-between gap-5 border-t border-slate-100 pt-4 sm:min-w-[260px] sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                <div className="text-right">
                  <p className="text-xs text-slate-400">{booking.tickets} ticket{booking.tickets > 1 ? 's' : ''} · {money(booking.unit_price)} each</p>
                  <p className="text-xl font-extrabold text-slate-900">{money(booking.total_price)}</p>
                </div>
                {booking.can_cancel && (
                  <button type="button" className="btn-danger" onClick={() => setConfirming(booking)}>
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
          <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
            <p className="font-semibold">{confirming.event?.name}</p>
            <p className="mt-1">{confirming.tickets} ticket{confirming.tickets > 1 ? 's' : ''} · {money(confirming.total_price)}</p>
          </div>
          <div className="mt-5 flex gap-3">
            <button type="button" className="btn-secondary flex-1" onClick={() => setConfirming(null)}>Keep booking</button>
            <button type="button" className="btn-danger flex-1" onClick={cancel} disabled={busy}>
              {busy ? 'Cancelling…' : 'Yes, cancel'}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
