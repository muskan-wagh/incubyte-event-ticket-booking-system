import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { api, describeError } from '../api/client';
import type { EventInput, EventItem } from '../api/types';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { TextField, SelectField } from '../components/FormField';
import { Spinner } from '../components/Spinner';
import { PageHeader } from '../components/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { dateTime, money } from '../lib/format';

const BLANK: EventInput = {
  event_code: '', name: '', venue: '', category: 'conference',
  starts_at: '', ticket_price: 0, total_seats: 0,
};

function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function EventForm({
  initial, onSubmit, submitLabel, busy, serverError, onClose,
}: {
  initial: EventInput;
  onSubmit: (value: EventInput) => void;
  submitLabel: string;
  busy: boolean;
  serverError: string;
  onClose: () => void;
}) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (key: keyof EventInput, value: string | number) =>
    setForm((current) => ({ ...current, [key]: value }));

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$/.test(form.event_code)) next.event_code = 'Use 3-32 letters, digits, - or _';
    if (!form.name.trim()) next.name = 'Name is required';
    if (!form.venue.trim()) next.venue = 'Venue is required';
    if (!form.starts_at) next.starts_at = 'Date and time are required';
    if (Number(form.ticket_price) < 0) next.ticket_price = 'Price cannot be negative';
    if (!Number.isInteger(Number(form.total_seats)) || Number(form.total_seats) < 0) next.total_seats = 'Enter a whole number of seats';
    setErrors(next);
    if (Object.keys(next).length) return;

    onSubmit({
      ...form,
      name: form.name.trim(), venue: form.venue.trim(),
      ticket_price: Number(form.ticket_price), total_seats: Number(form.total_seats),
      starts_at: new Date(form.starts_at).toISOString(),
    });
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      {serverError && (
        <div role="alert" className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-[13px] text-red-700 sm:col-span-2">
          <AlertCircle className="h-4 w-4 shrink-0" />{serverError}
        </div>
      )}
      <TextField label="Event code" value={form.event_code} error={errors.event_code}
        onChange={(event) => set('event_code', event.target.value)} placeholder="INC-SUMMIT-2027" />
      <SelectField label="Category" value={form.category} onChange={(event) => set('category', event.target.value)}>
        {['concert', 'conference', 'sports', 'theatre', 'other'].map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </SelectField>
      <TextField label="Name" value={form.name} error={errors.name}
        onChange={(event) => set('name', event.target.value)} placeholder="Event name" />
      <TextField label="Venue" value={form.venue} error={errors.venue}
        onChange={(event) => set('venue', event.target.value)} placeholder="City, hall or arena" />
      <TextField label="Date and time" type="datetime-local" value={form.starts_at} error={errors.starts_at}
        onChange={(event) => set('starts_at', event.target.value)} />
      <TextField label="Ticket price" type="number" min="0" step="0.01" value={form.ticket_price}
        error={errors.ticket_price} onChange={(event) => set('ticket_price', Number(event.target.value))} />
      <TextField label="Total seats" type="number" min="0" step="1" value={form.total_seats}
        error={errors.total_seats} onChange={(event) => set('total_seats', Number(event.target.value))} />
      <div className="flex items-end gap-2 sm:col-span-2">
        <button type="button" className="btn-secondary flex-1" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn-primary flex-1" disabled={busy}>
          {busy ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}

export function Admin() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'create' | 'edit' | 'delete' | 'seats' | null>(null);
  const [active, setActive] = useState<EventItem | null>(null);
  const [seats, setSeats] = useState(10);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const result = await api.listEvents(token, 1, 100, true);
      setEvents(result.data);
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  function open(nextMode: typeof mode, event: EventItem | null = null) {
    setActive(event);
    setMode(nextMode);
    setFormError('');
    if (nextMode === 'seats') setSeats(10);
  }

  async function saveEvent(value: EventInput) {
    if (!token) return;
    setBusy(true); setFormError('');
    try {
      if (mode === 'edit' && active) {
        await api.updateEvent(token, active.id, value);
        showToast('Event updated');
      } else {
        await api.createEvent(token, value);
        showToast('Event created');
      }
      setMode(null);
      await load();
    } catch (caught) {
      setFormError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function removeEvent() {
    if (!token || !active) return;
    setBusy(true); setFormError('');
    try {
      await api.deleteEvent(token, active.id);
      showToast('Event archived');
      setMode(null);
      await load();
    } catch (caught) {
      setFormError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function addSeats() {
    if (!token || !active) return;
    setBusy(true); setFormError('');
    try {
      await api.addSeats(token, active.id, seats);
      showToast(`${seats} seats added`);
      setMode(null);
      await load();
    } catch (caught) {
      setFormError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page-container py-8 sm:py-10">
      <PageHeader
        title="Admin"
        description="Create, edit and archive events, and manage inventory."
        actions={<button type="button" className="btn-primary" onClick={() => open('create')}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Add event
        </button>}
      />

      {error && (
        <div role="alert" className="mb-6 flex items-center gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{error}</span>
          <button className="font-medium underline underline-offset-2" onClick={() => void load()}>Retry</button>
        </div>
      )}

      {loading ? <Spinner label="Loading events…" /> : events.length === 0 ? (
        <EmptyState title="No events yet" description="Create the first event to get things going."
          action={<button className="btn-primary" onClick={() => open('create')}><Plus className="h-4 w-4" />Add event</button>} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="border-b border-line bg-neutral-50 text-[11px] uppercase tracking-wide text-ink-ghost">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Event</th>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Price</th>
                  <th className="px-4 py-2.5 font-medium">Seats</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {events.map((event) => (
                  <tr key={event.id} className="transition-colors hover:bg-neutral-50/60">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ink">{event.name}</p>
                      <p className="mono mt-0.5 text-ink-ghost">{event.event_code} · {event.venue}</p>
                    </td>
                    <td className="px-4 py-3.5 text-ink-muted">{dateTime(event.starts_at)}</td>
                    <td className="px-4 py-3.5 text-ink-muted">{money(event.ticket_price)}</td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center rounded border border-line px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                        {event.available_seats}/{event.total_seats}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" className="btn-secondary !p-1.5" aria-label={`Add seats to ${event.name}`}
                          onClick={() => open('seats', event)}><Users className="h-3.5 w-3.5" /></button>
                        <button type="button" className="btn-secondary !p-1.5" aria-label={`Edit ${event.name}`}
                          onClick={() => open('edit', event)}><Pencil className="h-3.5 w-3.5" /></button>
                        <button type="button" className="btn-danger !p-1.5" aria-label={`Delete ${event.name}`}
                          onClick={() => open('delete', event)}><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(mode === 'create' || mode === 'edit') && (
        <Modal size="lg" title={mode === 'create' ? 'Add a new event' : 'Update event'}
          description={mode === 'create' ? 'Fill in the details below. Event codes must be unique.' : 'Change any field and save.'}
          onClose={() => setMode(null)}>
          <EventForm key={active?.id ?? 'new'}
            initial={mode === 'edit' && active ? {
              event_code: active.event_code, name: active.name, venue: active.venue,
              category: active.category, starts_at: toLocalInput(active.starts_at),
              ticket_price: active.ticket_price, total_seats: active.total_seats,
            } : BLANK}
            submitLabel={mode === 'create' ? 'Create event' : 'Save changes'}
            busy={busy} serverError={formError} onClose={() => setMode(null)} onSubmit={saveEvent} />
        </Modal>
      )}

      {mode === 'delete' && active && (
        <Modal title="Archive this event?" description="It will disappear from listings but booking history is kept."
          onClose={() => setMode(null)}>
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-[13px] text-red-700">{active.name}</div>
          {formError && <p role="alert" className="mt-3 text-[13px] text-red-600">{formError}</p>}
          <div className="mt-5 flex gap-2">
            <button type="button" className="btn-secondary flex-1" onClick={() => setMode(null)}>Keep event</button>
            <button type="button" className="btn-danger-solid flex-1" onClick={removeEvent} disabled={busy}>
              {busy ? 'Archiving…' : 'Archive event'}
            </button>
          </div>
        </Modal>
      )}

      {mode === 'seats' && active && (
        <Modal title="Add seats" description={`Current inventory: ${active.available_seats} of ${active.total_seats} available.`}
          onClose={() => setMode(null)}>
          <form onSubmit={(event) => { event.preventDefault(); void addSeats(); }} className="space-y-4">
            <TextField label="Seats to add" type="number" min="1" step="1" value={seats}
              onChange={(event) => setSeats(Number(event.target.value))} />
            {formError && <p role="alert" className="text-[13px] text-red-600">{formError}</p>}
            <div className="flex gap-2">
              <button type="button" className="btn-secondary flex-1" onClick={() => setMode(null)}>Cancel</button>
              <button type="submit" className="btn-primary flex-1" disabled={busy}>{busy ? 'Adding…' : 'Add seats'}</button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  );
}
