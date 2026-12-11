import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { supabaseBaseUrl } from '../config/env';
import { rest } from '../db/supabase';
import { forbidden, unauthorized } from '../lib/errors';

const JWKS = createRemoteJWKSet(new URL(`${supabaseBaseUrl}/auth/v1/.well-known/jwks.json`));

function extractToken(req: Request): string {
  const header = req.header('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) throw unauthorized();
  return token;
}

/**
 * Verify the Supabase-issued JWT (ES256 via JWKS) and load the authoritative
 * role from public.incubyte_profiles. Client-supplied role claims are never trusted.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractToken(req);
    let userId: string;
    try {
      const { payload } = await jwtVerify(token, JWKS, {
        issuer: `${supabaseBaseUrl}/auth/v1`,
        audience: 'authenticated',
      });
      if (!payload.sub) throw new Error('missing subject');
      userId = payload.sub;
    } catch {
      throw unauthorized('Invalid or expired token');
    }

    let role: 'user' | 'admin' = 'user';
    try {
      const rows = await rest<Array<{ role: string }>>(
        'incubyte_profiles',
        { params: { id: `eq.${encodeURIComponent(userId)}`, select: 'role' }, jwt: token },
      );
      if (rows?.[0]?.role === 'admin') role = 'admin';
    } catch {
      // A missing profile cannot grant elevated privileges.
      role = 'user';
    }

    req.user = { id: userId, role };
    req.accessToken = token;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== 'admin') return next(forbidden('Administrator access required'));
  next();
}
