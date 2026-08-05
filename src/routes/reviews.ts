import { Router } from 'express';
import { z } from 'zod';
import { Review, Property, Booking, User } from '../models/index.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { sendError } from '../utils/formatters.js';
import { createNotification } from '../services/notifications.js';

const router = Router();

const reviewSchema = z.object({
  propertyId: z.string(),
  bookingId: z.string(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});

router.get('/property/:propertyId', async (req, res) => {
  try {
    const reviews = await Review.find({ propertyId: req.params.propertyId }).sort({ createdAt: -1 });
    const users = await User.find({ _id: { $in: reviews.map((r) => r.userId) } }).select('name avatar');
    const userMap = Object.fromEntries(users.map((u) => [u._id.toString(), u]));
    res.json({
      success: true,
      data: reviews.map((r) => ({
        id: r._id.toString(),
        rating: r.rating,
        comment: r.comment,
        userName: userMap[r.userId.toString()]?.name ?? 'Guest',
        userAvatar: userMap[r.userId.toString()]?.avatar,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch {
    sendError(res, 500, 'Failed to fetch reviews');
  }
});

router.post('/', authenticate, validate(reviewSchema), async (req: AuthRequest, res) => {
  try {
    const { propertyId, bookingId, rating, comment } = req.body;

    const booking = await Booking.findById(bookingId);
    if (!booking || booking.userId.toString() !== req.user!._id.toString()) {
      return sendError(res, 403, 'You can only review properties you have booked');
    }
    if (booking.propertyId.toString() !== propertyId) {
      return sendError(res, 400, 'Booking does not match property');
    }
    if (booking.status !== 'CONFIRMED' && booking.status !== 'EXPIRED') {
      return sendError(res, 400, 'Only completed or confirmed bookings qualify for reviews');
    }
    if (booking.leaseEnd > new Date() && booking.status !== 'EXPIRED') {
      return sendError(res, 400, 'You can review after your lease ends');
    }

    const existing = await Review.findOne({ userId: req.user!._id, propertyId });
    if (existing) {
      existing.rating = rating;
      existing.comment = comment;
      existing.bookingId = booking._id;
      await existing.save();
      return res.json({
        success: true,
        data: { id: existing._id.toString(), rating, comment, message: 'Review updated' },
      });
    }

    const review = await Review.create({
      userId: req.user!._id, propertyId, bookingId, rating, comment,
    });

    const property = await Property.findById(propertyId);
    if (property) {
      await createNotification({
        userId: property.ownerId,
        title: 'New review received',
        message: `${req.user!.name} left a ${rating}-star review on ${property.title}.`,
        propertyId: property._id,
      });
    }

    res.status(201).json({
      success: true,
      data: { id: review._id.toString(), rating, comment },
    });
  } catch {
    sendError(res, 500, 'Failed to create review');
  }
});

export default router;
