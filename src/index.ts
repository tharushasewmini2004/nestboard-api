import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import authRoutes from './routes/auth.js';
import propertyRoutes from './routes/properties.js';
import bookingRoutes from './routes/bookings.js';
import favouriteRoutes from './routes/favourites.js';
import reviewRoutes from './routes/reviews.js';
import notificationRoutes from './routes/notifications.js';
import profileRoutes from './routes/profile.js';
import adminRoutes from './routes/admin.js';
import { Booking } from './models/Booking.js';
import { connectDatabase } from './db/connect.js';
import { seedDatabase } from './db/seedDatabase.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT ?? 4000;

const isDev = process.env.NODE_ENV !== 'production';

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  if (/^https:\/\/[\w-]+\.vercel\.app$/.test(origin)) return true;
  const allowed = process.env.CORS_ORIGIN?.split(',').map((o) => o.trim()).filter(Boolean) ?? [];
  return allowed.includes(origin);
}

app.use(cors({
  origin: (origin, callback) => {
    if (isDev || isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS blocked: ${origin}`));
    }
  },
  credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json());
app.use('/uploads', express.static(path.join(process.cwd(), process.env.UPLOAD_DIR ?? 'uploads')));

app.get('/api/health', (_req, res) => res.json({ success: true, message: 'NestBoard API is running' }));

app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/favourites', favouriteRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/admin', adminRoutes);

// Expire pending bookings past payment window
async function expirePendingBookings() {
  const expired = await Booking.find({
    status: 'PENDING',
    paymentExpiresAt: { $lt: new Date() },
  });
  for (const b of expired) {
    b.status = 'CANCELLED';
    await b.save();
  }
}

async function start() {
  await connectDatabase();
  await seedDatabase();
  setInterval(expirePendingBookings, 60000);
  app.listen(PORT, () => console.log(`NestBoard API on http://localhost:${PORT}`));
}

start().catch((err) => { console.error(err); process.exit(1); });
