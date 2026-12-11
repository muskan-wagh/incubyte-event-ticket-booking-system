import { z } from 'zod';

const eventCode = z.string().trim().min(3).max(32)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$/, 'Use 3-32 letters, digits, underscores or hyphens');

const category = z.enum(['concert', 'conference', 'sports', 'theatre', 'other']);

export const createEventSchema = z.object({
  event_code: eventCode,
  name: z.string().trim().min(1).max(200),
  venue: z.string().trim().min(1).max(200),
  category,
  starts_at: z.string().datetime({ offset: true }),
  ticket_price: z.coerce.number().finite().nonnegative(),
  total_seats: z.coerce.number().int().nonnegative(),
});

export const updateEventSchema = createEventSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Provide at least one field to update' },
);

export const searchSchema = z.object({
  name: z.string().trim().max(200).optional(),
  venue: z.string().trim().max(200).optional(),
  category: category.optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  minPrice: z.coerce.number().finite().nonnegative().optional(),
  maxPrice: z.coerce.number().finite().nonnegative().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(12),
}).refine((v) => !v.from || !v.to || new Date(v.from) <= new Date(v.to), {
  message: 'from must be before or equal to to', path: ['from'],
}).refine((v) => v.minPrice === undefined || v.maxPrice === undefined || v.minPrice <= v.maxPrice, {
  message: 'minPrice must be less than or equal to maxPrice', path: ['minPrice'],
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(12),
});

export const bookSchema = z.object({
  tickets: z.number().int().min(1, 'Ticket count must be a whole number of at least 1'),
});

export const addSeatsSchema = z.object({
  seats: z.number().int().min(1, 'Seat count must be a whole number of at least 1'),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchInput = z.infer<typeof searchSchema>;
