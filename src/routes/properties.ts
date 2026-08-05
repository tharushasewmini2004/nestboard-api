import { Router } from 'express';
import { Property, RoomType, Room, Booking } from '../models/index.js';
import { optionalAuth } from '../middleware/auth.js';
import { formatProperty, formatRoomType, formatRoom, sendError } from '../utils/formatters.js';
import { addMonths, parseStartMonth, getAvailableSeats } from '../services/availability.js';

const router = Router();

router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      q, city, type, minPrice, maxPrice, minRating,
      page = '1', limit = '12', sort = 'recent',
    } = req.query;

    const filter: Record<string, unknown> = { active: true };
    if (city) filter.city = new RegExp(String(city), 'i');
    if (type) filter.type = String(type).toUpperCase();
    if (q) filter.$text = { $search: String(q) };

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Math.max(1, Number(limit)));
    const skip = (pageNum - 1) * limitNum;

    let sortOpt: Record<string, 1 | -1> = { createdAt: -1 };
    if (sort === 'price') sortOpt = { 'startingPrice': 1 };
    if (sort === 'rating') sortOpt = { 'rating': -1 };

    const properties = await Property.find(filter).sort(sortOpt).skip(skip).limit(limitNum);
    const total = await Property.countDocuments(filter);

    const items = await Promise.all(
      properties.map(async (p) => {
        const roomTypes = await RoomType.find({ propertyId: p._id, active: true });
        let startingPrice = roomTypes.length ? Math.min(...roomTypes.map((rt) => rt.pricePerMonth)) : 0;
        if (minPrice && startingPrice < Number(minPrice)) return null;
        if (maxPrice && startingPrice > Number(maxPrice)) return null;
        const formatted = await formatProperty(p, startingPrice);
        if (minRating && formatted.rating < Number(minRating)) return null;
        return formatted;
      })
    );

    const filtered = items.filter(Boolean);

    res.json({
      success: true,
      data: {
        items: filtered,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch {
    sendError(res, 500, 'Failed to fetch properties');
  }
});

router.get('/map', async (req, res) => {
  try {
    const { lat, lng, radius = '50000' } = req.query;
    if (!lat || !lng) return sendError(res, 400, 'lat and lng required');
    const properties = await Property.find({
      active: true,
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
          $maxDistance: Number(radius),
        },
      },
    }).limit(100);
    const items = await Promise.all(
      properties.map(async (p) => {
        const rts = await RoomType.find({ propertyId: p._id, active: true });
        const sp = rts.length ? Math.min(...rts.map((rt) => rt.pricePerMonth)) : 0;
        return formatProperty(p, sp);
      })
    );
    res.json({ success: true, data: items });
  } catch {
    sendError(res, 500, 'Failed to fetch map properties');
  }
});

router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const property = await Property.findById(req.params.id);
    if (!property || !property.active) return sendError(res, 404, 'Property not found');

    const { startMonth, duration = '3' } = req.query;
    const roomTypes = await RoomType.find({ propertyId: property._id, active: true });
    const rooms = await Room.find({ propertyId: property._id, active: true });
    const startingPrice = roomTypes.length ? Math.min(...roomTypes.map((rt) => rt.pricePerMonth)) : 0;

    let roomTypesWithAvailability = roomTypes.map((rt) => formatRoomType(rt));

    if (startMonth) {
      const leaseStart = parseStartMonth(String(startMonth));
      const leaseEnd = addMonths(leaseStart, Number(duration));
      const window = { start: leaseStart, end: leaseEnd };

      roomTypesWithAvailability = await Promise.all(
        roomTypes.map(async (rt) => {
          const typeRooms = rooms.filter((r) => r.roomTypeId.toString() === rt._id.toString());
          let totalAvailable = 0;
          for (const room of typeRooms) {
            const bookings = await Booking.find({ roomId: room._id, status: { $in: ['PENDING', 'CONFIRMED'] } });
            const available = getAvailableSeats(rt.seatCapacity, window, bookings);
            totalAvailable += available.length;
          }
          return formatRoomType(rt, totalAvailable);
        })
      );
    }

    res.json({
      success: true,
      data: {
        ...(await formatProperty(property, startingPrice)),
        roomTypes: roomTypesWithAvailability,
        rooms: rooms.map(formatRoom),
      },
    });
  } catch {
    sendError(res, 500, 'Failed to fetch property');
  }
});

export default router;
