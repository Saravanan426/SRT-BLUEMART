import mongoose, { Schema } from 'mongoose';

const SplitShipmentSchema = new Schema(
  {
    shipmentId: { type: String, required: true },
    warehouse: { type: String, required: true },
    itemsSummary: { type: String, required: true },
    vehicleNo: { type: String, required: true },
    driverPhone: { type: String, required: true },
    status: {
      type: String,
      enum: ['Packed', 'Dispatched', 'In Transit', 'Delivered'],
      default: 'Dispatched',
    },
    eta: { type: String, required: true },
  },
  { _id: false }
);

const OrderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    invoiceNumber: { type: String, required: true },
    ewayBillNo: String,
    createdAt: { type: String, required: true },
    customerName: { type: String, required: true },
    phone: { type: String, required: true },
    pinCode: { type: String, required: true },
    deliveryAddress: { type: String, required: true },
    unloadingNotes: String,
    items: [{ type: Schema.Types.Mixed }],
    subtotal: { type: Number, required: true },
    gstTotal: { type: Number, required: true },
    grandTotal: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    paymentRef: { type: String, required: true },
    paymentStatus: { type: String, required: true },
    approvalStatus: {
      type: String,
      enum: ['Pending Approval', 'Approved', 'Rejected'],
      default: 'Approved',
    },
    shipments: [SplitShipmentSchema],
  },
  { timestamps: true }
);

export const OrderModel = mongoose.model('Order', OrderSchema);
