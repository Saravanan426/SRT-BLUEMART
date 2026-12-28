import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { SERVICEABLE_PINCODES } from '../data/mockCatalog';
import { Colors, Radius, Spacing } from '../theme/colors';
import { PaymentGateway, WarehouseName } from '../types/catalog';
import { generateAndShareInvoicePDF, generateAndShareQuotePDF, openWhatsAppSummary } from '../utils/pdfAndShare';
import { calculateCartTotals, formatINR } from '../utils/pricing';
import { initiatePaymentGateway } from '../utils/upiPayment';

export function CartCheckoutScreen() {
  const { user, role, cart, orders, kycList, updateCartQty, removeFromCart, submitRFQ, placeOrder } =
    useApp();

  const [customerName, setCustomerName] = useState(user?.name || 'Walk-in Buyer');
  const [phone, setPhone] = useState(user ? `+91 ${user.phone}` : '+91 98400 00000');
  const [pinCode, setPinCode] = useState('600001');
  const [address, setAddress] = useState('Plot 14, Anna Salai Construction Site');
  const [unloadingNotes, setUnloadingNotes] = useState('Ground floor drop; 12ft gate access');
  const [paymentMethod, setPaymentMethod] = useState<PaymentGateway>('UPI_INTENT');

  // Bulk RFQ Negotiation state
  const [showRfqForm, setShowRfqForm] = useState(false);
  const [rfqTarget, setRfqTarget] = useState('');
  const [rfqNotes, setRfqNotes] = useState('');

  const totals = useMemo(() => calculateCartTotals(cart), [cart]);
  const pinInfo = SERVICEABLE_PINCODES[pinCode.trim()];
  const deliveryFee = pinInfo ? pinInfo.deliveryFee : 500;
  const finalTotal = totals.grandTotal + (cart.length > 0 ? deliveryFee : 0);

  // Split shipment preview by warehouse
  const splitByWarehouse = useMemo(() => {
    const map = new Map<WarehouseName, number>();
    for (const item of cart) {
      map.set(item.warehouse, (map.get(item.warehouse) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [cart]);

  const truckHint = useMemo(() => {
    if (totals.totalWeightKg === 0) return null;
    if (totals.totalWeightKg < 1000) {
      return `Est. Load: ${totals.totalWeightKg} kg — Mini Pickup / Auto (1 MT max)`;
    }
    if (totals.totalWeightKg <= 2500) {
      return `Est. Load: ${(totals.totalWeightKg / 1000).toFixed(2)} MT — Fits Tata 407 (2.5 MT)`;
    }
    return `Est. Load: ${(totals.totalWeightKg / 1000).toFixed(2)} MT — Heavy Eicher / Crane Recommended`;
  }, [totals.totalWeightKg]);

  const handleShareQuote = async () => {
    if (cart.length === 0) return;
    try {
      await generateAndShareQuotePDF(cart, customerName, unloadingNotes);
    } catch {
      const text = `SRT BuildMart Quote for ${customerName}\nTotal: ${formatINR(totals.grandTotal)} (incl. GST)\nItems: ${cart.length}`;
      await openWhatsAppSummary(text);
    }
  };

  const handleSubmitRfq = () => {
    const target = Number(rfqTarget) || totals.grandTotal;
    const rfq = submitRFQ(customerName, target, rfqNotes || 'Requesting contractor bulk discount');
    setShowRfqForm(false);
    Alert.alert(
      'RFQ Submitted',
      `${rfq.id} sent to Sales Rep & Admin for ${formatINR(target)}.`
    );
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (!pinCode.trim() || !address.trim()) {
      Alert.alert('Missing Delivery Info', 'Please enter a valid Pin Code and Delivery Address.');
      return;
    }

    const res = await initiatePaymentGateway(
      paymentMethod,
      finalTotal,
      `SRT BuildMart Order (${cart.length} items)`
    );

    const order = placeOrder({
      customerName,
      phone,
      pinCode: pinCode.trim(),
      deliveryAddress: address.trim(),
      unloadingNotes: unloadingNotes.trim(),
      paymentMethod,
      paymentRef: res.referenceId,
      deliveryFee,
    });

    Alert.alert(
      'Order Confirmed!',
      `Order ${order.id}\nInvoice: ${order.invoiceNumber}${
        order.ewayBillNo ? `\nE-Way Bill: ${order.ewayBillNo}` : ''
      }\nSplit Shipments: ${order.shipments.length}`
    );
  };

  const verifiedB2b = kycList[0];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Optional B2B Credit Ledger Banner for Contractors */}
      {(role === 'contractor' || role === 'sales') && verifiedB2b && (
        <View style={styles.ledgerCard}>
          <Text style={styles.ledgerTitle}>B2B CREDIT LEDGER • {verifiedB2b.businessName}</Text>
          <Text style={styles.ledgerStats}>
            Available: {formatINR(verifiedB2b.creditLimit - verifiedB2b.creditUsed)} / Limit{' '}
            {formatINR(verifiedB2b.creditLimit)}
          </Text>
        </View>
      )}

      {/* Cart Items */}
      <Text style={styles.sectionTitle}>CART ({cart.length} ITEMS)</Text>
      {cart.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="cart-outline" size={38} color={Colors.textMuted} />
          <Text style={styles.emptyText}>Your cart is empty. Add Cement, Steel, Tools or Pipes.</Text>
        </View>
      ) : (
        <>
          {truckHint && (
            <View style={styles.hintBanner}>
              <MaterialCommunityIcons name="truck-outline" size={18} color={Colors.warning} />
              <Text style={styles.hintText}>{truckHint}</Text>
            </View>
          )}

          {cart.map((item) => (
            <View key={item.id} style={styles.cartCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cartBrand}>
                  {item.product.brand} • {item.warehouse}
                </Text>
                <Text style={styles.cartName}>{item.product.name}</Text>
                <Text style={styles.cartPrice}>
                  {formatINR(item.unitPrice)} / {item.unit} + {item.product.gstPercent}% GST
                </Text>
              </View>
              <View style={styles.qtyControls}>
                <TouchableOpacity
                  style={styles.qBtn}
                  onPress={() => updateCartQty(item.id, -1)}
                >
                  <Text style={styles.qBtnText}>−</Text>
                </TouchableOpacity>
                <Text style={styles.qVal}>{item.quantity}</Text>
                <TouchableOpacity
                  style={styles.qBtn}
                  onPress={() => updateCartQty(item.id, 1)}
                >
                  <Text style={styles.qBtnText}>+</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => removeFromCart(item.id)} style={{ marginLeft: 6 }}>
                  <Ionicons name="trash-outline" size={20} color={Colors.danger} />
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {/* Quote & Bulk RFQ Actions */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.secondaryBtn} onPress={handleShareQuote}>
              <Ionicons name="logo-whatsapp" size={18} color={Colors.success} />
              <Text style={styles.secondaryBtnText}>PDF Quote</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => setShowRfqForm((v) => !v)}
            >
              <Ionicons name="pricetag-outline" size={18} color={Colors.accent} />
              <Text style={[styles.secondaryBtnText, { color: Colors.accent }]}>
                Negotiate / RFQ
              </Text>
            </TouchableOpacity>
          </View>

          {showRfqForm && (
            <View style={styles.rfqBox}>
              <Text style={styles.rfqTitle}>Request Bulk Quote / Negotiate Rate</Text>
              <TextInput
                style={styles.input}
                placeholder={`Target Total (Current: ${totals.grandTotal})`}
                keyboardType="numeric"
                value={rfqTarget}
                onChangeText={setRfqTarget}
              />
              <TextInput
                style={styles.input}
                placeholder="Notes (e.g., Need 5 MT rate + free unloading)"
                value={rfqNotes}
                onChangeText={setRfqNotes}
              />
              <TouchableOpacity style={styles.rfqSubmit} onPress={handleSubmitRfq}>
                <Text style={styles.rfqSubmitText}>SUBMIT RFQ TO SALES</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Checkout & Dispatch */}
          <Text style={styles.sectionTitle}>DISPATCH & DELIVERY</Text>
          <View style={styles.formCard}>
            <TextInput
              style={styles.input}
              placeholder="Buyer / Site Contact Name"
              value={customerName}
              onChangeText={setCustomerName}
            />
            <TextInput
              style={styles.input}
              placeholder="Phone / WhatsApp Number"
              value={phone}
              onChangeText={setPhone}
            />
            <View style={styles.pinRow}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                placeholder="Delivery PIN Code (e.g. 600001)"
                keyboardType="numeric"
                maxLength={6}
                value={pinCode}
                onChangeText={setPinCode}
              />
              <View style={styles.pinBadge}>
                <Text style={styles.pinBadgeText}>
                  {pinInfo ? `${pinInfo.city} • ${pinInfo.etaHours}` : 'Standard Zone'}
                </Text>
              </View>
            </View>
            <TextInput
              style={[styles.input, { marginTop: 10 }]}
              placeholder="Site Delivery Address"
              value={address}
              onChangeText={setAddress}
            />
            <TextInput
              style={styles.input}
              placeholder="Unloading / Crane / Gate Access Notes"
              value={unloadingNotes}
              onChangeText={setUnloadingNotes}
            />

            {splitByWarehouse.length > 1 && (
              <View style={styles.splitNotice}>
                <Ionicons name="git-branch-outline" size={16} color={Colors.accent} />
                <Text style={styles.splitText}>
                  Split Shipment: Dispatched from {splitByWarehouse.length} depots (
                  {splitByWarehouse.map(([w]) => w.split(' ')[0]).join(' + ')})
                </Text>
              </View>
            )}
          </View>

          {/* Payment Gateway Selector */}
          <Text style={styles.sectionTitle}>PAYMENT METHOD (UPI / GATEWAY)</Text>
          <View style={styles.payGrid}>
            {(
              [
                { id: 'UPI_INTENT', label: 'UPI App (GPay / PhonePe)' },
                { id: 'RAZORPAY', label: 'Razorpay Checkout' },
                { id: 'CASHFREE', label: 'Cashfree UPI/Card' },
                { id: 'B2B_CREDIT', label: 'B2B Credit Ledger' },
              ] as { id: PaymentGateway; label: string }[]
            ).map((pg) => {
              const active = paymentMethod === pg.id;
              return (
                <TouchableOpacity
                  key={pg.id}
                  style={[styles.payChip, active && styles.payChipActive]}
                  onPress={() => setPaymentMethod(pg.id)}
                >
                  <Text style={[styles.payText, active && styles.payTextActive]}>{pg.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Summary & Pay Button */}
          <View style={styles.summaryCard}>
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>Taxable Subtotal</Text>
              <Text style={styles.sumVal}>{formatINR(totals.subtotal)}</Text>
            </View>
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>GST Total</Text>
              <Text style={styles.sumVal}>{formatINR(totals.gstTotal)}</Text>
            </View>
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>Delivery ({pinCode})</Text>
              <Text style={styles.sumVal}>{deliveryFee === 0 ? 'FREE' : formatINR(deliveryFee)}</Text>
            </View>
            <View style={[styles.sumRow, styles.sumTotalRow]}>
              <Text style={styles.sumTotalLabel}>Grand Total</Text>
              <Text style={styles.sumTotalVal}>{formatINR(finalTotal)}</Text>
            </View>
            <TouchableOpacity style={styles.checkoutBtn} onPress={handleCheckout}>
              <Text style={styles.checkoutBtnText}>
                PAY {formatINR(finalTotal)} & DISPATCH
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* Recent Orders & Live Truck Tracking */}
      {orders.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { marginTop: Spacing.xl }]}>
            RECENT ORDERS & LIVE TRACKING
          </Text>
          {orders.map((ord) => (
            <View key={ord.id} style={styles.orderCard}>
              <View style={styles.orderHeader}>
                <View>
                  <Text style={styles.orderId}>
                    {ord.id} • {ord.invoiceNumber}
                  </Text>
                  <Text style={styles.orderSub}>
                    {ord.customerName} • {formatINR(ord.grandTotal)} ({ord.paymentStatus})
                  </Text>
                  {ord.ewayBillNo && (
                    <Text style={styles.ewayText}>E-Way Bill: {ord.ewayBillNo}</Text>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.pdfBtn}
                  onPress={() => generateAndShareInvoicePDF(ord)}
                >
                  <Ionicons name="share-social" size={16} color={Colors.textOnDark} />
                  <Text style={styles.pdfBtnText}>GST PDF</Text>
                </TouchableOpacity>
              </View>

              {ord.shipments.map((s) => (
                <View key={s.shipmentId} style={styles.trackRow}>
                  <MaterialCommunityIcons name="truck-fast" size={18} color={Colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.trackTitle}>
                      {s.warehouse} — {s.status} ({s.eta})
                    </Text>
                    <Text style={styles.trackSub}>
                      {s.vehicleNo} • Driver {s.driverPhone}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg, paddingBottom: 40 },
  ledgerCard: {
    backgroundColor: Colors.secondary,
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginBottom: Spacing.md,
  },
  ledgerTitle: { color: '#94A3B8', fontSize: 11, fontWeight: '800' },
  ledgerStats: { color: Colors.textOnDark, fontSize: 15, fontWeight: '800', marginTop: 2 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },
  emptyBox: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyText: { color: Colors.textMuted, marginTop: 8, textAlign: 'center', fontSize: 14 },
  hintBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.warningLight,
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginBottom: Spacing.md,
  },
  hintText: { fontSize: 12, fontWeight: '700', color: Colors.warning, flex: 1 },
  cartCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: 8,
  },
  cartBrand: { fontSize: 11, fontWeight: '800', color: Colors.primary },
  cartName: { fontSize: 14, fontWeight: '700', color: Colors.text, marginTop: 2 },
  cartPrice: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qBtnText: { color: Colors.textOnDark, fontSize: 18, fontWeight: '700' },
  qVal: { fontSize: 15, fontWeight: '800', minWidth: 24, textAlign: 'center' },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 46,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '800', color: Colors.success },
  rfqBox: {
    backgroundColor: Colors.accentLight,
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginTop: 10,
  },
  rfqTitle: { fontSize: 13, fontWeight: '800', color: Colors.accent, marginBottom: 8 },
  rfqSubmit: {
    backgroundColor: Colors.accent,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rfqSubmitText: { color: Colors.textOnDark, fontWeight: '800', fontSize: 13 },
  formCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  input: {
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 14,
    color: Colors.text,
    marginBottom: 10,
  },
  pinRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  pinBadge: {
    backgroundColor: Colors.successLight,
    paddingHorizontal: 10,
    height: 46,
    borderRadius: Radius.md,
    justifyContent: 'center',
  },
  pinBadgeText: { fontSize: 12, fontWeight: '800', color: Colors.success },
  splitNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.accentLight,
    padding: 10,
    borderRadius: Radius.sm,
  },
  splitText: { fontSize: 12, fontWeight: '700', color: Colors.accent, flex: 1 },
  payGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  payChip: {
    width: '48.5%',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    alignItems: 'center',
  },
  payChipActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  payText: { fontSize: 12, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  payTextActive: { color: Colors.primaryDark },
  summaryCard: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  sumLabel: { fontSize: 14, color: Colors.textSecondary },
  sumVal: { fontSize: 14, fontWeight: '700', color: Colors.text },
  sumTotalRow: { borderTopWidth: 1.5, borderTopColor: Colors.border, marginTop: 6, paddingTop: 8 },
  sumTotalLabel: { fontSize: 16, fontWeight: '800', color: Colors.text },
  sumTotalVal: { fontSize: 18, fontWeight: '800', color: Colors.primary },
  checkoutBtn: {
    marginTop: Spacing.md,
    backgroundColor: Colors.primary,
    height: 54,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutBtnText: { color: Colors.textOnDark, fontSize: 15, fontWeight: '800' },
  orderCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.md,
  },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  orderId: { fontSize: 14, fontWeight: '800', color: Colors.text },
  orderSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  ewayText: { fontSize: 11, fontWeight: '700', color: Colors.success, marginTop: 2 },
  pdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.secondary,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.sm,
  },
  pdfBtnText: { color: Colors.textOnDark, fontSize: 11, fontWeight: '700' },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceAlt,
  },
  trackTitle: { fontSize: 12, fontWeight: '700', color: Colors.text },
  trackSub: { fontSize: 11, color: Colors.textMuted },
});
