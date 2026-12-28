import mongoose, { Schema } from 'mongoose';

const WarehouseStockSchema = new Schema(
  {
    warehouse: { type: String, required: true },
    qty: { type: Number, required: true },
    unitLabel: { type: String, required: true },
    dispatchEta: { type: String, required: true },
  },
  { _id: false }
);

const ProductSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    sku: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    brand: { type: String, required: true },
    category: { type: String, enum: ['cement', 'steel', 'tools', 'pipes'], required: true },
    description: { type: String, default: '' },
    hsnCode: { type: String, required: true },
    gstPercent: { type: Number, required: true },
    basePricePerUnit: { type: Number, required: true },
    defaultUnit: { type: String, required: true },
    supportedUnits: [{ type: String, required: true }],
    cementGrade: String,
    bagWeightKg: Number,
    steelSizeMm: Number,
    steelGrade: String,
    kgPerBar: Number,
    barsPerBundle: Number,
    toolType: String,
    wattage: String,
    warranty: String,
    pipeType: String,
    pipeDiameter: String,
    pipeGauge: String,
    pipeLengthFt: Number,
    pipeClass: String,
    warehouseStocks: [WarehouseStockSchema],
    testCertUri: String,
    testCertName: String,
    minOrderQty: Number,
    priceChangePercent: Number,
  },
  { timestamps: true }
);

export const ProductModel = mongoose.model('Product', ProductSchema);
