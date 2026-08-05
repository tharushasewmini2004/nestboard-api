import mongoose, { Schema, Document, Types } from 'mongoose';

export type PropertyType = 'HOUSE' | 'VILLA' | 'APARTMENT' | 'HOTEL';

export interface IProperty extends Document {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  title: string;
  description: string;
  address: string;
  city: string;
  type: PropertyType;
  amenities: string[];
  location: { type: 'Point'; coordinates: [number, number] };
  images: string[];
  minimumStay: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const propertySchema = new Schema<IProperty>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, maxlength: 2000 },
    address: { type: String, required: true },
    city: { type: String, required: true, index: true },
    type: { type: String, enum: ['HOUSE', 'VILLA', 'APARTMENT', 'HOTEL'], required: true, index: true },
    amenities: [{ type: String }],
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    images: [{ type: String }],
    minimumStay: { type: Number, default: 1, min: 1 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

propertySchema.index({ location: '2dsphere' });
propertySchema.index({ title: 'text', description: 'text', city: 'text' });

export const Property = mongoose.model<IProperty>('Property', propertySchema);
