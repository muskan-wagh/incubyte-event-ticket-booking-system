import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, TicketCheck } from 'lucide-react';
import type { EventItem } from '../api/types';
import { dateTime, eventStatus, money } from '../lib/format';
import { QuantitySelector } from './QuantitySelector';

const statusDot: Record<string, string> = {
  open: 'bg-emerald-500',
  low: 'bg-amber-500',
  closed: 'bg-neutral-300',
};

export function EventCard({
  event, onBook, busy = false,
}: {
  event: EventItem;
  onBook: (tickets: number) => void;
  busy?: boolean;
}) {
  const [tickets, setTickets] = useState(1);
  const disabled = event.is_sold_out || event.has_started || busy;
  const status = eventStatus(event);

  useEffect(() => {
    if (tickets > event.available_seats) setTickets(Math.max(1, event.available_seats));
  }, [event.available_seats, tickets]);

  return (
    <article className="group relative flex flex-col rounded-lg border border-line bg-white p-5 transition-colors duration-150 hover:border-neutral-300">
      <div className="flex items-center justify-between gap-3">
        <span className="mono uppercase tracking-wider text-ink-ghost">{event.category}</span>
        <span className="flex items-center gap-1.5 text-[12px] text-ink-faint" data-testid={`status-${event.id}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${statusDot[status.tone]}`} aria-hidden="true" />
          {status.label}
        </span>
      </div>

      <h3 className="mt-3 text-[15px] font-semibold leading-snug tracking-tight text-ink">
        <Link
          to={`/events/${event.id}`}
          aria-label={`View details for ${event.name}`}
          className="after:absolute after:inset-0 after:content-['']"
        >
          {event.name}
        </Link>
      </h3>

      <div className="mt-2.5 flex flex-1 flex-col gap-1.5 text-[13px] text-ink-muted">
        <p className="flex items-center gap-2">
          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-ink-ghost" aria-hidden="true" />
          {dateTime(event.starts_at)}
        </p>
        <p className="flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-ghost" aria-hidden="true" />
          {event.venue}
        </p>
        <p className="mono text-ink-ghost">{event.event_code}</p>
      </div>

      <div className="mt-4 flex items-end justify-between border-t border-line pt-3.5">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-ink-ghost">Per ticket</p>
          <p className="mt-0.5 text-[15px] font-semibold text-ink">{money(event.ticket_price)}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] uppercase tracking-wide text-ink-ghost">Total</p>
          <p className="mt-0.5 text-[15px] font-semibold text-ink">{money(event.ticket_price * tickets)}</p>
        </div>
      </div>

      <div className="relative z-10 mt-3 flex items-center gap-2">
        <QuantitySelector value={tickets} max={Math.max(1, event.available_seats)} onChange={setTickets} disabled={disabled} />
        <button type="button" className="btn-primary flex-1 !px-3 !py-1.5" disabled={disabled}
          aria-label={`Book tickets for ${event.name}`} onClick={() => onBook(tickets)}>
          <TicketCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {busy ? 'Booking…' : event.has_started ? 'Event started' : event.is_sold_out ? 'Sold out' : `Book ${tickets}`}
        </button>
      </div>
    </article>
  );
}
