import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { EventItem, Booking } from '../api/types';

vi.mock('../api/client', () => ({
  api: {
    me: vi.fn().mockResolvedValue({ user: { id: 'u1', email: 'a@b.test', full_name: 'A', role: 'user' } }),
    login: vi.fn(),
    register: vi.fn(),
    listEvents: vi.fn().mockResolvedValue({ data: [], meta: { page: 1, limit: 12, total: 0 } }),
    myBookings: vi.fn(),
  },
  ApiClientError: class extends Error {
    status: number;
    code: string;
    constructor(status: number, code: string, message: string) {
      super(message); this.status = status; this.code = code;
    }
  },
  describeError: (error: unknown) => (error instanceof Error ? error.message : 'Error'),
}));

import { api } from '../api/client';
import { EventCard } from '../components/EventCard';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { Register } from '../pages/Register';
import { MyBookings } from '../pages/MyBookings';
import { Admin } from '../pages/Admin';

const baseEvent: EventItem = {
  id: 'e1', event_code: 'TEST-001', name: 'Test Event', venue: 'Hall',
  category: 'conference', starts_at: new Date(Date.now() + 86_400_000).toISOString(),
  ticket_price: 100, total_seats: 10, available_seats: 5,
  is_sold_out: false, has_started: false,
};

function withProviders(element: ReactNode) {
  return render(
    <MemoryRouter>
      <AuthProvider><ToastProvider>{element}</ToastProvider></AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe('EventCard', () => {
  it('disables the book button for sold-out events', () => {
    render(<EventCard event={{ ...baseEvent, available_seats: 0, is_sold_out: true }} onBook={() => {}} />);
    expect(screen.getByRole('button', { name: /Book tickets for Test Event/i })).toBeDisabled();
    expect(screen.getByTestId('status-e1')).toHaveTextContent('Sold out');
  });

  it('disables the book button for events that already started', () => {
    render(<EventCard event={{ ...baseEvent, has_started: true }} onBook={() => {}} />);
    expect(screen.getByRole('button', { name: /Book tickets for Test Event/i })).toBeDisabled();
    expect(screen.getByText('Event started')).toBeInTheDocument();
  });

  it('lets the user choose a quantity up to the available seats', async () => {
    const user = userEvent.setup();
    render(<EventCard event={{ ...baseEvent, available_seats: 2 }} onBook={() => {}} />);
    const increase = screen.getByRole('button', { name: 'Increase ticket quantity' });
    await user.click(increase);
    await user.click(increase);
    expect(screen.getByLabelText('Number of tickets')).toHaveValue(2);
    expect(increase).toBeDisabled();
  });
});

describe('Forms and lists', () => {
  it('shows inline validation errors on the registration form', async () => {
    const user = userEvent.setup();
    withProviders(<Register />);
    await user.click(screen.getByRole('button', { name: /Create account/i }));
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('At least 8 characters'), 'StrongPass1');
    await user.type(screen.getByPlaceholderText('Repeat your password'), 'Different123');
    await user.click(screen.getByRole('button', { name: /Create account/i }));
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
  });

  it('shows Cancel only for bookings that can still be cancelled', async () => {
    localStorage.setItem('incubyte_token', 'fake-token');
    const booking = (id: string, can_cancel: boolean): Booking => ({
      id, event_id: 'e1',
      event: { id: 'e1', name: `Event ${id}`, venue: 'Hall', category: 'conference', starts_at: baseEvent.starts_at },
      tickets: 1, unit_price: 100, total_price: 100,
      booked_at: new Date().toISOString(), status: 'confirmed', cancelled_at: null, can_cancel,
    });
    vi.mocked(api.myBookings).mockResolvedValue({ data: [booking('a', true), booking('b', false)] });

    withProviders(<MyBookings />);
    expect(await screen.findByText('Event a')).toBeInTheDocument();
    const cancelButtons = screen.getAllByRole('button', { name: 'Cancel booking' });
    expect(cancelButtons).toHaveLength(1);
  });

  it('renders the admin dashboard with an add-event action', async () => {
    localStorage.setItem('incubyte_token', 'fake-token');
    vi.mocked(api.me).mockResolvedValueOnce({
      user: { id: 'u1', email: 'a@b.test', full_name: 'A', role: 'admin' },
    });
    withProviders(<Admin />);
    expect(await screen.findByRole('button', { name: /Add event/i })).toBeInTheDocument();
  });
});
