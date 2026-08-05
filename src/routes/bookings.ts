import { Router } from 'express';
import { z } from 'zod';
import { Booking, Room, RoomType, Property, User } from '../models/index.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { formatBookingNested, sendError } from '../utils/formatters.js';
import { addMonths, parseStartMonth, isSeatUnavailable } from '../services/availability.js';
import { createNotification } from '../services/notifications.js';

const router = Router();
const PAYMENT_WINDOW_MS = (Number(process.env.PAYMENT_WINDOW_MINUTES) || 15) * 60 * 1000;

const createSchema = z.object({
  propertyId: z.string(),
  roomTypeId: z.string(),
  roomId: z.string(),
  seatNumber: z.number().int().min(1),
  startMonth: z.string(),
  durationMonths: z.number().int().min(1),
});

router.post('/', authenticate, validate(createSchema), async (req: AuthRequest, res) => {
  try {
    const { propertyId, roomTypeId, roomId, seatNumber, startMonth, durationMonths } = req.body;

    const [property, roomType, room] = await Promise.all([
      Property.findById(propertyId),
      RoomType.findById(roomTypeId),
      Room.findById(roomId),
    ]);

    if (!property?.active || !roomType?.active || !room?.active) {
      return sendError(res, 404, 'Property, room type, or room not found');
    }
    if (durationMonths < property.minimumStay) {
      return sendError(res, 400, `Minimum stay is ${property.minimumStay} months`);
    }
    if (seatNumber > roomType.seatCapacity) {
      return sendError(res, 400, 'Invalid seat number');
    }

    const leaseStart = parseStartMonth(startMonth);
    const leaseEnd = addMonths(leaseStart, durationMonths);
    const window = { start: leaseStart, end: leaseEnd };

    const existingBookings = await Booking.find({
      roomId,
      status: { $in: ['PENDING', 'CONFIRMED'] },
    });

    if (isSeatUnavailable(seatNumber, window, existingBookings)) {
      return sendError(res, 409, 'Seat is no longer available for the selected lease window. Please choose another seat.');
    }

    const totalAmount = roomType.pricePerMonth * durationMonths;
    const paymentExpiresAt = new Date(Date.now() + PAYMENT_WINDOW_MS);

    const booking = await Booking.create({
      userId: req.user!._id,
      propertyId,
      roomTypeId,
      roomId,
      seatNumber,
      leaseStart,
      leaseEnd,
      durationMonths,
      totalAmount,
      paymentStatus: 'PENDING',
      status: 'PENDING',
      paymentExpiresAt,
    });

    await createNotification({
      userId: req.user!._id,
      title: 'Booking pending confirmation',
      message: `Your booking for ${property.title} is held. Confirm within ${process.env.PAYMENT_WINDOW_MINUTES || 15} minutes.`,
      bookingId: booking._id,
      propertyId: property._id,
    });

    res.status(201).json({
      success: true,
      data: await formatBookingNested(booking, req.user!),
    });
  } catch {
    sendError(res, 500, 'Failed to create booking');
  }
});

router.post('/:id/confirm', authenticate, async (req: AuthRequest, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return sendError(res, 404, 'Booking not found');
    if (booking.userId.toString() !== req.user!._id.toString()) {
      return sendError(res, 403, 'Not authorized');
    }
    if (booking.status !== 'PENDING') {
      return sendError(res, 400, 'Booking is not pending');
    }
    if (booking.paymentExpiresAt < new Date()) {
      booking.status = 'CANCELLED';
      await booking.save();
      return sendError(res, 410, 'Payment window expired. Booking has been released.');
    }

    // Re-check seat availability
    const existing = await Booking.find({
      roomId: booking.roomId,
      status: { $in: ['PENDING', 'CONFIRMED'] },
      _id: { $ne: booking._id },
    });
    if (isSeatUnavailable(booking.seatNumber, { start: booking.leaseStart, end: booking.leaseEnd }, existing)) {
      booking.status = 'CANCELLED';
      await booking.save();
      return sendError(res, 409, 'Seat conflict: this seat was taken. Please book another seat.');
    }

    booking.status = 'CONFIRMED';
    booking.paymentStatus = 'PAID';
    await booking.save();

    const property = await Property.findById(booking.propertyId);
    await createNotification({
      userId: booking.userId,
      title: 'Booking confirmed',
      message: `Your booking for ${property?.title ?? 'property'} is confirmed.`,
      bookingId: booking._id,
      propertyId: booking.propertyId,
    });

    res.json({ success: true, data: await formatBookingNested(booking, req.user!) });
  } catch {
    sendError(res, 500, 'Failed to confirm booking');
  }
});

router.post('/:id/cancel', authenticate, async (req: AuthRequest, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return sendError(res, 404, 'Booking not found');
    const isOwner = booking.userId.toString() === req.user!._id.toString();
    const isAdmin = req.user!.role === 'ADMIN';
    if (!isOwner && !isAdmin) return sendError(res, 403, 'Not authorized');
    if (booking.status === 'CANCELLED' || booking.status === 'EXPIRED') {
      return sendError(res, 400, 'Booking already cancelled or expired');
    }

    booking.status = 'CANCELLED';
    await booking.save();

    await createNotification({
      userId: booking.userId,
      title: 'Booking cancelled',
      message: 'Your booking has been cancelled.',
      bookingId: booking._id,
      propertyId: booking.propertyId,
    });

    res.json({ success: true, data: await formatBookingNested(booking) });
  } catch {
    sendError(res, 500, 'Failed to cancel booking');
  }
});

router.get('/my', authenticate, async (req: AuthRequest, res) => {
  try {
    const bookings = await Booking.find({ userId: req.user!._id }).sort({ createdAt: -1 });
    const data = await Promise.all(bookings.map((b) => formatBookingNested(b, req.user!)));
    res.json({ success: true, data });
  } catch {
    sendError(res, 500, 'Failed to fetch bookings');
  }
});

export default router;
