import { Router } from 'express';
import { User, Property } from '../models/index.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { formatProperty, sendError } from '../utils/formatters.js';
import { RoomType } from '../models/RoomType.js';

const router = Router();

router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const user = await User.findById(req.user!._id);
    if (!user) return sendError(res, 404, 'User not found');
    const properties = await Property.find({ _id: { $in: user.favourites }, active: true });
    const items = await Promise.all(
      properties.map(async (p) => {
        const rts = await RoomType.find({ propertyId: p._id, active: true });
        const sp = rts.length ? Math.min(...rts.map((rt) => rt.pricePerMonth)) : 0;
        return formatProperty(p, sp);
      })
    );
    res.json({ success: true, data: items });
  } catch {
    sendError(res, 500, 'Failed to fetch favourites');
  }
});

router.post('/:propertyId', authenticate, async (req: AuthRequest, res) => {
  try {
    const property = await Property.findById(req.params.propertyId);
    if (!property) return sendError(res, 404, 'Property not found');
    const user = await User.findById(req.user!._id);
    if (!user) return sendError(res, 404, 'User not found');
    if (!user.favourites.some((id) => id.toString() === property._id.toString())) {
      user.favourites.push(property._id);
      await user.save();
    }
    res.json({ success: true, message: 'Added to favourites' });
  } catch {
    sendError(res, 500, 'Failed to add favourite');
  }
});

router.delete('/:propertyId', authenticate, async (req: AuthRequest, res) => {
  try {
    await User.findByIdAndUpdate(req.user!._id, { $pull: { favourites: req.params.propertyId } });
    res.json({ success: true, message: 'Removed from favourites' });
  } catch {
    sendError(res, 500, 'Failed to remove favourite');
  }
});

export default router;
