import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { Colors, Radius, Spacing } from '../theme/colors';
import { Product, UnitType, WarehouseName } from '../types/catalog';
import { formatINR, getEstimatedWeightKg, getUnitLabel, getUnitPrice } from '../utils/pricing';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductDetailModal({ product, onClose }: ProductDetailModalProps) {
  const { addToCart, attachTestCertificate } = useApp();
  const [unit, setUnit] = useState<UnitType>(product?.defaultUnit ?? 'bag');
  const [qtyText, setQtyText] = useState(String(product?.minOrderQty ?? 1));
  const [warehouse, setWarehouse] = useState<WarehouseName>(
    product?.warehouseStocks[0]?.warehouse ?? 'Local Depot (City)'
  );

  if (!product) return null;

  const qty = Math.max(1, Number(qtyText) || 1);
  const unitPrice = getUnitPrice(product, unit);
  const baseTotal = unitPrice * qty;
  const gstAmount = Math.round((baseTotal * product.gstPercent) / 100);
  const grandTotal = baseTotal + gstAmount;
  const estWeightKg = getEstimatedWeightKg(product, unit, qty);

  const handleUploadCert = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
      });
      if (!res.canceled && res.assets[0]) {
        attachTestCertificate(product.id, res.assets[0].uri, res.assets[0].name);
        Alert.alert('Test Certificate Attached', res.assets[0].name);
      }
    } catch {
      Alert.alert('Upload Failed', 'Could not pick test certificate file.');
    }
  };

  const handleAdd = () => {
    addToCart(product, unit, qty, warehouse);
    Alert.alert('Added to Cart', `${qty} ${unit} of ${product.brand} added from ${warehouse}.`);
    onClose();
  };

  return (
    <Modal visible={Boolean(product)} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.topBar}>
          <Text style={styles.topTitle}>SPEC CONFIGURATOR</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={Colors.textOnDark} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <Text style={styles.brandSku}>
            {product.brand.toUpperCase()} • SKU {product.sku}
          </Text>
          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.desc}>{product.description}</Text>

          {/* Dynamic Unit Switcher */}
          <Text style={styles.label}>1. SELECT UNIT</Text>
          <View style={styles.unitRow}>
            {product.supportedUnits.map((u) => {
              const active = unit === u;
              return (
                <TouchableOpacity
                  key={u}
                  style={[styles.unitBtn, active && styles.unitBtnActive]}
                  onPress={() => setUnit(u)}
                >
                  <Text style={[styles.unitText, active && styles.unitTextActive]}>
                    {getUnitLabel(u)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Quantity & Steel Bundle/Weight Calculator */}
          <Text style={styles.label}>2. QUANTITY ({unit.toUpperCase()})</Text>
          <View style={styles.qtyRow}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => setQtyText(String(Math.max(1, qty - 1)))}
            >
              <Text style={styles.stepText}>−</Text>
            </TouchableOpacity>
            <TextInput
              style={styles.qtyInput}
              keyboardType="numeric"
              value={qtyText}
              onChangeText={setQtyText}
            />
            <TouchableOpacity style={styles.stepBtn} onPress={() => setQtyText(String(qty + 1))}>
              <Text style={styles.stepText}>+</Text>
            </TouchableOpacity>
          </View>

          {product.category === 'steel' && (
            <View style={styles.calcBox}>
              <Text style={styles.calcTitle}>TMT Weight & Bundle Calculator</Text>
              <Text style={styles.calcLine}>
                • Total Weight: <Text style={styles.bold}>{estWeightKg.toFixed(1)} kg</Text> (
                {(estWeightKg / 1000).toFixed(3)} MT)
              </Text>
              {product.kgPerBar && (
                <Text style={styles.calcLine}>
                  • Approx Bars (12m):{' '}
                  <Text style={styles.bold}>{Math.round(estWeightKg / product.kgPerBar)} bars</Text>
                </Text>
              )}
            </View>
          )}

          {/* Warehouse Stock Selector */}
          <Text style={styles.label}>3. SELECT DISPATCH WAREHOUSE</Text>
          {product.warehouseStocks.map((ws) => {
            const active = warehouse === ws.warehouse;
            return (
              <TouchableOpacity
                key={ws.warehouse}
                style={[styles.wsCard, active && styles.wsCardActive]}
                onPress={() => setWarehouse(ws.warehouse)}
              >
                <View>
                  <Text style={styles.wsName}>{ws.warehouse}</Text>
                  <Text style={styles.wsMeta}>
                    In Stock: {ws.qty} {ws.unitLabel} • Dispatch in {ws.dispatchEta}
                  </Text>
                </View>
                <Ionicons
                  name={active ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={active ? Colors.primary : Colors.textMuted}
                />
              </TouchableOpacity>
            );
          })}

          {/* Steel Test Certificate Upload */}
          {product.category === 'steel' && (
            <TouchableOpacity style={styles.certBtn} onPress={handleUploadCert}>
              <Ionicons name="document-attach" size={20} color={Colors.accent} />
              <Text style={styles.certText}>
                {product.testCertName
                  ? `MTC Attached: ${product.testCertName}`
                  : 'Upload / Attach Mill Test Certificate (PDF/Image)'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Live Price & GST Breakdown */}
          <View style={styles.breakdownCard}>
            <Text style={styles.breakdownTitle}>LIVE PRICE & TAX BREAKDOWN</Text>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Rate per {unit}</Text>
              <Text style={styles.rowVal}>{formatINR(unitPrice)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>HSN Code</Text>
              <Text style={styles.rowVal}>{product.hsnCode}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Taxable Value ({qty} {unit})</Text>
              <Text style={styles.rowVal}>{formatINR(baseTotal)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>GST ({product.gstPercent}%)</Text>
              <Text style={styles.rowVal}>{formatINR(gstAmount)}</Text>
            </View>
            <View style={[styles.row, styles.totalRow]}>
              <Text style={styles.totalLabel}>Total Payable</Text>
              <Text style={styles.totalVal}>{formatINR(grandTotal)}</Text>
            </View>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.addBtn} onPress={handleAdd}>
            <Text style={styles.addBtnText}>ADD TO CART • {formatINR(grandTotal)}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  topBar: {
    backgroundColor: Colors.secondary,
    paddingTop: 48,
    paddingBottom: 14,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topTitle: { color: Colors.textOnDark, fontSize: 16, fontWeight: '800', letterSpacing: 0.8 },
  closeBtn: { padding: 4 },
  body: { padding: Spacing.lg, paddingBottom: 40 },
  brandSku: { fontSize: 12, fontWeight: '800', color: Colors.primary },
  name: { fontSize: 20, fontWeight: '800', color: Colors.text, marginTop: 4 },
  desc: { fontSize: 13, color: Colors.textSecondary, marginTop: 6, lineHeight: 18 },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
    letterSpacing: 0.6,
  },
  unitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  unitBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  unitBtnActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  unitText: { fontSize: 13, fontWeight: '700', color: Colors.text },
  unitTextActive: { color: Colors.primaryDark },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: Colors.textOnDark, fontSize: 24, fontWeight: '700' },
  qtyInput: {
    flex: 1,
    height: 52,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.surface,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  calcBox: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.accentLight,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  calcTitle: { fontSize: 13, fontWeight: '800', color: Colors.accent, marginBottom: 4 },
  calcLine: { fontSize: 13, color: Colors.text, marginTop: 2 },
  bold: { fontWeight: '800' },
  wsCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    marginBottom: 8,
  },
  wsCardActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  wsName: { fontSize: 14, fontWeight: '800', color: Colors.text },
  wsMeta: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  certBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.accent,
    backgroundColor: Colors.surface,
    marginTop: Spacing.md,
  },
  certText: { fontSize: 13, fontWeight: '700', color: Colors.accent, flex: 1 },
  breakdownCard: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  breakdownTitle: { fontSize: 12, fontWeight: '800', color: Colors.textMuted, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  rowLabel: { fontSize: 14, color: Colors.textSecondary },
  rowVal: { fontSize: 14, fontWeight: '700', color: Colors.text },
  totalRow: {
    borderTopWidth: 1.5,
    borderTopColor: Colors.border,
    marginTop: 6,
    paddingTop: 10,
  },
  totalLabel: { fontSize: 16, fontWeight: '800', color: Colors.text },
  totalVal: { fontSize: 18, fontWeight: '800', color: Colors.primary },
  footer: {
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  addBtn: {
    backgroundColor: Colors.primary,
    height: 54,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { color: Colors.textOnDark, fontSize: 16, fontWeight: '800' },
});
