import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

// Allow running from the repo root, from backend/, or from any test working dir.
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '..', '.env') });

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(10),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  TEST_ADMIN_EMAIL: z.string().email().default('admin@incubyte.test'),
  TEST_ADMIN_PASSWORD: z.string().min(8).default('Admin@12345'),
});

export const env = schema.parse(process.env);

export const supabaseBaseUrl = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, '');
