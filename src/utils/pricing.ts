import { CartItem, Product, UnitType } from '../types/catalog';

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getUnitLabel(unit: UnitType): string {
  switch (unit) {
    case 'bag':
      return 'Bag (50kg)';
    case 'mt':
      return 'Metric Ton (MT)';
    case 'kg':
      return 'Kg';
    case 'piece':
      return 'Piece / Length';
    case 'bundle':
      return 'Bundle / Pack';
  }
}

/**
 * Converts basePricePerUnit (in product.defaultUnit) to the price per selected UnitType.
 */
export function getUnitPrice(product: Product, unit: UnitType): number {
  const base = product.basePricePerUnit;
  if (unit === product.defaultUnit) return base;

  // Cement: default is 'bag' (50kg) -> 20 bags = 1 MT
  if (product.category === 'cement') {
    const bagsPerMt = 1000 / (product.bagWeightKg ?? 50);
    if (product.defaultUnit === 'bag' && unit === 'mt') {
      // Slight bulk discount of 2% on MT
      return Math.round(base * bagsPerMt * 0.98);
    }
  }

  // Steel: default is 'kg'
  if (product.category === 'steel') {
    const kgPerBar = product.kgPerBar ?? 10;
    const barsPerBundle = product.barsPerBundle ?? 5;
    if (unit === 'piece') return Math.round(base * kgPerBar);
    if (unit === 'bundle') return Math.round(base * kgPerBar * barsPerBundle);
    if (unit === 'mt') return Math.round(base * 1000 * 0.985); // 1.5% bulk MT discount
  }

  // Pipes: default is 'piece'
  if (product.category === 'pipes') {
    const pcsPerBundle = product.barsPerBundle ?? 5;
    if (unit === 'bundle') return Math.round(base * pcsPerBundle * 0.98);
  }

  return base;
}

export function getEstimatedWeightKg(product: Product, unit: UnitType, qty: number): number {
  if (product.category === 'cement') {
    const bagKg = product.bagWeightKg ?? 50;
    return unit === 'mt' ? qty * 1000 : qty * bagKg;
  }
  if (product.category === 'steel') {
    const kgPerBar = product.kgPerBar ?? 10;
    const barsPerBundle = product.barsPerBundle ?? 5;
    if (unit === 'kg') return qty;
    if (unit === 'mt') return qty * 1000;
    if (unit === 'piece') return qty * kgPerBar;
    if (unit === 'bundle') return qty * kgPerBar * barsPerBundle;
  }
  if (product.category === 'pipes') {
    const pcsPerBundle = product.barsPerBundle ?? 5;
    const approxKgPerLen = 18;
    return unit === 'bundle' ? qty * pcsPerBundle * approxKgPerLen : qty * approxKgPerLen;
  }
  return qty * 4;
}

export function calculateCartTotals(items: CartItem[]) {
  let subtotal = 0;
  let gstTotal = 0;
  let totalWeightKg = 0;

  for (const item of items) {
    const effectiveUnitPrice = item.negotiatedPrice ?? item.unitPrice;
    const lineBase = effectiveUnitPrice * item.quantity;
    const lineGst = (lineBase * item.product.gstPercent) / 100;
    subtotal += lineBase;
    gstTotal += lineGst;
    totalWeightKg += getEstimatedWeightKg(item.product, item.unit, item.quantity);
  }

  return {
    subtotal: Math.round(subtotal),
    gstTotal: Math.round(gstTotal),
    grandTotal: Math.round(subtotal + gstTotal),
    totalWeightKg: Math.round(totalWeightKg),
  };
}
