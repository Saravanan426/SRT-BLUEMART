export type CategoryId = 'cement' | 'steel' | 'tools' | 'pipes';

export type UserRole = 'retail' | 'contractor' | 'sales' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  isVerified: boolean;
}

export type UnitType = 'bag' | 'mt' | 'kg' | 'piece' | 'bundle';

export type WarehouseName = 'Local Depot (City)' | 'Central Steel Yard' | 'South Industrial Hub';

export interface WarehouseStock {
  warehouse: WarehouseName;
  qty: number;
  unitLabel: string;
  dispatchEta: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: CategoryId;
  description: string;
  hsnCode: string;
  gstPercent: number;
  basePricePerUnit: number; // Price in INR for defaultUnit
  defaultUnit: UnitType;
  supportedUnits: UnitType[];
  // Category-specific specs
  cementGrade?: 'OPC 43' | 'OPC 53' | 'PPC' | 'PSC';
  bagWeightKg?: number;
  steelSizeMm?: 8 | 10 | 12 | 16 | 20 | 25;
  steelGrade?: string;
  kgPerBar?: number; // Standard 12m bar weight
  barsPerBundle?: number;
  toolType?: 'Drill' | 'Angle Grinder' | 'Cutter' | 'Hammer' | 'Accessory';
  wattage?: string;
  warranty?: string;
  pipeType?: 'MS/Iron' | 'GI';
  pipeDiameter?: string;
  pipeGauge?: string;
  pipeLengthFt?: number;
  pipeClass?: 'Light (A)' | 'Medium (B)' | 'Heavy (C)';
  warehouseStocks: WarehouseStock[];
  testCertUri?: string;
  testCertName?: string;
  minOrderQty?: number;
  priceChangePercent?: number; // Daily ticker delta
}

export interface TickerRate {
  id: string;
  label: string;
  rate: string;
  delta: number; // positive or negative %
  category: CategoryId;
}

export interface CartItem {
  id: string;
  product: Product;
  unit: UnitType;
  quantity: number;
  unitPrice: number; // pre-GST price for selected unit
  warehouse: WarehouseName;
  negotiatedPrice?: number;
}

export interface RFQRequest {
  id: string;
  createdAt: string;
  customerName: string;
  role: UserRole;
  items: CartItem[];
  targetTotal: number;
  notes: string;
  status: 'Pending' | 'Quoted' | 'Approved';
}

export type PaymentGateway = 'UPI_INTENT' | 'RAZORPAY' | 'CASHFREE' | 'B2B_CREDIT';

export interface SplitShipment {
  shipmentId: string;
  warehouse: WarehouseName;
  itemsSummary: string;
  vehicleNo: string;
  driverPhone: string;
  status: 'Packed' | 'Dispatched' | 'In Transit' | 'Delivered';
  eta: string;
}

export interface Order {
  id: string;
  invoiceNumber: string;
  ewayBillNo?: string;
  createdAt: string;
  customerName: string;
  phone: string;
  pinCode: string;
  deliveryAddress: string;
  unloadingNotes?: string;
  items: CartItem[];
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
  paymentMethod: PaymentGateway;
  paymentRef: string;
  paymentStatus: 'Paid' | 'Pending' | 'Credit Ledger';
  approvalStatus: 'Pending Approval' | 'Approved' | 'Rejected';
  shipments: SplitShipment[];
}

export interface CustomerKYC {
  id: string;
  businessName: string;
  contactName: string;
  phone: string;
  gstin: string;
  creditLimit: number;
  creditUsed: number;
  status: 'Verified' | 'Pending' | 'Rejected';
}
