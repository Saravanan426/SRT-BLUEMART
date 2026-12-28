import mongoose, { Schema } from 'mongoose';

const RFQSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    createdAt: { type: String, required: true },
    customerName: { type: String, required: true },
    role: { type: String, required: true },
    items: [{ type: Schema.Types.Mixed }],
    targetTotal: { type: Number, required: true },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['Pending', 'Quoted', 'Approved'], default: 'Pending' },
  },
  { timestamps: true }
);

export const RFQModel = mongoose.model('RFQ', RFQSchema);
