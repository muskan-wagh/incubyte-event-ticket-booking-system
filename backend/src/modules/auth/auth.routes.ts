import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { rest } from '../../db/supabase';
import { parseOrThrow } from '../../lib/validate';
import { loginSchema, registerSchema } from './auth.schema';
import { login, register } from './auth.service';

const router = Router();

// Session restore for the SPA. Role comes from public.incubyte_profiles, never the client.
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const rows = await rest<Array<{ id: string; email: string; full_name: string; role: string }>>(
      'incubyte_profiles',
      {
        jwt: req.accessToken!,
        params: { id: `eq.${encodeURIComponent(req.user!.id)}`, select: 'id,email,full_name,role', limit: '1' },
      },
    );
    const profile = rows?.[0];
    res.status(200).json({
      user: {
        id: req.user!.id,
        email: profile?.email ?? '',
        full_name: profile?.full_name ?? '',
        role: profile?.role === 'admin' ? 'admin' : 'user',
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const input = parseOrThrow(registerSchema, req.body);
    const result = await register(input);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const input = parseOrThrow(loginSchema, req.body);
    const result = await login(input);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

export default router;
