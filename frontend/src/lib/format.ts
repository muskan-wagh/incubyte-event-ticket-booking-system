export const money = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);

export const dateTime = (value: string) =>
  new Intl.DateTimeFormat('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
  }).format(new Date(value));

export const dateLong = (value: string) =>
  new Intl.DateTimeFormat('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date(value));

export const timeOnly = (value: string) =>
  new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit', minute: '2-digit', hour12: true,
  }).format(new Date(value));

export const categoryLabel = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

export interface EventStatus {
  label: string;
  tone: 'open' | 'low' | 'closed';
}

export function eventStatus(event: {
  has_started: boolean;
  is_sold_out: boolean;
  available_seats: number;
}): EventStatus {
  if (event.has_started) return { label: 'Event started', tone: 'closed' };
  if (event.is_sold_out || event.available_seats === 0) return { label: 'Sold out', tone: 'closed' };
  if (event.available_seats <= 10) {
    return { label: `Only ${event.available_seats} seats left`, tone: 'low' };
  }
  return { label: `${event.available_seats} seats available`, tone: 'open' };
}
