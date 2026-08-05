import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { validate } from '../middleware/validate.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { signAccessToken, signRefreshToken, rotateRefreshToken, formatUser } from '../services/auth.js';
import { sendError } from '../utils/formatters.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['USER', 'ADMIN']).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/register', validate(registerSchema), async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (await User.findOne({ email })) return sendError(res, 409, 'Email already registered');
    const user = await User.create({
      name, email, password: await bcrypt.hash(password, 10), role: role ?? 'USER',
    });
    const accessToken = signAccessToken(user);
    const refreshToken = await signRefreshToken(user);
    res.status(201).json({ success: true, data: { accessToken, refreshToken, user: formatUser(user) } });
  } catch {
    sendError(res, 500, 'Registration failed');
  }
});

router.post('/login', validate(loginSchema), async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return sendError(res, 401, 'Invalid email or password');
    }
    const accessToken = signAccessToken(user);
    const refreshToken = await signRefreshToken(user);
    res.json({ success: true, data: { accessToken, refreshToken, user: formatUser(user) } });
  } catch {
    sendError(res, 500, 'Login failed');
  }
});

router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return sendError(res, 400, 'Refresh token required');
    const result = await rotateRefreshToken(refreshToken);
    if (!result) return sendError(res, 401, 'Invalid refresh token');
    res.json({
      success: true,
      data: {
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        user: formatUser(result.user),
      },
    });
  } catch {
    sendError(res, 500, 'Token refresh failed');
  }
});

router.get('/me', authenticate, (req: AuthRequest, res) => {
  res.json({ success: true, data: formatUser(req.user!) });
});

export default router;
