import { Router } from 'express';
import { z } from 'zod';
import { Property, RoomType, Room, Booking, User } from '../models/index.js';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { formatProperty, formatRoomType, formatRoom, formatBookingNested, formatUser, sendError } from '../utils/formatters.js';

const router = Router();
router.use(authenticate, requireRole('ADMIN'));

router.get('/stats', async (req: AuthRequest, res) => {
  try {
    const ownerId = req.user!._id;
    const properties = await Property.find({ ownerId });
    const propertyIds = properties.map((p) => p._id);
    const [bookings, pendingBookings, confirmedBookings] = await Promise.all([
      Booking.countDocuments({ propertyId: { $in: propertyIds } }),
      Booking.countDocuments({ propertyId: { $in: propertyIds }, status: 'PENDING' }),
      Booking.countDocuments({ propertyId: { $in: propertyIds }, status: 'CONFIRMED' }),
    ]);
    const revenue = await Booking.aggregate([
      { $match: { propertyId: { $in: propertyIds }, status: 'CONFIRMED' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]);
    res.json({
      success: true,
      data: {
        properties: properties.length,
        bookings,
        pendingBookings,
        confirmedBookings,
        revenue: revenue[0]?.total ?? 0,
      },
    });
  } catch {
    sendError(res, 500, 'Failed to fetch stats');
  }
});

router.get('/bookings', async (req: AuthRequest, res) => {
  try {
    const properties = await Property.find({ ownerId: req.user!._id });
    const propertyIds = properties.map((p) => p._id);
    const bookings = await Booking.find({ propertyId: { $in: propertyIds } }).sort({ createdAt: -1 });
    const tenantIds = [...new Set(bookings.map((b) => b.userId.toString()))];
    const tenants = await User.find({ _id: { $in: tenantIds } }).select('name email');
    const tenantMap = Object.fromEntries(tenants.map((t) => [t._id.toString(), t]));
    const data = await Promise.all(
      bookings.map((b) => formatBookingNested(b, tenantMap[b.userId.toString()]))
    );
    res.json({ success: true, data });
  } catch {
    sendError(res, 500, 'Failed to fetch admin bookings');
  }
});

router.get('/properties', async (req: AuthRequest, res) => {
  try {
    const properties = await Property.find({ ownerId: req.user!._id }).sort({ createdAt: -1 });
    const items = await Promise.all(properties.map(async (p) => {
      const rts = await RoomType.find({ propertyId: p._id });
      const sp = rts.length ? Math.min(...rts.map((rt) => rt.pricePerMonth)) : 0;
      return formatProperty(p, sp);
    }));
    res.json({ success: true, data: items });
  } catch {
    sendError(res, 500, 'Failed to fetch properties');
  }
});

const propertySchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10).max(2000),
  address: z.string(),
  city: z.string(),
  type: z.enum(['HOUSE', 'VILLA', 'APARTMENT', 'HOTEL']),
  amenities: z.array(z.string()),
  latitude: z.number(),
  longitude: z.number(),
  minimumStay: z.number().int().min(1).optional(),
  images: z.array(z.string()).optional(),
});

router.post('/properties', validate(propertySchema), async (req: AuthRequest, res) => {
  try {
    const data = req.body;
    const property = await Property.create({
      ownerId: req.user!._id,
      title: data.title,
      description: data.description,
      address: data.address,
      city: data.city,
      type: data.type,
      amenities: data.amenities,
      location: { type: 'Point', coordinates: [data.longitude, data.latitude] },
      minimumStay: data.minimumStay ?? 1,
      images: data.images ?? [],
      active: true,
    });
    res.status(201).json({ success: true, data: await formatProperty(property) });
  } catch {
    sendError(res, 500, 'Failed to create property');
  }
});

router.patch('/properties/:id', validate(propertySchema.partial()), async (req: AuthRequest, res) => {
  try {
    const property = await Property.findOne({ _id: req.params.id, ownerId: req.user!._id });
    if (!property) return sendError(res, 404, 'Property not found');
    const data = req.body;
    if (data.latitude !== undefined && data.longitude !== undefined) {
      property.location = { type: 'Point', coordinates: [data.longitude, data.latitude] };
      delete data.latitude;
      delete data.longitude;
    }
    Object.assign(property, data);
    await property.save();
    res.json({ success: true, data: await formatProperty(property) });
  } catch {
    sendError(res, 500, 'Failed to update property');
  }
});

router.delete('/properties/:id', async (req: AuthRequest, res) => {
  try {
    const property = await Property.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.user!._id },
      { active: false },
      { new: true }
    );
    if (!property) return sendError(res, 404, 'Property not found');
    res.json({ success: true, message: 'Property deactivated' });
  } catch {
    sendError(res, 500, 'Failed to delete property');
  }
});

router.post('/properties/:id/images', upload.array('images', 10), async (req: AuthRequest, res) => {
  try {
    const property = await Property.findOne({ _id: req.params.id, ownerId: req.user!._id });
    if (!property) return sendError(res, 404, 'Property not found');
    const files = req.files as Express.Multer.File[];
    const urls = files.map((f) => `/uploads/${f.filename}`);
    property.images.push(...urls);
    await property.save();
    res.json({ success: true, data: { images: property.images } });
  } catch {
    sendError(res, 500, 'Failed to upload images');
  }
});

const roomTypeSchema = z.object({
  name: z.string().min(1),
  pricePerMonth: z.number().min(0),
  seatCapacity: z.number().int().min(1),
  hasAC: z.boolean().optional(),
});

router.post('/properties/:propertyId/room-types', validate(roomTypeSchema), async (req: AuthRequest, res) => {
  try {
    const property = await Property.findOne({ _id: req.params.propertyId, ownerId: req.user!._id });
    if (!property) return sendError(res, 404, 'Property not found');
    const rt = await RoomType.create({ ...req.body, propertyId: property._id, hasAC: req.body.hasAC ?? false });
    res.status(201).json({ success: true, data: formatRoomType(rt) });
  } catch {
    sendError(res, 500, 'Failed to create room type');
  }
});

router.patch('/room-types/:id', validate(roomTypeSchema.partial()), async (req: AuthRequest, res) => {
  try {
    const rt = await RoomType.findById(req.params.id);
    if (!rt) return sendError(res, 404, 'Room type not found');
    const property = await Property.findOne({ _id: rt.propertyId, ownerId: req.user!._id });
    if (!property) return sendError(res, 403, 'Not authorized');
    Object.assign(rt, req.body);
    await rt.save();
    res.json({ success: true, data: formatRoomType(rt) });
  } catch {
    sendError(res, 500, 'Failed to update room type');
  }
});

router.delete('/room-types/:id', async (req: AuthRequest, res) => {
  try {
    const rt = await RoomType.findById(req.params.id);
    if (!rt) return sendError(res, 404, 'Room type not found');
    const property = await Property.findOne({ _id: rt.propertyId, ownerId: req.user!._id });
    if (!property) return sendError(res, 403, 'Not authorized');
    rt.active = false;
    await rt.save();
    res.json({ success: true, message: 'Room type deactivated' });
  } catch {
    sendError(res, 500, 'Failed to delete room type');
  }
});

const roomSchema = z.object({ label: z.string().min(1) });

router.post('/room-types/:roomTypeId/rooms', validate(roomSchema), async (req: AuthRequest, res) => {
  try {
    const rt = await RoomType.findById(req.params.roomTypeId);
    if (!rt) return sendError(res, 404, 'Room type not found');
    const property = await Property.findOne({ _id: rt.propertyId, ownerId: req.user!._id });
    if (!property) return sendError(res, 403, 'Not authorized');
    const room = await Room.create({
      propertyId: rt.propertyId,
      roomTypeId: rt._id,
      label: req.body.label,
    });
    res.status(201).json({ success: true, data: formatRoom(room) });
  } catch {
    sendError(res, 500, 'Failed to create room');
  }
});

router.patch('/rooms/:id', validate(roomSchema.partial()), async (req: AuthRequest, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return sendError(res, 404, 'Room not found');
    const property = await Property.findOne({ _id: room.propertyId, ownerId: req.user!._id });
    if (!property) return sendError(res, 403, 'Not authorized');
    if (req.body.label) room.label = req.body.label;
    await room.save();
    res.json({ success: true, data: formatRoom(room) });
  } catch {
    sendError(res, 500, 'Failed to update room');
  }
});

router.delete('/rooms/:id', async (req: AuthRequest, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return sendError(res, 404, 'Room not found');
    const property = await Property.findOne({ _id: room.propertyId, ownerId: req.user!._id });
    if (!property) return sendError(res, 403, 'Not authorized');
    room.active = false;
    await room.save();
    res.json({ success: true, message: 'Room deactivated' });
  } catch {
    sendError(res, 500, 'Failed to delete room');
  }
});

export default router;
