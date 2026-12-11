import { useEffect, useState } from 'react';
import { CalendarDays, MapPin, TicketCheck, Users } from 'lucide-react';
import type { EventItem } from '../api/types';
import { categoryClasses, dateTime, money } from '../lib/format';
import { QuantitySelector } from './QuantitySelector';

export function EventCard({
  event, onBook, busy = false,
}: {
  event: EventItem;
  onBook: (tickets: number) => void;
  busy?: boolean;
}) {
  const [tickets, setTickets] = useState(1);
  const disabled = event.is_sold_out || event.has_started || busy;

  useEffect(() => {
    if (tickets > event.available_seats) setTickets(Math.max(1, event.available_seats));
  }, [event.available_seats, tickets]);

  const statusLabel = event.has_started ? 'Started' : event.is_sold_out ? 'Sold out' : `${event.available_seats} seats left`;
  const statusClass = event.has_started || event.is_sold_out
    ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700';

  return (
    <article className="card group flex flex-col p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`badge ${categoryClasses[event.category] ?? categoryClasses.other}`}>{event.category}</span>
          <span className="badge bg-slate-50 font-mono text-[11px] text-slate-500">{event.event_code}</span>
        </div>
        <span className={`badge ${statusClass}`} data-testid={`status-${event.id}`}>{statusLabel}</span>
      </div>

      <h3 className="text-lg font-bold leading-snug text-slate-900">{event.name}</h3>

      <div className="mt-3 flex-1 space-y-2 text-sm text-slate-500">
        <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0 text-brand-500" />{dateTime(event.starts_at)}</p>
        <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-brand-500" />{event.venue}</p>
        <p className="flex items-center gap-2"><Users className="h-4 w-4 shrink-0 text-brand-500" />{event.total_seats} total seats</p>
      </div>

      <div className="mt-5 flex items-end justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Per ticket</p>
          <p className="text-xl font-extrabold text-slate-900">{money(event.ticket_price)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total</p>
          <p className="text-lg font-bold text-brand-700">{money(event.ticket_price * tickets)}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <QuantitySelector value={tickets} max={Math.max(1, event.available_seats)} onChange={setTickets} disabled={disabled} />
        <button type="button" className="btn-primary flex-1" disabled={disabled} aria-label={`Book tickets for ${event.name}`}
          onClick={() => onBook(tickets)}>
          <TicketCheck className="h-4 w-4" />
          {busy ? 'Booking…' : event.has_started ? 'Event started' : event.is_sold_out ? 'Sold out' : `Book ${tickets}`}
        </button>
      </div>
    </article>
  );
}
