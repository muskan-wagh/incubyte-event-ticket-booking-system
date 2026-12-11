import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, cleanupEvents, createEvent, loginAsAdmin, registerUser } from './helpers';

describe('Concurrent booking safety', () => {
  let adminToken: string;

  beforeAll(async () => { adminToken = await loginAsAdmin(); });
  afterAll(cleanupEvents);

  it('never oversells: 10 simultaneous bookings for 5 seats yield exactly 5 successes', async () => {
    const event = await createEvent(adminToken, {
      name: 'Concurrency Seat Test', total_seats: 5, ticket_price: 100,
    });
    const { token } = await registerUser();

    const attempts = await Promise.all(
      Array.from({ length: 10 }, () => api()
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 1 })),
    );

    const successful = attempts.filter((response) => response.status === 201);
    const rejected = attempts.filter((response) => response.status === 409);
    expect(successful).toHaveLength(5);
    expect(rejected).toHaveLength(5);
    expect(rejected.every((response) => response.body.error.code === 'INSUFFICIENT_SEATS')).toBe(true);

    const listing = await api().get('/api/events/search?name=' + encodeURIComponent(event.name))
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listing.body.data.find((item: any) => item.id === event.id).available_seats).toBe(0);

    const mine = await api().get('/api/bookings/me').set('Authorization', `Bearer ${token}`);
    const bookingsForEvent = mine.body.data.filter((item: any) => item.event_id === event.id);
    expect(bookingsForEvent).toHaveLength(5);
  });
});
