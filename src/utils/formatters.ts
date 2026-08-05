import { Response } from 'express';
import { Review } from '../models/Review.js';
import { Property, IProperty } from '../models/Property.js';
import { RoomType, IRoomType } from '../models/RoomType.js';
import { Room, IRoom } from '../models/Room.js';
import { Booking, IBooking } from '../models/Booking.js';
import { IUser } from '../models/User.js';
import { INotification } from '../models/Notification.js';

export function sendError(res: Response, status: number, message: string) {
  return res.status(status).json({ success: false, error: message });
}

export async function getPropertyRating(propertyId: string) {
  const stats = await Review.aggregate([
    { $match: { propertyId: new (await import('mongoose')).default.Types.ObjectId(propertyId) } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  return {
    rating: stats[0]?.avg ? Math.round(stats[0].avg * 10) / 10 : 0,
    reviewCount: stats[0]?.count ?? 0,
  };
}

export async function formatProperty(property: IProperty, startingPrice?: number) {
  const { rating, reviewCount } = await getPropertyRating(property._id.toString());
  return {
    id: property._id.toString(),
    ownerId: property.ownerId.toString(),
    title: property.title,
    description: property.description,
    address: property.address,
    city: property.city,
    type: property.type,
    amenities: property.amenities,
    latitude: property.location.coordinates[1],
    longitude: property.location.coordinates[0],
    images: property.images,
    minimumStay: property.minimumStay,
    active: property.active,
    rating,
    reviewCount,
    startingPrice: startingPrice ?? 0,
    createdAt: property.createdAt.toISOString(),
  };
}

export function formatRoomType(rt: IRoomType, availableSeats?: number) {
  return {
    id: rt._id.toString(),
    propertyId: rt.propertyId.toString(),
    name: rt.name,
    pricePerMonth: rt.pricePerMonth,
    seatCapacity: rt.seatCapacity,
    hasAC: rt.hasAC,
    active: rt.active,
    availableSeats: availableSeats ?? rt.seatCapacity,
  };
}

export function formatRoom(room: IRoom) {
  return {
    id: room._id.toString(),
    propertyId: room.propertyId.toString(),
    roomTypeId: room.roomTypeId.toString(),
    label: room.label,
    active: room.active,
  };
}

export async function formatBookingNested(booking: IBooking, user?: IUser) {
  const [property, roomType, room] = await Promise.all([
    Property.findById(booking.propertyId),
    RoomType.findById(booking.roomTypeId),
    Room.findById(booking.roomId),
  ]);
  return {
    id: booking._id.toString(),
    seatNumber: booking.seatNumber,
    leaseStart: booking.leaseStart.toISOString(),
    leaseEnd: booking.leaseEnd.toISOString(),
    durationMonths: booking.durationMonths,
    totalAmount: booking.totalAmount,
    paymentStatus: booking.paymentStatus,
    status: booking.status,
    paymentExpiresAt: booking.paymentExpiresAt.toISOString(),
    createdAt: booking.createdAt.toISOString(),
    tenantName: user?.name,
    room: room ? formatRoom(room) : null,
    roomType: roomType ? formatRoomType(roomType) : null,
    property: property ? await formatProperty(property) : null,
  };
}

export function formatNotification(n: INotification) {
  return {
    id: n._id.toString(),
    title: n.title,
    message: n.message,
    read: n.read,
    bookingId: n.bookingId?.toString(),
    propertyId: n.propertyId?.toString(),
    createdAt: n.createdAt.toISOString(),
  };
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
