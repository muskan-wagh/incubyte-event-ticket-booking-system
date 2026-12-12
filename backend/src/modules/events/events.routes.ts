import { Router } from 'express';
import { requireAdmin, requireAuth } from '../../middleware/auth';
import { parseOrThrow } from '../../lib/validate';
import {
  addSeatsSchema,
  bookSchema,
  createEventSchema,
  paginationSchema,
  searchSchema,
  updateEventSchema,
} from './events.schema';
import {
  addSeats,
  archiveEvent,
  bookEvent,
  createEvent,
  getEvent,
  listEvents,
  searchEvents,
  updateEvent,
} from './events.service';

const router = Router();

// Search is declared before any /:id route.
router.get('/search', requireAuth, async (req, res, next) => {
  try {
    const query = parseOrThrow(searchSchema, req.query);
    res.status(200).json(await searchEvents(req.accessToken!, query));
  } catch (error) {
    next(error);
  }
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { page, limit } = parseOrThrow(paginationSchema, req.query);
    res.status(200).json(await listEvents(
      req.accessToken!, page, limit, req.query.all === 'true' && req.user?.role === 'admin',
    ));
  } catch (error) {
    next(error);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    res.status(200).json(await getEvent(req.accessToken!, req.params.id));
  } catch (error) {
    next(error);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const input = parseOrThrow(createEventSchema, req.body);
    const event = await createEvent(input, req.user!.id, req.accessToken!);
    res.status(201).json(event);
  } catch (error) {
    next(error);
  }
});

router.put('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const input = parseOrThrow(updateEventSchema, req.body);
    const event = await updateEvent(input, req.params.id, req.user!.id, req.accessToken!);
    res.status(200).json(event);
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    await archiveEvent(req.params.id, req.user!.id, req.accessToken!);
    res.status(200).json({ message: 'Event archived', id: req.params.id });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/book', requireAuth, async (req, res, next) => {
  try {
    const { tickets } = parseOrThrow(bookSchema, req.body);
    res.status(201).json(await bookEvent(req.params.id, req.user!.id, tickets, req.accessToken!));
  } catch (error) {
    next(error);
  }
});

router.post('/:id/add-seats', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { seats } = parseOrThrow(addSeatsSchema, req.body);
    res.status(200).json(await addSeats(req.params.id, seats, req.user!.id, req.accessToken!));
  } catch (error) {
    next(error);
  }
});

export default router;
