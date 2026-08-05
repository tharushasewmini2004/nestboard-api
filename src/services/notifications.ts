import { Types } from 'mongoose';
import { Notification } from '../models/Notification.js';

export async function createNotification(data: {
  userId: Types.ObjectId | string;
  title: string;
  message: string;
  bookingId?: Types.ObjectId | string;
  propertyId?: Types.ObjectId | string;
}) {
  return Notification.create({
    userId: data.userId,
    title: data.title,
    message: data.message,
    bookingId: data.bookingId,
    propertyId: data.propertyId,
    read: false,
  });
}
