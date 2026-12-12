import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import type { EventItem, Booking } from '../api/types';

vi.mock('../api/client', () => ({
  api: {
    me: vi.fn().mockResolvedValue({ user: { id: 'u1', email: 'a@b.test', full_name: 'A', role: 'user' } }),
    login: vi.fn(),
    register: vi.fn(),
    listEvents: vi.fn().mockResolvedValue({ data: [], meta: { page: 1, limit: 12, total: 0 } }),
    getEvent: vi.fn(),
    book: vi.fn(),
    myBookings: vi.fn(),
    cancelBooking: vi.fn(),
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
import { EventDetails } from '../pages/EventDetails';
import { MyBookings } from '../pages/MyBookings';
import { Admin } from '../pages/Admin';

const baseEvent: EventItem = {
  id: 'e1', event_code: 'TEST-001', name: 'Test Event', venue: 'Hall',
  category: 'conference', starts_at: new Date(Date.now() + 86_400_000).toISOString(),
  ticket_price: 100, total_seats: 10, available_seats: 5,
  is_sold_out: false, has_started: false,
};

const secondEvent: EventItem = {
  ...baseEvent, id: 'e2', event_code: 'TEST-002', name: 'Second Event', venue: 'Arena',
};

function DetailsProbe() {
  const { id } = useParams();
  return <p>Details id: {id}</p>;
}

function makeBooking(id: string, can_cancel: boolean): Booking {
  return {
    id, event_id: 'e1',
    event: { id: 'e1', name: `Event ${id}`, venue: 'Hall', category: 'conference', starts_at: baseEvent.starts_at },
    tickets: 1, unit_price: 100, total_price: 100,
    booked_at: new Date().toISOString(), status: 'confirmed', cancelled_at: null, can_cancel,
  };
}

function withProviders(element: ReactNode) {
  return render(
    <MemoryRouter>
      <AuthProvider><ToastProvider>{element}</ToastProvider></AuthProvider>
    </MemoryRouter>,
  );
}

function renderCard(event: EventItem, onBook = () => {}) {
  return render(
    <MemoryRouter>
      <EventCard event={event} onBook={onBook} />
    </MemoryRouter>,
  );
}

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe('EventCard', () => {
  it('disables the book button for sold-out events', () => {
    renderCard({ ...baseEvent, available_seats: 0, is_sold_out: true });
    expect(screen.getByRole('button', { name: /Book tickets for Test Event/i })).toBeDisabled();
    expect(screen.getByTestId('status-e1')).toHaveTextContent('Sold out');
  });

  it('disables the book button for events that already started', () => {
    renderCard({ ...baseEvent, has_started: true });
    const bookButton = screen.getByRole('button', { name: /Book tickets for Test Event/i });
    expect(bookButton).toBeDisabled();
    expect(bookButton).toHaveTextContent('Event started');
  });

  it('lets the user choose a quantity up to the available seats', async () => {
    const user = userEvent.setup();
    renderCard({ ...baseEvent, available_seats: 2 });
    const increase = screen.getByRole('button', { name: 'Increase ticket quantity' });
    await user.click(increase);
    await user.click(increase);
    expect(screen.getByLabelText('Number of tickets')).toHaveValue(2);
    expect(increase).toBeDisabled();
  });

  it.each([
    [baseEvent, 'e1'],
    [secondEvent, 'e2'],
  ])('opens the matching details route when $name is clicked', async (event, expectedId) => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/events']}>
        <Routes>
          <Route path="/events" element={<EventCard event={event} onBook={() => {}} />} />
          <Route path="/events/:id" element={<DetailsProbe />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('link', { name: `View details for ${event.name}` }));
    expect(screen.getByText(`Details id: ${expectedId}`)).toBeInTheDocument();
  });
});

describe('EventDetails', () => {
  it('loads an event by id and shows its full information', async () => {
    localStorage.setItem('incubyte_token', 'fake-token');
    vi.mocked(api.getEvent).mockResolvedValue(baseEvent);

    render(
      <MemoryRouter initialEntries={['/events/e1']}>
        <AuthProvider>
          <ToastProvider>
            <Routes><Route path="/events/:id" element={<EventDetails />} /></Routes>
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Test Event' })).toBeInTheDocument();
    expect(api.getEvent).toHaveBeenCalledWith('fake-token', 'e1');
    expect(screen.getAllByText('Hall').length).toBeGreaterThan(0);
    expect(screen.getAllByText('TEST-001').length).toBeGreaterThan(0);
    expect(screen.getByText('Only 5 seats left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Book tickets' })).toBeEnabled();
  });

  it('opens the booking confirmation from the details page', async () => {
    localStorage.setItem('incubyte_token', 'fake-token');
    vi.mocked(api.getEvent).mockResolvedValue(baseEvent);
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/events/e1']}>
        <AuthProvider>
          <ToastProvider>
            <Routes><Route path="/events/:id" element={<EventDetails />} /></Routes>
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: 'Book tickets' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm booking' })).toBeInTheDocument();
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
    vi.mocked(api.myBookings).mockResolvedValue({ data: [makeBooking('a', true), makeBooking('b', false)] });

    withProviders(<MyBookings />);
    expect(await screen.findByText('Event a')).toBeInTheDocument();
    const cancelButtons = screen.getAllByRole('button', { name: 'Cancel booking' });
    expect(cancelButtons).toHaveLength(1);
  });

  it('removes a booking from the list after it is cancelled', async () => {
    localStorage.setItem('incubyte_token', 'fake-token');
    const booking = makeBooking('a', true);
    vi.mocked(api.myBookings)
      .mockResolvedValueOnce({ data: [booking] })
      .mockResolvedValueOnce({ data: [] });
    vi.mocked(api.cancelBooking).mockResolvedValue({
      booking: { ...booking, status: 'cancelled', can_cancel: false }, restored_tickets: 1,
    });

    withProviders(<MyBookings />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    await user.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    await waitFor(() => expect(screen.queryByText('Event a')).not.toBeInTheDocument());
    expect(api.cancelBooking).toHaveBeenCalledWith('fake-token', 'a');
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
