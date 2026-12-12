import type {
  AuthResponse, Booking, EventInput, EventItem, Paged, SearchParams, User,
} from './types';

// Vite inlines this at build time. Local dev may fall back to the default
// backend port; a production build without the variable fails with a clear
// in-app error instead of silently calling localhost.
const API_URL = (
  import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:4000' : '')
).replace(/\/$/, '');

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string } = {},
): Promise<T> {
  if (!API_URL) {
    throw new ApiClientError(0, 'CONFIG_ERROR', 'Backend URL is not configured (VITE_API_URL).');
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiClientError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection.');
  }

  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const error = payload?.error ?? {};
    throw new ApiClientError(
      response.status,
      error.code ?? 'REQUEST_FAILED',
      error.message ?? 'Something went wrong. Please try again.',
      error.details,
    );
  }
  return payload as T;
}

function query(params: object): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if ((typeof value === 'string' || typeof value === 'number') && value !== '') {
      search.set(key, String(value));
    }
  });
  const result = search.toString();
  return result ? `?${result}` : '';
}

export const api = {
  register: (body: { email: string; password: string; full_name?: string }) =>
    request<AuthResponse>('/api/auth/register', { method: 'POST', body }),

  login: (body: { email: string; password: string }) =>
    request<AuthResponse>('/api/auth/login', { method: 'POST', body }),

  me: (token: string) =>
    request<{ user: User }>('/api/auth/me', { token }),

  listEvents: (token: string, page = 1, limit = 12, all = false) =>
    request<Paged<EventItem>>(`/api/events${query({ page, limit, all: all ? 'true' : undefined })}`, { token }),

  getEvent: (token: string, id: string) =>
    request<EventItem>(`/api/events/${encodeURIComponent(id)}`, { token }),

  searchEvents: (token: string, params: SearchParams) =>
    request<Paged<EventItem>>(`/api/events/search${query(params)}`, { token }),

  createEvent: (token: string, body: EventInput) =>
    request<EventItem>('/api/events', { method: 'POST', body, token }),

  updateEvent: (token: string, id: string, body: Partial<EventInput>) =>
    request<EventItem>(`/api/events/${id}`, { method: 'PUT', body, token }),

  deleteEvent: (token: string, id: string) =>
    request<{ message: string; id: string }>(`/api/events/${id}`, { method: 'DELETE', token }),

  addSeats: (token: string, id: string, seats: number) =>
    request<EventItem>(`/api/events/${id}/add-seats`, { method: 'POST', body: { seats }, token }),

  book: (token: string, id: string, tickets: number) =>
    request<{ booking: Booking; available_seats: number }>(
      `/api/events/${id}/book`, { method: 'POST', body: { tickets }, token },
    ),

  myBookings: (token: string, includeCancelled = false) =>
    request<{ data: Booking[] }>(
      `/api/bookings/me${query({ include_cancelled: includeCancelled ? 'true' : undefined })}`,
      { token },
    ),

  cancelBooking: (token: string, id: string) =>
    request<{ booking: Booking; restored_tickets: number }>(
      `/api/bookings/${id}/cancel`, { method: 'POST', token },
    ),
};

export function describeError(error: unknown): string {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}
