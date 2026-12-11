import { afterAll, describe, expect, it } from 'vitest';
import { api, cleanupEvents, registerUser, uniqueCode } from './helpers';

describe('Authentication and JWT authorization', () => {
  afterAll(cleanupEvents);

  it('registers a user and returns a JWT with the user role', async () => {
    const email = `auth-${Date.now()}@example.test`;
    const response = await api().post('/api/auth/register').send({
      email, password: 'StrongPass1', full_name: 'New User',
    });
    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe(email);
    expect(response.body.user.role).toBe('user');
    expect(response.body.access_token).toBeTruthy();
    expect(response.body.refresh_token).toBeTruthy();
  });

  it('never honours a client-supplied admin role during registration', async () => {
    const response = await api().post('/api/auth/register').send({
      email: `role-${Date.now()}@example.test`, password: 'StrongPass1', role: 'admin',
    });
    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe('user');
  });

  it('rejects an invalid email and a short password with 400', async () => {
    const badEmail = await api().post('/api/auth/register').send({ email: 'nope', password: 'StrongPass1' });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.error.code).toBe('VALIDATION_ERROR');

    const badPassword = await api().post('/api/auth/register').send({
      email: `weak-${Date.now()}@example.test`, password: 'short',
    });
    expect(badPassword.status).toBe(400);
  });

  it('rejects duplicate email registration with 409 EMAIL_TAKEN', async () => {
    const { email } = await registerUser();
    const response = await api().post('/api/auth/register').send({ email, password: 'StrongPass1' });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('logs in with valid credentials and rejects a wrong password', async () => {
    const { email } = await registerUser();
    const good = await api().post('/api/auth/login').send({ email, password: 'TestPass123' });
    expect(good.status).toBe(200);
    expect(good.body.access_token).toBeTruthy();

    const bad = await api().post('/api/auth/login').send({ email, password: 'WrongPassword1' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects missing and malformed bearer tokens on protected routes', async () => {
    const missing = await api().get('/api/events');
    expect(missing.status).toBe(401);

    const malformed = await api().get('/api/events').set('Authorization', 'Bearer not-a-jwt');
    expect(malformed.status).toBe(401);
  });

  it('allows a valid JWT to read events and denies non-admins admin endpoints', async () => {
    const { token } = await registerUser();
    const listing = await api().get('/api/events').set('Authorization', `Bearer ${token}`);
    expect(listing.status).toBe(200);

    const create = await api().post('/api/events').set('Authorization', `Bearer ${token}`).send({
      event_code: uniqueCode('ADM'), name: 'Nope', venue: 'Here', category: 'concert',
      starts_at: new Date(Date.now() + 86_400_000).toISOString(), ticket_price: 10, total_seats: 5,
    });
    expect(create.status).toBe(403);
    expect(create.body.error.code).toBe('FORBIDDEN');
  });
});
