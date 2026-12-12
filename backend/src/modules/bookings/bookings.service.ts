import { rest, rpc } from '../../db/supabase';

export interface BookingDto {
  id: string;
  event_id: string;
  tickets: number;
  unit_price: number;
  total_price: number;
  booked_at: string;
  status: 'confirmed' | 'cancelled';
  cancelled_at: string | null;
  can_cancel: boolean;
  event: { id: string; name: string; venue: string; category: string; starts_at: string } | null;
}

export async function getMyBookings(
  token: string,
  userId: string,
  includeCancelled = false,
): Promise<BookingDto[]> {
  const rows = await rest<any[]>('bookings', {
    jwt: token,
    params: {
      select: 'id,event_id,tickets,unit_price,total_price,booked_at,status,cancelled_at,'
        + 'event:events(id,name,venue,category,starts_at)',
      user_id: `eq.${encodeURIComponent(userId)}`,
      // The main list only shows live bookings; cancelled ones remain in the
      // database for history and are returned on explicit request.
      ...(includeCancelled ? {} : { status: 'eq.confirmed' }),
      order: 'booked_at.desc',
    },
  });

  return (rows ?? []).map((row) => {
    const event = Array.isArray(row.event) ? row.event[0] : row.event;
    const startsAt = event?.starts_at ? new Date(event.starts_at).getTime() : 0;
    return {
      id: row.id,
      event_id: row.event_id,
      tickets: Number(row.tickets),
      unit_price: Number(row.unit_price),
      total_price: Number(row.total_price),
      booked_at: row.booked_at,
      status: row.status,
      cancelled_at: row.cancelled_at ?? null,
      can_cancel: row.status === 'confirmed' && startsAt > Date.now(),
      event: event
        ? {
            id: event.id,
            name: event.name,
            venue: event.venue,
            category: event.category,
            starts_at: event.starts_at,
          }
        : null,
    };
  });
}

export async function cancelBooking(
  bookingId: string,
  userId: string,
  token: string,
): Promise<{ booking: { id: string; status: string; cancelled_at?: string }; restored_tickets: number }> {
  const result = await rpc<any>('cancel_booking', {
    p_booking_id: bookingId,
    p_user_id: userId,
  }, token);
  return {
    booking: { id: result.booking_id, status: result.status },
    restored_tickets: Number(result.restored_tickets),
  };
}
