import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  api, cleanupEvents, createEvent, loginAsAdmin, loginAsUser, makePast, uniqueCode,
} from './helpers';

describe('Events API', () => {
  let adminToken: string;
  let userToken: string;

  beforeAll(async () => {
    adminToken = await loginAsAdmin();
    userToken = await loginAsUser();
  });
  afterAll(cleanupEvents);

  it('creates an event as admin with unique id, code and full details', async () => {
    const event = await createEvent(adminToken, {
      event_code: uniqueCode('EVT'), name: 'Jazz Evening', venue: 'Blue Hall',
      category: 'concert', ticket_price: 750, total_seats: 25,
    });
    expect(event.id).toBeTruthy();
    expect(event.name).toBe('Jazz Evening');
    expect(event.venue).toBe('Blue Hall');
    expect(event.category).toBe('concert');
    expect(event.ticket_price).toBe(750);
    expect(event.total_seats).toBe(25);
    expect(event.available_seats).toBe(25);
    expect(event.has_started).toBe(false);
  });

  it('rejects duplicate event codes on create (exact and case-insensitive)', async () => {
    const code = uniqueCode('DUP');
    const first = await api().post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({
      event_code: code, name: 'First', venue: 'Hall A', category: 'theatre',
      starts_at: new Date(Date.now() + 10 * 86_400_000).toISOString(), ticket_price: 100, total_seats: 5,
    });
    expect(first.status).toBe(201);
    trackedPush(first.body.id);

    const exact = await api().post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({
      event_code: code, name: 'Second', venue: 'Hall B', category: 'theatre',
      starts_at: new Date(Date.now() + 11 * 86_400_000).toISOString(), ticket_price: 100, total_seats: 5,
    });
    expect(exact.status).toBe(409);
    expect(exact.body.error.code).toBe('DUPLICATE_EVENT_CODE');

    const upper = await api().post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({
      event_code: code.toLowerCase(), name: 'Third', venue: 'Hall C', category: 'theatre',
      starts_at: new Date(Date.now() + 12 * 86_400_000).toISOString(), ticket_price: 100, total_seats: 5,
    });
    expect(upper.status).toBe(409);
    expect(upper.body.error.code).toBe('DUPLICATE_EVENT_CODE');
  });

  it('validates event fields with clear 400 errors', async () => {
    const response = await api().post('/api/events').set('Authorization', `Bearer ${adminToken}`).send({
      event_code: 'X', name: '', venue: 'Somewhere', category: 'unknown',
      starts_at: 'yesterday', ticket_price: -5, total_seats: -1,
    });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toBeTruthy();
  });

  it('lists only upcoming, non-archived events ordered by date', async () => {
    const future = await createEvent(adminToken, { name: 'Zupcoming List Event' });
    const past = await createEvent(adminToken, { name: 'Past List Event' });
    await makePast(past.id, adminToken);
    const archived = await createEvent(adminToken, { name: 'Archived List Event' });
    const del = await api().delete(`/api/events/${archived.id}`).set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(200);

    const response = await api().get('/api/events').set('Authorization', `Bearer ${userToken}`);
    expect(response.status).toBe(200);
    const names: string[] = response.body.data.map((item: any) => item.name);
    expect(names).toContain(future.name);
    expect(names).not.toContain(past.name);
    expect(names).not.toContain(archived.name);
    const times = response.body.data.map((item: any) => new Date(item.starts_at).getTime());
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });

  it('returns a single event by id for the details page and 404 for unknown ids', async () => {
    const event = await createEvent(adminToken, { name: 'Detail Page Event', venue: 'Detail Hall' });

    const response = await api().get(`/api/events/${event.id}`).set('Authorization', `Bearer ${userToken}`);
    expect(response.status).toBe(200);
    expect(response.body.id).toBe(event.id);
    expect(response.body.name).toBe('Detail Page Event');
    expect(response.body.venue).toBe('Detail Hall');
    expect(response.body.available_seats).toBe(event.available_seats);
    expect(response.body.is_sold_out).toBe(false);
    expect(response.body.has_started).toBe(false);

    const missing = await api().get('/api/events/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${userToken}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');

    const anonymous = await api().get(`/api/events/${event.id}`);
    expect(anonymous.status).toBe(401);
  });

  it('searches by name, venue, category, date range, price range and combinations', async () => {
    const target = await createEvent(adminToken, {
      event_code: uniqueCode('SRCH'), name: 'Unique Searchable Summit',
      venue: 'Pune Grand Arena', category: 'conference', ticket_price: 555,
      starts_at: new Date(Date.now() + 40 * 86_400_000).toISOString(),
    });

    async function search(query: string) {
      const response = await api().get(`/api/events/search?${query}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(response.status).toBe(200);
      return response.body.data as any[];
    }

    const byName = await search('name=Searchable');
    expect(byName.some((event) => event.id === target.id)).toBe(true);
    const byVenue = await search('venue=Pune');
    expect(byVenue.some((event) => event.id === target.id)).toBe(true);
    const byCategory = await search('category=conference');
    expect(byCategory.some((event) => event.id === target.id)).toBe(true);
    const byPrice = await search('minPrice=500&maxPrice=600');
    expect(byPrice.some((event) => event.id === target.id)).toBe(true);
    const byDate = await search(
      `from=${encodeURIComponent(new Date(Date.now() + 30 * 86_400_000).toISOString())}`
      + `&to=${encodeURIComponent(new Date(Date.now() + 50 * 86_400_000).toISOString())}`,
    );
    expect(byDate.some((event) => event.id === target.id)).toBe(true);
    const combined = await search('name=Searchable&venue=Pune&category=conference&minPrice=500&maxPrice=600');
    expect(combined.some((event) => event.id === target.id)).toBe(true);
    const noMatch = await search('name=ThisNameCannotExistAnywhere');
    expect(noMatch.some((event) => event.id === target.id)).toBe(false);
  });

  it('rejects invalid search ranges with 400', async () => {
    const badDates = await api().get('/api/events/search?from=2027-02-01T00:00:00Z&to=2027-01-01T00:00:00Z')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badDates.status).toBe(400);
    const badPrices = await api().get('/api/events/search?minPrice=500&maxPrice=100')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badPrices.status).toBe(400);
  });

  it('updates an event and rejects a duplicate code on update', async () => {
    const first = await createEvent(adminToken, { name: 'Update Me' });
    const second = await createEvent(adminToken, { name: 'Other Event' });

    const ok = await api().put(`/api/events/${first.id}`).set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated Name', venue: 'New Venue', ticket_price: 899 });
    expect(ok.status).toBe(200);
    expect(ok.body.name).toBe('Updated Name');
    expect(ok.body.ticket_price).toBe(899);

    const duplicate = await api().put(`/api/events/${first.id}`)
      .set('Authorization', `Bearer ${adminToken}`).send({ event_code: second.event_code });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('DUPLICATE_EVENT_CODE');
  });

  it('protects event update, delete and add-seats with admin authorization', async () => {
    const event = await createEvent(adminToken);
    expect((await api().put(`/api/events/${event.id}`).set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hack' })).status).toBe(403);
    expect((await api().delete(`/api/events/${event.id}`).set('Authorization', `Bearer ${userToken}`)).status).toBe(403);
    expect((await api().post(`/api/events/${event.id}/add-seats`).set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 5 })).status).toBe(403);
  });

  it('adds seats for admins and rejects invalid seat counts', async () => {
    const event = await createEvent(adminToken, { total_seats: 10 });
    const ok = await api().post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`).send({ seats: 50 });
    expect(ok.status).toBe(200);
    expect(ok.body.total_seats).toBe(60);
    expect(ok.body.available_seats).toBe(60);

    const invalid = await api().post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`).send({ seats: 0 });
    expect(invalid.status).toBe(400);
  });

  it('deletes an event as admin so it no longer appears in listings', async () => {
    const event = await createEvent(adminToken, { name: 'Delete Me' });
    const response = await api().delete(`/api/events/${event.id}`).set('Authorization', `Bearer ${adminToken}`);
    expect(response.status).toBe(200);
    const listing = await api().get('/api/events').set('Authorization', `Bearer ${userToken}`);
    expect(listing.body.data.some((item: any) => item.id === event.id)).toBe(false);
    const secondDelete = await api().delete(`/api/events/${event.id}`).set('Authorization', `Bearer ${adminToken}`);
    expect(secondDelete.status).toBe(404);
  });
});

// Small helper to register fixtures created directly in a test for cleanup.
import { trackedEvents } from './helpers';
function trackedPush(id: string) { trackedEvents.push(id); }
