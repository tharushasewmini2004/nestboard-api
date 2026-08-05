import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/index.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { formatUser, sendError } from '../utils/formatters.js';

const router = Router();

const profileSchema = z.object({
  name: z.string().min(2).optional(),
  bio: z.string().max(500).optional(),
});

router.patch('/', authenticate, validate(profileSchema), async (req: AuthRequest, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.user!._id, req.body, {
      new: true, runValidators: true,
    }).select('-password');
    if (!user) return sendError(res, 404, 'User not found');
    res.json({ success: true, data: formatUser(user) });
  } catch {
    sendError(res, 500, 'Failed to update profile');
  }
});

router.post('/avatar', authenticate, upload.single('avatar'), async (req: AuthRequest, res) => {
  try {
    if (!req.file) return sendError(res, 400, 'No image uploaded');
    const avatarUrl = `/uploads/${req.file.filename}`;
    const user = await User.findByIdAndUpdate(
      req.user!._id,
      { avatar: avatarUrl },
      { new: true }
    ).select('-password');
    if (!user) return sendError(res, 404, 'User not found');
    res.json({ success: true, data: formatUser(user) });
  } catch {
    sendError(res, 500, 'Failed to upload avatar');
  }
});

export default router;
