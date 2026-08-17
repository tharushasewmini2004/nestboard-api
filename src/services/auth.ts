import jwt, { type SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import { RefreshToken } from '../models/RefreshToken.js';
import { IUser } from '../models/User.js';

export function signAccessToken(user: IUser) {
  return jwt.sign(
    { userId: user._id.toString(), role: user.role },
    process.env.JWT_SECRET!,
    { expiresIn: (process.env.JWT_EXPIRES_IN ?? '15m') as SignOptions['expiresIn'] }
  );
}

export async function signRefreshToken(user: IUser) {
  const token = crypto.randomBytes(40).toString('hex');
  const expiresIn = process.env.JWT_REFRESH_EXPIRES_IN ?? '7d';
  const ms = expiresIn.endsWith('d')
    ? parseInt(expiresIn) * 86400000
    : parseInt(expiresIn) * 3600000;
  const expiresAt = new Date(Date.now() + ms);
  await RefreshToken.create({ userId: user._id, token, expiresAt });
  return token;
}

export async function rotateRefreshToken(oldToken: string) {
  const stored = await RefreshToken.findOne({ token: oldToken });
  if (!stored || stored.expiresAt < new Date()) return null;
  await RefreshToken.deleteOne({ _id: stored._id });
  const { User } = await import('../models/User.js');
  const user = await User.findById(stored.userId);
  if (!user) return null;
  const accessToken = signAccessToken(user);
  const refreshToken = await signRefreshToken(user);
  return { accessToken, refreshToken, user };
}

export function formatUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    avatar: user.avatar,
    bio: user.bio,
    createdAt: user.createdAt.toISOString(),
  };
}
