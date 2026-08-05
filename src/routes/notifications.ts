import { Router } from 'express';
import { Notification } from '../models/index.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { formatNotification, sendError } from '../utils/formatters.js';

const router = Router();

router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user!._id }).sort({ createdAt: -1 });
    res.json({ success: true, data: notifications.map(formatNotification) });
  } catch {
    sendError(res, 500, 'Failed to fetch notifications');
  }
});

router.get('/unread-count', authenticate, async (req: AuthRequest, res) => {
  try {
    const count = await Notification.countDocuments({ userId: req.user!._id, read: false });
    res.json({ success: true, data: { count } });
  } catch {
    sendError(res, 500, 'Failed to fetch unread count');
  }
});

router.patch('/:id/read', authenticate, async (req: AuthRequest, res) => {
  try {
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!._id },
      { read: true },
      { new: true }
    );
    if (!n) return sendError(res, 404, 'Notification not found');
    res.json({ success: true, data: formatNotification(n) });
  } catch {
    sendError(res, 500, 'Failed to mark as read');
  }
});

router.patch('/read-all', authenticate, async (req: AuthRequest, res) => {
  try {
    await Notification.updateMany({ userId: req.user!._id, read: false }, { read: true });
    res.json({ success: true, message: 'All marked as read' });
  } catch {
    sendError(res, 500, 'Failed to mark all as read');
  }
});

export default router;
