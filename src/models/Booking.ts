import mongoose, { Schema, Document, Types } from 'mongoose';

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED';

export interface IBooking extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  propertyId: Types.ObjectId;
  roomTypeId: Types.ObjectId;
  roomId: Types.ObjectId;
  seatNumber: number;
  leaseStart: Date;
  leaseEnd: Date;
  durationMonths: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  status: BookingStatus;
  paymentExpiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new Schema<IBooking>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    roomTypeId: { type: Schema.Types.ObjectId, ref: 'RoomType', required: true },
    roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true },
    seatNumber: { type: Number, required: true, min: 1 },
    leaseStart: { type: Date, required: true },
    leaseEnd: { type: Date, required: true },
    durationMonths: { type: Number, required: true, min: 1 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentStatus: { type: String, enum: ['PENDING', 'PAID', 'FAILED'], default: 'PENDING' },
    status: { type: String, enum: ['PENDING', 'CONFIRMED', 'CANCELLED', 'EXPIRED'], default: 'PENDING', index: true },
    paymentExpiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

bookingSchema.index({ roomId: 1, seatNumber: 1, leaseStart: 1, leaseEnd: 1 });

export const Booking = mongoose.model<IBooking>('Booking', bookingSchema);
