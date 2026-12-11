import { env, supabaseBaseUrl } from '../config/env';
import { mapRestError } from '../lib/errors';

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  jwt?: string;
  prefer?: string;
  params?: Record<string, string | undefined>;
}

export interface RestMeta<T> {
  data: T;
  total: number;
}

function buildUrl(path: string, params?: Record<string, string | undefined>): string {
  const url = new URL(`${supabaseBaseUrl}/rest/v1/${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

async function request(path: string, options: RequestOptions = {}): Promise<Response> {
  const headers: Record<string, string> = {
    apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
  };
  if (options.jwt) headers.Authorization = `Bearer ${options.jwt}`;
  if (options.prefer) headers.Prefer = options.prefer;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.params), {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw mapRestError(502, { message: 'Database is unreachable' });
  }

  if (!response.ok) {
    let payload: unknown = {};
    try { payload = await response.json(); } catch { /* empty body */ }
    throw mapRestError(response.status, payload);
  }
  return response;
}

/** Execute a PostgREST request and return the parsed body. */
export async function rest<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await request(path, options);
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

/** Like rest(), but also returns the exact total from Content-Range for pagination. */
export async function restPage<T = unknown>(
  path: string,
  options: RequestOptions = {},
): Promise<RestMeta<T[]>> {
  const response = await request(path, { ...options, prefer: 'count=exact' });
  const text = await response.text();
  const data = (text ? JSON.parse(text) : []) as T[];
  const range = response.headers.get('content-range') ?? '';
  const total = Number(range.split('/')[1] ?? data.length);
  return { data, total: Number.isFinite(total) ? total : data.length };
}

/** Call a PostgreSQL SECURITY DEFINER function through PostgREST rpc/. */
export async function rpc<T = unknown>(
  name: string,
  args: Record<string, unknown>,
  jwt?: string,
): Promise<T> {
  return rest<T>(`rpc/${name}`, { method: 'POST', body: args, jwt });
}

/** Call a Supabase Auth (GoTrue) endpoint with the anon key (or optional service key). */
export async function authRequest<T = unknown>(
  path: string,
  body: unknown,
  useServiceKey = false,
): Promise<{ status: number; body: T }> {
  const key = useServiceKey && env.SUPABASE_SERVICE_ROLE_KEY
    ? env.SUPABASE_SERVICE_ROLE_KEY
    : env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const response = await fetch(`${supabaseBaseUrl}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let payload: T;
  try { payload = await response.json() as T; }
  catch { payload = {} as T; }
  return { status: response.status, body: payload };
}
