import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { cancelBooking, getMyBookings } from './bookings.service';

const router = Router();

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const includeCancelled = req.query.include_cancelled === 'true';
    res.status(200).json({ data: await getMyBookings(req.accessToken!, req.user!.id, includeCancelled) });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    res.status(200).json(await cancelBooking(req.params.id, req.user!.id, req.accessToken!));
  } catch (error) {
    next(error);
  }
});

export default router;
