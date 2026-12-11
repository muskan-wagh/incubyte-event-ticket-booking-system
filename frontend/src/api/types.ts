export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'user' | 'admin';
}

export interface EventItem {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: 'concert' | 'conference' | 'sports' | 'theatre' | 'other';
  starts_at: string;
  ticket_price: number;
  total_seats: number;
  available_seats: number;
  is_sold_out: boolean;
  has_started: boolean;
  created_at?: string;
}

export interface Paged<T> {
  data: T[];
  meta: { page: number; limit: number; total: number };
}

export interface Booking {
  id: string;
  event_id: string;
  event: Pick<EventItem, 'id' | 'name' | 'venue' | 'category' | 'starts_at'> | null;
  tickets: number;
  unit_price: number;
  total_price: number;
  booked_at: string;
  status: 'confirmed' | 'cancelled';
  cancelled_at: string | null;
  can_cancel: boolean;
}

export interface AuthResponse {
  user: User;
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export interface EventInput {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: number;
  total_seats: number;
}

export interface SearchParams {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
  page?: number;
  limit?: number;
}
