import type { z } from 'zod';
import { badRequest } from './errors';

/** Parse input with a zod schema or throw a 400 with field-level details. */
export function parseOrThrow<S extends z.ZodTypeAny>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw badRequest('Validation failed', result.error.flatten());
  }
  return result.data;
}
