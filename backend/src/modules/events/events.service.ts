import { rest, restPage, rpc } from '../../db/supabase';
import { notFound } from '../../lib/errors';
import type { CreateEventInput, SearchInput, UpdateEventInput } from './events.schema';

export interface EventDto {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: number;
  total_seats: number;
  available_seats: number;
  is_sold_out: boolean;
  has_started: boolean;
  created_at?: string;
}

// PostgREST returns numeric columns as JSON numbers (or strings on some versions).
export function shapeEvent(row: any): EventDto {
  if (!row) throw notFound('Event not found');
  return {
    id: row.id,
    event_code: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    starts_at: row.starts_at,
    ticket_price: Number(row.ticket_price),
    total_seats: Number(row.total_seats),
    available_seats: Number(row.available_seats),
    is_sold_out: Boolean(row.is_sold_out ?? Number(row.available_seats) === 0),
    has_started: Boolean(row.has_started ?? new Date(row.starts_at) <= new Date()),
    ...(row.created_at ? { created_at: row.created_at } : {}),
  };
}

const nowIso = () => new Date().toISOString();
const escapeLike = (value: string) => value.replace(/[%,()\\]/g, (char) => `\\${char}`);

interface PageResult<T> {
  data: T[];
  meta: { page: number; limit: number; total: number };
}

export async function listEvents(
  token: string,
  page = 1,
  limit = 12,
  includeAll = false,
): Promise<PageResult<EventDto>> {
  // The view already hides archived events. Admins see past events too, but
  // archived events stay out of the dashboard (their history is still in the DB).
  const { data, total } = await restPage<any[]>('event_listings', {
    jwt: token,
    params: {
      select: '*',
      ...(includeAll ? {} : { starts_at: `gt.${nowIso()}` }),
      order: includeAll ? 'starts_at.desc' : 'starts_at.asc',
      limit: String(limit),
      offset: String((page - 1) * limit),
    },
  });
  return { data: data.map(shapeEvent), meta: { page, limit, total } };
}

export async function searchEvents(token: string, query: SearchInput): Promise<PageResult<EventDto>> {
  const params: Record<string, string | undefined> = {
    select: '*',
    starts_at: `gt.${nowIso()}`,
    order: 'starts_at.asc',
    limit: String(query.limit),
    offset: String((query.page - 1) * query.limit),
  };
  if (query.name) params.name = `ilike.*${escapeLike(query.name)}*`;
  if (query.venue) params.venue = `ilike.*${escapeLike(query.venue)}*`;
  if (query.category) params.category = `eq.${query.category}`;
  if (query.from) params.starts_at = `gte.${new Date(query.from).toISOString()}`;
  if (query.to) params.starts_at = `lte.${new Date(query.to).toISOString()}`;
  if (query.minPrice !== undefined) params.ticket_price = `gte.${query.minPrice}`;
  if (query.maxPrice !== undefined) params.ticket_price = `lte.${query.maxPrice}`;

  // A single column cannot carry two range bounds; use PostgREST's and() filter.
  if (query.from && query.to) {
    delete params.starts_at;
    params.and = `(starts_at.gte.${new Date(query.from).toISOString()},starts_at.lte.${new Date(query.to).toISOString()})`;
  }
  if (query.minPrice !== undefined && query.maxPrice !== undefined) {
    delete params.ticket_price;
    params.and = [params.and, `(ticket_price.gte.${query.minPrice},ticket_price.lte.${query.maxPrice})`]
      .filter(Boolean).join(',');
  }
  // Always exclude started events, including when date filters are present.
  params.and = [params.and, `(starts_at.gt.${nowIso()})`].filter(Boolean).join(',');

  const { data, total } = await restPage<any[]>('event_listings', { jwt: token, params });
  return { data: data.map(shapeEvent), meta: { page: query.page, limit: query.limit, total } };
}

export async function getEvent(token: string, id: string): Promise<EventDto> {
  const rows = await rest<any[]>('event_listings', {
    jwt: token,
    params: { select: '*', id: `eq.${encodeURIComponent(id)}`, limit: '1' },
  });
  return shapeEvent(rows?.[0]);
}

export async function createEvent(input: CreateEventInput, adminId: string, token: string): Promise<EventDto> {
  const row = await rpc<any>('admin_create_event', {
    p_admin_id: adminId,
    p_event_code: input.event_code,
    p_name: input.name,
    p_venue: input.venue,
    p_category: input.category,
    p_starts_at: new Date(input.starts_at).toISOString(),
    p_ticket_price: input.ticket_price,
    p_total_seats: input.total_seats,
  }, token);
  // The RPC returns the raw events row, which has no derived flags.
  return shapeEvent({ ...row, is_sold_out: false, has_started: new Date(row.starts_at) <= new Date() });
}

export async function updateEvent(
  input: UpdateEventInput,
  eventId: string,
  adminId: string,
  token: string,
): Promise<EventDto> {
  const patch: Record<string, unknown> = {};
  if (input.event_code !== undefined) patch.event_code = input.event_code;
  if (input.name !== undefined) patch.name = input.name;
  if (input.venue !== undefined) patch.venue = input.venue;
  if (input.category !== undefined) patch.category = input.category;
  if (input.starts_at !== undefined) patch.starts_at = new Date(input.starts_at).toISOString();
  if (input.ticket_price !== undefined) patch.ticket_price = input.ticket_price;
  if (input.total_seats !== undefined) patch.total_seats = input.total_seats;

  const row = await rpc<any>('admin_update_event', {
    p_admin_id: adminId,
    p_event_id: eventId,
    p_patch: patch,
  }, token);
  return shapeEvent({ ...row, has_started: new Date(row.starts_at) <= new Date() });
}

export async function archiveEvent(eventId: string, adminId: string, token: string): Promise<void> {
  await rpc('admin_archive_event', { p_admin_id: adminId, p_event_id: eventId }, token);
}

export async function addSeats(
  eventId: string,
  seats: number,
  adminId: string,
  token: string,
): Promise<EventDto> {
  await rpc('add_seats', { p_event_id: eventId, p_admin_id: adminId, p_seats: seats }, token);
  return getEvent(token, eventId);
}

export async function bookEvent(
  eventId: string,
  userId: string,
  tickets: number,
  token: string,
): Promise<{ booking: any; available_seats: number }> {
  const result = await rpc<any>('book_tickets', {
    p_event_id: eventId,
    p_user_id: userId,
    p_tickets: tickets,
  }, token);

  // The RPC returns booking_id and the price snapshot but not booked_at/id.
  // Read the persisted row (RLS allows the owner) so the API returns the full record.
  const bookingRows = await rest<any[]>('bookings', {
    jwt: token,
    params: { select: '*', id: `eq.${encodeURIComponent(result.booking_id)}`, limit: '1' },
  });
  const row = bookingRows?.[0] ?? result;
  const booking = {
    id: row.id ?? result.booking_id,
    user_id: row.user_id ?? userId,
    event_id: row.event_id ?? eventId,
    tickets: Number(row.tickets ?? tickets),
    unit_price: Number(row.unit_price ?? result.unit_price),
    total_price: Number(row.total_price ?? result.total_price),
    status: row.status ?? 'confirmed',
    booked_at: row.booked_at,
  };

  const rows = await rest<Array<{ available_seats: number }>>('events', {
    jwt: token,
    params: { select: 'available_seats', id: `eq.${encodeURIComponent(eventId)}`, limit: '1' },
  });
  return { booking, available_seats: Number(rows?.[0]?.available_seats ?? 0) };
}
