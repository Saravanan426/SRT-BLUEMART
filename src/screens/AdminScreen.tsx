import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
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
import { Colors, Radius, Spacing } from '../theme/colors';
import { formatINR } from '../utils/pricing';

export function AdminScreen() {
  const {
    products,
    orders,
    rfqs,
    kycList,
    updateProductPrice,
    applyCsvPriceSheet,
    updateOrderApproval,
    updateKycStatus,
  } = useApp();

  const [csvText, setCsvText] = useState('CEM-UT-53,420\nTMT-AG-12,65.5');
  const [editingPrices, setEditingPrices] = useState<Record<string, string>>({});

  const lowStockItems = useMemo(() => {
    const alerts: { productName: string; sku: string; warehouse: string; qty: number; unit: string }[] = [];
    for (const p of products) {
      for (const ws of p.warehouseStocks) {
        const threshold = p.category === 'tools' ? 10 : 100;
        if (ws.qty < threshold) {
          alerts.push({
            productName: p.name,
            sku: p.sku,
            warehouse: ws.warehouse,
            qty: ws.qty,
            unit: ws.unitLabel,
          });
        }
      }
    }
    return alerts;
  }, [products]);

  const handleApplyCsv = () => {
    const res = applyCsvPriceSheet(csvText);
    Alert.alert('Price Sheet Applied', `Updated ${res.updated} SKUs (${res.errors} skipped).`);
  };

  const handlePickCsvFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/plain', '*/*'],
      });
      if (!res.canceled && res.assets[0]) {
        Alert.alert('CSV Selected', `Loaded ${res.assets[0].name}. Tap Apply CSV to update rates.`);
      }
    } catch {
      Alert.alert('Error', 'Could not open CSV file picker.');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Stock Alerts */}
      <Text style={styles.sectionTitle}>LOW STOCK ALERTS ({lowStockItems.length})</Text>
      {lowStockItems.map((a, idx) => (
        <View key={`${a.sku}-${idx}`} style={styles.alertCard}>
          <Ionicons name="warning" size={20} color={Colors.danger} />
          <View style={{ flex: 1 }}>
            <Text style={styles.alertTitle}>{a.productName}</Text>
            <Text style={styles.alertSub}>
              {a.warehouse} • Only {a.qty} {a.unit} left
            </Text>
          </View>
        </View>
      ))}

      {/* Daily Price-Sheet Uploader */}
      <Text style={styles.sectionTitle}>DAILY PRICE-SHEET UPLOADER (CSV)</Text>
      <View style={styles.card}>
        <Text style={styles.helperText}>Format: SKU,NewBasePrice (one per line)</Text>
        <TextInput
          style={styles.csvInput}
          multiline
          value={csvText}
          onChangeText={setCsvText}
        />
        <View style={styles.rowBtns}>
          <TouchableOpacity style={styles.outlineBtn} onPress={handlePickCsvFile}>
            <Text style={styles.outlineBtnText}>Pick CSV File</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryBtn} onPress={handleApplyCsv}>
            <Text style={styles.primaryBtnText}>Apply CSV Rates</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Quick Inline Rate Editor */}
      <Text style={styles.sectionTitle}>QUICK EDIT PER BRAND / GRADE</Text>
      {products.slice(0, 8).map((p) => {
        const draft = editingPrices[p.id] ?? String(p.basePricePerUnit);
        return (
          <View key={p.id} style={styles.rateRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rateSku}>{p.sku}</Text>
              <Text style={styles.rateName} numberOfLines={1}>
                {p.name}
              </Text>
            </View>
            <TextInput
              style={styles.rateInput}
              keyboardType="numeric"
              value={draft}
              onChangeText={(val) => setEditingPrices((prev) => ({ ...prev, [p.id]: val }))}
            />
            <TouchableOpacity
              style={styles.saveMiniBtn}
              onPress={() => {
                const num = Number(draft);
                if (!Number.isNaN(num) && num > 0) {
                  updateProductPrice(p.id, num);
                  Alert.alert('Rate Updated', `${p.sku} is now ${formatINR(num)}/${p.defaultUnit}`);
                }
              }}
            >
              <Text style={styles.saveMiniText}>Save</Text>
            </TouchableOpacity>
          </View>
        );
      })}

      {/* Order & RFQ Approval */}
      <Text style={styles.sectionTitle}>ORDER APPROVAL QUEUE ({orders.length})</Text>
      {orders.length === 0 && rfqs.length === 0 ? (
        <Text style={styles.emptyText}>No orders or RFQs pending right now.</Text>
      ) : (
        orders.map((ord) => (
          <View key={ord.id} style={styles.card}>
            <View style={styles.kycTop}>
              <View>
                <Text style={styles.rateName}>
                  {ord.id} • {ord.customerName}
                </Text>
                <Text style={styles.helperText}>
                  {formatINR(ord.grandTotal)} • {ord.paymentMethod} • {ord.approvalStatus}
                </Text>
              </View>
              <View style={styles.miniActions}>
                <TouchableOpacity
                  style={[styles.badgeBtn, { backgroundColor: Colors.success }]}
                  onPress={() => updateOrderApproval(ord.id, 'Approved')}
                >
                  <Text style={styles.badgeBtnText}>Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.badgeBtn, { backgroundColor: Colors.danger }]}
                  onPress={() => updateOrderApproval(ord.id, 'Rejected')}
                >
                  <Text style={styles.badgeBtnText}>Reject</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ))
      )}

      {/* Customer KYC / GST Verification */}
      <Text style={styles.sectionTitle}>CUSTOMER KYC & GST VERIFICATION</Text>
      {kycList.map((k) => (
        <View key={k.id} style={styles.card}>
          <View style={styles.kycTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rateName}>{k.businessName}</Text>
              <Text style={styles.helperText}>
                GSTIN: {k.gstin} • Limit: {formatINR(k.creditLimit)}
              </Text>
              <Text
                style={[
                  styles.kycStatus,
                  { color: k.status === 'Verified' ? Colors.success : Colors.warning },
                ]}
              >
                Status: {k.status}
              </Text>
            </View>
            {k.status !== 'Verified' && (
              <TouchableOpacity
                style={[styles.badgeBtn, { backgroundColor: Colors.success }]}
                onPress={() => updateKycStatus(k.id, 'Verified')}
              >
                <Text style={styles.badgeBtnText}>Verify GST</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg, paddingBottom: 40 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.8,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.dangerLight,
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginBottom: 8,
  },
  alertTitle: { fontSize: 13, fontWeight: '800', color: Colors.danger },
  alertSub: { fontSize: 12, color: Colors.text },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.sm,
  },
  helperText: { fontSize: 12, color: Colors.textMuted, marginBottom: 6 },
  csvInput: {
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 10,
    minHeight: 72,
    fontSize: 13,
    color: Colors.text,
  },
  rowBtns: { flexDirection: 'row', gap: 10, marginTop: 10 },
  outlineBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { fontWeight: '800', color: Colors.secondary, fontSize: 13 },
  primaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontWeight: '800', color: Colors.textOnDark, fontSize: 13 },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 8,
  },
  rateSku: { fontSize: 10, fontWeight: '800', color: Colors.primary },
  rateName: { fontSize: 13, fontWeight: '700', color: Colors.text },
  rateInput: {
    width: 78,
    height: 40,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: Radius.sm,
    textAlign: 'center',
    fontWeight: '800',
    fontSize: 14,
  },
  saveMiniBtn: {
    backgroundColor: Colors.secondary,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: Radius.sm,
    justifyContent: 'center',
  },
  saveMiniText: { color: Colors.textOnDark, fontWeight: '800', fontSize: 12 },
  emptyText: { color: Colors.textMuted, fontSize: 13 },
  kycTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  kycStatus: { fontSize: 12, fontWeight: '800', marginTop: 2 },
  miniActions: { flexDirection: 'row', gap: 6 },
  badgeBtn: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: Radius.sm },
  badgeBtnText: { color: Colors.textOnDark, fontSize: 11, fontWeight: '800' },
});
