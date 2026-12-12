import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api, cleanupEvents, createEvent, loginAsAdmin, makePast, registerUser,
} from './helpers';

describe('Bookings API', () => {
  let adminToken: string;

  beforeAll(async () => { adminToken = await loginAsAdmin(); });
  afterAll(cleanupEvents);

  it('books tickets, snapshots price, stores the record and reduces seats', async () => {
    const event = await createEvent(adminToken, { ticket_price: 250.50, total_seats: 20 });
    const { token } = await registerUser();
    const response = await api().post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets: 3 });
    expect(response.status).toBe(201);
    expect(response.body.booking.tickets).toBe(3);
    expect(response.body.booking.unit_price).toBe(250.5);
    expect(response.body.booking.total_price).toBe(751.5);
    expect(response.body.booking.status).toBe('confirmed');
    expect(response.body.booking.booked_at).toBeTruthy();
    expect(response.body.available_seats).toBe(17);

    const mine = await api().get('/api/bookings/me').set('Authorization', `Bearer ${token}`);
    expect(mine.status).toBe(200);
    expect(mine.body.data.some((booking: any) => booking.id === response.body.booking.id)).toBe(true);
  });

  it('keeps the original total price when the event price changes later', async () => {
    const event = await createEvent(adminToken, { ticket_price: 100, total_seats: 10 });
    const { token } = await registerUser();
    const booked = await api().post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets: 2 });
    expect(booked.status).toBe(201);
    expect(booked.body.booking.total_price).toBe(200);

    await api().put(`/api/events/${event.id}`).set('Authorization', `Bearer ${adminToken}`)
      .send({ ticket_price: 999 });

    const mine = await api().get('/api/bookings/me').set('Authorization', `Bearer ${token}`);
    const record = mine.body.data.find((item: any) => item.id === booked.body.booking.id);
    expect(record.total_price).toBe(200);
    expect(record.unit_price).toBe(100);
  });

  it.each([
    ['zero', 0], ['negative', -1], ['fractional', 1.5], ['string', '2'], ['missing', undefined],
  ])('rejects %s ticket quantity with 400 and leaves seats unchanged', async (_name, tickets) => {
    const event = await createEvent(adminToken, { total_seats: 8 });
    const { token } = await registerUser();
    const response = await api().post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send(tickets === undefined ? {} : { tickets });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');

    const listing = await api().get('/api/events/search?name=' + encodeURIComponent(event.name))
      .set('Authorization', `Bearer ${adminToken}`);
    const found = listing.body.data.find((item: any) => item.id === event.id);
    expect(found.available_seats).toBe(8);
  });

  it('rejects bookings beyond available seats without changing inventory', async () => {
    const event = await createEvent(adminToken, { total_seats: 2 });
    const { token } = await registerUser();
    const response = await api().post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets: 3 });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');

    const listing = await api().get('/api/events/search?name=' + encodeURIComponent(event.name))
      .set('Authorization', `Bearer ${adminToken}`);
    const found = listing.body.data.find((item: any) => item.id === event.id);
    expect(found.available_seats).toBe(2);
  });

  it('refuses to book an event that has already started', async () => {
    const event = await createEvent(adminToken, { total_seats: 10 });
    await makePast(event.id, adminToken);
    const { token } = await registerUser();
    const response = await api().post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets: 1 });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });

  it('returns only the caller’s bookings', async () => {
    const event = await createEvent(adminToken, { total_seats: 10 });
    const first = await registerUser();
    const second = await registerUser();
    const a = await api().post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${first.token}`).send({ tickets: 1 });
    await api().post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${second.token}`).send({ tickets: 2 });
    const mine = await api().get('/api/bookings/me').set('Authorization', `Bearer ${first.token}`);
    const ids = mine.body.data.map((item: any) => item.id);
    expect(ids).toContain(a.body.booking.id);
    // Only the caller's booking for THIS event should appear; other users' are excluded.
    const forThisEvent = mine.body.data.filter((item: any) => item.event_id === event.id);
    expect(forThisEvent).toHaveLength(1);
    expect(mine.body.data.every((item: any) => item.event_id !== event.id || item.id === a.body.booking.id)).toBe(true);
  });

  it('cancels an owner’s booking, marks it cancelled and restores seats', async () => {
    const event = await createEvent(adminToken, { total_seats: 10 });
    const { token } = await registerUser();
    const booked = await api().post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets: 4 });
    expect(booked.body.available_seats).toBe(6);

    const cancelled = await api().post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.booking.status).toBe('cancelled');
    expect(cancelled.body.restored_tickets).toBe(4);

    // Cancelled bookings disappear from the active list…
    const active = await api().get('/api/bookings/me').set('Authorization', `Bearer ${token}`);
    expect(active.body.data.find((item: any) => item.id === booked.body.booking.id)).toBeUndefined();

    // …but are still available as history when explicitly requested.
    const history = await api().get('/api/bookings/me?include_cancelled=true')
      .set('Authorization', `Bearer ${token}`);
    const record = history.body.data.find((item: any) => item.id === booked.body.booking.id);
    expect(record.status).toBe('cancelled');
    expect(record.can_cancel).toBe(false);
    expect(record.cancelled_at).toBeTruthy();

    const listing = await api().get('/api/events/search?name=' + encodeURIComponent(event.name))
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listing.body.data.find((item: any) => item.id === event.id).available_seats).toBe(10);
  });

  it('does not let a non-owner cancel a booking', async () => {
    const event = await createEvent(adminToken, { total_seats: 10 });
    const owner = await registerUser();
    const other = await registerUser();
    const booked = await api().post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${owner.token}`).send({ tickets: 2 });
    const response = await api().post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');

    const mine = await api().get('/api/bookings/me').set('Authorization', `Bearer ${owner.token}`);
    expect(mine.body.data.find((item: any) => item.id === booked.body.booking.id).status).toBe('confirmed');
  });

  it('prevents cancelling the same booking twice and restores seats only once', async () => {
    const event = await createEvent(adminToken, { total_seats: 10 });
    const { token } = await registerUser();
    const booked = await api().post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets: 3 });
    expect(booked.body.available_seats).toBe(7);
    expect((await api().post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`)).status).toBe(200);

    const second = await api().post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('ALREADY_CANCELLED');

    const listing = await api().get('/api/events/search?name=' + encodeURIComponent(event.name))
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listing.body.data.find((item: any) => item.id === event.id).available_seats).toBe(10);
  });

  it('does not allow cancellation after the event starts', async () => {
    const event = await createEvent(adminToken, { total_seats: 10 });
    const { token } = await registerUser();
    const booked = await api().post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`).send({ tickets: 1 });
    await makePast(event.id, adminToken);
    const response = await api().post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });

  it('requires authentication to book', async () => {
    const event = await createEvent(adminToken);
    const response = await api().post(`/api/events/${event.id}/book`).send({ tickets: 1 });
    expect(response.status).toBe(401);
  });
});
