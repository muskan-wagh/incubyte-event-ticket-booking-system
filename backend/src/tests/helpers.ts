import request from 'supertest';
import { expect } from 'vitest';
import { app } from '../app';
import { env } from '../config/env';

export const api = () => request(app);

export const trackedEvents: string[] = [];
let adminTokenCache: string | null = null;

export function uniqueCode(prefix = 'TST'): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`.slice(0, 32);
}

// Reuse a tiny pool of two users: enough to test ownership, but avoids
// Supabase Auth signup rate limits when the suite is run repeatedly.
const userPool: Array<{ token: string; email: string; id: string }> = [];
let poolCursor = 0;

export async function registerUser(): Promise<{ token: string; email: string; id: string }> {
  if (userPool.length >= 2) {
    const user = userPool[poolCursor % userPool.length];
    poolCursor += 1;
    return user;
  }

  const email = `test-${Date.now()}-${Math.floor(Math.random() * 100000)}@example.test`;
  const password = 'TestPass123';
  let response = await api().post('/api/auth/register').send({ email, password, full_name: 'Test User' });
  for (let attempt = 0; attempt < 3 && response.status !== 201; attempt += 1) {
    // Auth providers may rate-limit signups; back off before retrying.
    await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
    response = await api().post('/api/auth/register').send({ email, password, full_name: 'Test User' });
  }
  expect(response.status).toBe(201);
  expect(response.body.access_token).toBeTruthy();
  const user = { token: response.body.access_token, email, id: response.body.user.id };
  userPool.push(user);
  return user;
}

export async function loginAsAdmin(): Promise<string> {
  if (adminTokenCache) return adminTokenCache;
  const response = await api().post('/api/auth/login').send({
    email: env.TEST_ADMIN_EMAIL,
    password: env.TEST_ADMIN_PASSWORD,
  });
  expect(response.status).toBe(200);
  adminTokenCache = response.body.access_token as string;
  return adminTokenCache;
}

export async function loginAsUser(): Promise<string> {
  const response = await api().post('/api/auth/login').send({
    email: 'user@incubyte.test',
    password: 'User@12345',
  });
  expect(response.status).toBe(200);
  return response.body.access_token as string;
}

export async function createEvent(
  adminToken: string,
  overrides: Record<string, unknown> = {},
): Promise<any> {
  const body = {
    event_code: uniqueCode(),
    name: 'Test Event',
    venue: 'Test Venue',
    category: 'conference',
    starts_at: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    ticket_price: 100,
    total_seats: 10,
    ...overrides,
  };
  const response = await api().post('/api/events').set('Authorization', `Bearer ${adminToken}`).send(body);
  expect(response.status).toBe(201);
  trackedEvents.push(response.body.id);
  return response.body;
}

export async function cleanupEvents(): Promise<void> {
  if (!trackedEvents.length) return;
  try {
    const admin = await loginAsAdmin();
    for (const id of trackedEvents) {
      await api().delete(`/api/events/${id}`).set('Authorization', `Bearer ${admin}`);
    }
  } catch {
    // Cleanup is best-effort; fixtures use unique codes and do not affect other runs.
  }
  trackedEvents.length = 0;
}

export async function makePast(eventId: string, adminToken: string): Promise<void> {
  const response = await api()
    .put(`/api/events/${eventId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ starts_at: new Date(Date.now() - 86_400_000).toISOString() });
  expect(response.status).toBe(200);
}
