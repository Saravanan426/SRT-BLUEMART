import mongoose, { Schema } from 'mongoose';

const CustomerKYCSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    businessName: { type: String, required: true },
    contactName: { type: String, required: true },
    phone: { type: String, required: true },
    gstin: { type: String, required: true },
    creditLimit: { type: Number, default: 250000 },
    creditUsed: { type: Number, default: 0 },
    status: { type: String, enum: ['Verified', 'Pending', 'Rejected'], default: 'Pending' },
  },
  { timestamps: true }
);

export const CustomerKYCModel = mongoose.model('CustomerKYC', CustomerKYCSchema);
