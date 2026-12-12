import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { ApiError } from './lib/errors';
import authRoutes from './modules/auth/auth.routes';
import eventsRoutes from './modules/events/events.routes';
import bookingsRoutes from './modules/bookings/bookings.routes';

export function createApp() {
  const app = express();

  // Render terminates TLS at its proxy; trust one hop so rate limiting sees
  // the real client IP instead of the proxy address.
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({
    origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
    credentials: true,
  }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', rateLimit({
    windowMs: 60_000,
    limit: 1000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
  }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'incubyte-events-api' });
  });

  app.use('/api/auth', authRoutes);
  // /search must be registered before /:id so it is not captured as an id.
  app.use('/api/events', eventsRoutes);
  app.use('/api/bookings', bookingsRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found' } });
  });

  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (error instanceof ApiError) {
      res.status(error.status).json({
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      });
      return;
    }
    if (error instanceof SyntaxError && 'body' in error) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Malformed JSON body' } });
      return;
    }
    console.error('Unexpected error:', error);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
  });

  return app;
}

export const app = createApp();
