import { Router } from 'express';
import { parseOrThrow } from '../../lib/validate';
import { loginSchema, registerSchema } from './auth.schema';
import { login, register } from './auth.service';

const router = Router();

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
