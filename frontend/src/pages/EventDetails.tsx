import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CalendarDays, Clock, MapPin } from 'lucide-react';
import { api, describeError } from '../api/client';
import type { EventItem } from '../api/types';
import { Modal } from '../components/Modal';
import { QuantitySelector } from '../components/QuantitySelector';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { categoryLabel, dateLong, eventStatus, money, timeOnly } from '../lib/format';

const statusTone: Record<string, string> = {
  open: 'bg-emerald-500',
  low: 'bg-amber-500',
  closed: 'bg-neutral-300',
};

function Detail({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-ink-ghost">{label}</dt>
      <dd className={`mt-1 text-[13px] text-ink ${mono ? 'font-mono' : ''}`}>{value}</dd>
    </div>
  );
}

export function EventDetails() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tickets, setTickets] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const [bookingBusy, setBookingBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    setError('');
    try {
      setEvent(await api.getEvent(token, id));
    } catch (caught) {
      setEvent(null);
      setError(describeError(caught));
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (event && tickets > event.available_seats) setTickets(Math.max(1, event.available_seats));
  }, [event, tickets]);

  const goBack = () => {
    if (location.key !== 'default') navigate(-1);
    else navigate('/events');
  };

  async function book() {
    if (!event || !token) return;
    setBookingBusy(true);
    try {
      const result = await api.book(token, event.id, tickets);
      setEvent({
        ...event,
        available_seats: result.available_seats,
        is_sold_out: result.available_seats === 0,
      });
      setConfirming(false);
      showToast(`${tickets} ticket${tickets > 1 ? 's' : ''} booked for ${event.name}`);
    } catch (caught) {
      showToast(describeError(caught), 'error');
    } finally {
      setBookingBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="page-container py-8 sm:py-10">
        <div className="h-4 w-20 rounded bg-neutral-100" />
        <div className="mt-6 h-8 w-2/3 rounded bg-neutral-100" />
        <div className="mt-3 h-4 w-1/2 rounded bg-neutral-100" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="h-64 rounded-lg border border-line bg-white" />
          <div className="h-64 rounded-lg border border-line bg-white" />
        </div>
      </main>
    );
  }

  if (!event) {
    return (
      <main className="page-container py-8 sm:py-10">
        <button type="button" onClick={goBack}
          className="mb-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-faint transition-colors hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back
        </button>
        <div className="rounded-lg border border-line bg-white px-6 py-14 text-center">
          <AlertCircle className="mx-auto h-5 w-5 text-ink-ghost" aria-hidden="true" />
          <h1 className="mt-3 text-sm font-semibold text-ink">Couldn&apos;t load this event</h1>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-ink-faint">{error}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" className="btn-secondary" onClick={() => void load()}>Try again</button>
            <Link to="/events" className="btn-ghost">Back to events</Link>
          </div>
        </div>
      </main>
    );
  }

  const status = eventStatus(event);
  const disabled = event.is_sold_out || event.has_started;
  const seatPercent = event.total_seats > 0
    ? Math.round((event.available_seats / event.total_seats) * 100)
    : 0;

  return (
    <main className="page-container py-8 sm:py-10">
      <button type="button" onClick={goBack}
        className="mb-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-faint transition-colors hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back
      </button>

      <header className="border-b border-line pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge">{categoryLabel(event.category)}</span>
          <span className="mono text-ink-ghost">{event.event_code}</span>
          <span className="flex items-center gap-1.5 text-[12px] text-ink-faint">
            <span className={`h-1.5 w-1.5 rounded-full ${statusTone[status.tone]}`} aria-hidden="true" />
            {status.label}
          </span>
        </div>
        <h1 className="mt-3 max-w-3xl text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-3xl">
          {event.name}
        </h1>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-muted">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-ink-ghost" aria-hidden="true" />
            {dateLong(event.starts_at)}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-ink-ghost" aria-hidden="true" />
            {timeOnly(event.starts_at)}
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-ink-ghost" aria-hidden="true" />
            {event.venue}
          </span>
        </div>
      </header>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <section className="rounded-lg border border-line bg-white p-5 sm:p-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-ink-ghost">About this event</h2>
            <p className="mt-3 text-sm leading-6 text-ink-muted">
              {event.name} takes place on {dateLong(event.starts_at)} at {timeOnly(event.starts_at)} at {event.venue}.
              Tickets are {money(event.ticket_price)} each, and {event.available_seats} of {event.total_seats} seats
              are currently available.
            </p>
            <dl className="mt-5 grid gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-2">
              <Detail label="Date" value={dateLong(event.starts_at)} />
              <Detail label="Time" value={timeOnly(event.starts_at)} />
              <Detail label="Venue" value={event.venue} />
              <Detail label="Category" value={categoryLabel(event.category)} />
              <Detail label="Event code" value={event.event_code} mono />
              <Detail label="Seats" value={`${event.available_seats} available of ${event.total_seats}`} />
            </dl>
          </section>

          <section className="rounded-lg border border-line bg-white p-5 sm:p-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-ink-ghost">Registration</h2>
            <p className="mt-3 text-sm leading-6 text-ink-muted">
              {event.has_started
                ? 'This event has already started, so registration is closed.'
                : event.is_sold_out
                  ? 'This event is sold out. Seats may become available again if a booking is cancelled.'
                  : 'Registration is open until the event starts. Book your tickets here, then manage or cancel them from My bookings.'}
            </p>
            {!disabled && (
              <Link to="/bookings" className="mt-3 inline-block text-[13px] font-medium text-ink underline underline-offset-4 hover:text-ink-muted">
                View my bookings
              </Link>
            )}
          </section>
        </div>

        <aside className="rounded-lg border border-line bg-white p-5 lg:sticky lg:top-20">
          <p className="text-[11px] uppercase tracking-wide text-ink-ghost">Price per ticket</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-ink">{money(event.ticket_price)}</p>

          <div className="mt-4 flex items-center justify-between text-[12px] text-ink-faint">
            <span>{event.available_seats} of {event.total_seats} seats left</span>
            <span>{seatPercent}%</span>
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-neutral-100" role="presentation">
            <div className="h-full rounded-full bg-ink" style={{ width: `${seatPercent}%` }} />
          </div>

          <div className="mt-5 flex items-center justify-between">
            <span className="text-[13px] text-ink-muted">Tickets</span>
            <QuantitySelector value={tickets} max={Math.max(1, event.available_seats)}
              onChange={setTickets} disabled={disabled} />
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-[13px]">
            <span className="text-ink-muted">Total</span>
            <span className="font-semibold text-ink">{money(event.ticket_price * tickets)}</span>
          </div>

          <button type="button" className="btn-primary mt-4 w-full"
            onClick={() => setConfirming(true)} disabled={disabled}>
            {event.has_started ? 'Event started' : event.is_sold_out ? 'Sold out' : 'Book tickets'}
          </button>
          <p className="mt-3 text-center text-[11px] text-ink-ghost">Instant confirmation · Cancel from My bookings</p>
        </aside>
      </div>

      {confirming && (
        <Modal title="Confirm booking" description="Review your selection before continuing."
          onClose={() => setConfirming(false)}>
          <div className="rounded-md border border-line bg-neutral-50 p-4">
            <p className="text-sm font-medium text-ink">{event.name}</p>
            <p className="mt-0.5 text-[13px] text-ink-faint">
              {dateLong(event.starts_at)} · {timeOnly(event.starts_at)}
            </p>
            <p className="text-[13px] text-ink-faint">{event.venue}</p>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[13px]">
              <span className="text-ink-faint">{tickets} × {money(event.ticket_price)}</span>
              <span className="font-semibold text-ink">{money(event.ticket_price * tickets)}</span>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => setConfirming(false)}>Cancel</button>
            <button type="button" className="btn-primary flex-1" onClick={book} disabled={bookingBusy}>
              {bookingBusy ? 'Booking…' : 'Confirm booking'}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
