/** Stable application error type shared by services and the HTTP error handler. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new ApiError(400, 'VALIDATION_ERROR', message, details);
export const unauthorized = (message = 'Authentication required') =>
  new ApiError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = 'You are not allowed to perform this action') =>
  new ApiError(403, 'FORBIDDEN', message);
export const notFound = (message = 'Resource not found') =>
  new ApiError(404, 'NOT_FOUND', message);

const MAPPED_MESSAGES: Record<string, { status: number; code: string; message?: string }> = {
  INVALID_TICKET_COUNT: { status: 400, code: 'VALIDATION_ERROR', message: 'Ticket count must be a whole number of at least 1' },
  INVALID_SEAT_COUNT: { status: 400, code: 'VALIDATION_ERROR', message: 'Seat count must be a whole number of at least 1' },
  INVALID_TICKET_PRICE: { status: 400, code: 'VALIDATION_ERROR', message: 'Ticket price must be a non-negative number' },
  INVALID_START_DATE: { status: 400, code: 'VALIDATION_ERROR', message: 'A valid event date and time is required' },
  EVENT_NOT_FOUND: { status: 404, code: 'NOT_FOUND', message: 'Event not found' },
  BOOKING_NOT_FOUND: { status: 404, code: 'NOT_FOUND', message: 'Booking not found' },
  NOT_BOOKING_OWNER: { status: 403, code: 'FORBIDDEN', message: 'Only the booking owner can cancel this booking' },
  ADMIN_REQUIRED: { status: 403, code: 'FORBIDDEN', message: 'Administrator access required' },
  ROLE_CHANGE_FORBIDDEN: { status: 403, code: 'FORBIDDEN', message: 'Roles cannot be changed through the API' },
  INSUFFICIENT_SEATS: { status: 409, code: 'INSUFFICIENT_SEATS', message: 'Not enough seats available' },
  EVENT_ALREADY_STARTED: { status: 409, code: 'EVENT_ALREADY_STARTED', message: 'This event has already started' },
  ALREADY_CANCELLED: { status: 409, code: 'ALREADY_CANCELLED', message: 'This booking has already been cancelled' },
  INVALID_SEAT_REDUCTION: { status: 409, code: 'INVALID_SEAT_REDUCTION', message: 'Cannot reduce seats below the number already sold' },
};

/** Translate a PostgREST/PostgreSQL error body into a clear HTTP error. */
export function mapRestError(status: number, body: unknown): ApiError {
  const payload = (body ?? {}) as Record<string, unknown>;
  const rawMessage = String(payload.message ?? payload.hint ?? payload.details ?? '');
  const token = rawMessage.split(':')[0].trim().toUpperCase();
  const mapped = MAPPED_MESSAGES[token];
  if (mapped) return new ApiError(mapped.status, mapped.code, mapped.message ?? rawMessage, payload);

  const dbCode = String(payload.code ?? '');
  if (dbCode === '23505') {
    if (/event_code/i.test(rawMessage)) {
      return new ApiError(409, 'DUPLICATE_EVENT_CODE', 'An event with this event code already exists');
    }
    if (/incubyte_profiles_email|profiles_email|users_email/i.test(rawMessage)) {
      return new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }
    return new ApiError(409, 'CONFLICT', 'A record with these details already exists');
  }
  if (dbCode === '42501') return forbidden();
  if (['22023', '22P02', '23514', '23502'].includes(dbCode)) return badRequest(rawMessage || 'Invalid input');
  if (dbCode === 'P0002') return notFound(rawMessage || 'Resource not found');
  if (dbCode === 'P0001') return new ApiError(409, 'CONFLICT', rawMessage || 'Request conflicts with current state');

  switch (status) {
    case 400: return badRequest(rawMessage || 'Invalid request');
    case 401: return unauthorized();
    case 403: return forbidden();
    case 404: return notFound();
    case 409: return new ApiError(409, 'CONFLICT', rawMessage || 'Request conflicts with current state');
    default: return new ApiError(502, 'UPSTREAM_ERROR', 'Database request failed');
  }
}

/** Translate a Supabase Auth (GoTrue) error into a clear HTTP error. */
export function mapAuthError(status: number, body: unknown, intent: 'register' | 'login'): ApiError {
  const payload = (body ?? {}) as Record<string, unknown>;
  const message = String(payload.message ?? payload.msg ?? payload.error_description ?? '').trim();
  const lower = message.toLowerCase();

  if (intent === 'register') {
    if (/already registered|already exists|duplicate/i.test(lower)) {
      return new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }
    if (/password|email|weak|invalid/i.test(lower)) return badRequest(message || 'Invalid registration details');
  } else {
    if (/invalid login|invalid credentials|email or password|bad login/i.test(lower) || status === 401) {
      return new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }
    if (/not confirmed|confirm/i.test(lower)) {
      return new ApiError(403, 'EMAIL_NOT_CONFIRMED', 'Please confirm your email before logging in');
    }
  }
  if (status >= 400 && status < 500) return badRequest(message || 'Invalid authentication request');
  return new ApiError(502, 'AUTH_UPSTREAM_ERROR', 'Authentication service is unavailable');
}
