import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IRoomType extends Document {
  _id: Types.ObjectId;
  propertyId: Types.ObjectId;
  name: string;
  pricePerMonth: number;
  seatCapacity: number;
  hasAC: boolean;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const roomTypeSchema = new Schema<IRoomType>(
  {
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    name: { type: String, required: true, trim: true },
    pricePerMonth: { type: Number, required: true, min: 0 },
    seatCapacity: { type: Number, required: true, min: 1 },
    hasAC: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const RoomType = mongoose.model<IRoomType>('RoomType', roomTypeSchema);
