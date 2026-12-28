import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { Colors, Radius, Spacing } from '../theme/colors';
import { CategoryId, Product, UserRole } from '../types/catalog';
import { formatINR } from '../utils/pricing';

interface HomeScreenProps {
  onSelectCategory: (cat: CategoryId) => void;
  onSelectProduct: (product: Product) => void;
  onOpenAdmin: () => void;
}

const CATEGORIES: { id: CategoryId; label: string; sub: string; icon: string }[] = [
  { id: 'cement', label: 'Cement', sub: 'OPC 43/53, PPC, PSC', icon: 'sack' },
  { id: 'steel', label: 'Steel TMT', sub: '8mm – 25mm Bars', icon: 'reorder-horizontal' },
  { id: 'tools', label: 'Power Tools', sub: 'Drills, Grinders, Cutters', icon: 'tools' },
  { id: 'pipes', label: 'MS & GI Pipes', sub: 'Class A / B / C • 20ft', icon: 'pipe' },
];

const BRAND_PILLS = [
  'All',
  'UltraTech',
  'Ramco',
  'Dalmia',
  'Agni',
  'Tirumala',
  'Ashok',
  'Bosch',
  'Makita',
  'DeWalt',
  'Tata Pipes',
  'Jindal',
];

const ROLES: { id: UserRole; label: string }[] = [
  { id: 'retail', label: 'Retail Buyer' },
  { id: 'contractor', label: 'Contractor' },
  { id: 'sales', label: 'Sales Rep' },
  { id: 'admin', label: 'Admin' },
];

export function HomeScreen({ onSelectCategory, onSelectProduct, onOpenAdmin }: HomeScreenProps) {
  const { user, logout, role, setRole, products, tickerRates, isOfflineCached, isMongoConnected, lastSyncedAt } = useApp();
  const [search, setSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesBrand = selectedBrand === 'All' || p.brand === selectedBrand;
      if (!matchesBrand) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (p.steelSizeMm ? `${p.steelSizeMm}mm`.includes(q) : false) ||
        (p.cementGrade ? p.cementGrade.toLowerCase().includes(q) : false) ||
        (p.pipeDiameter ? p.pipeDiameter.toLowerCase().includes(q) : false)
      );
    });
  }, [products, search, selectedBrand]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Top Header & Offline Cache Indicator */}
      <View style={styles.headerCard}>
        <View style={styles.headerTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.appTitle}>SRT BUILDMART</Text>
            <Text style={styles.appSub}>
              {user ? `Hi, ${user.name} • +91 ${user.phone}` : 'Cement • Steel TMT • Tools • Pipes'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={styles.cacheBadge}>
              <Ionicons
                name={isMongoConnected ? 'server' : isOfflineCached ? 'cloud-done' : 'cloud-offline'}
                size={14}
                color={Colors.success}
              />
              <Text style={styles.cacheText}>
                {isMongoConnected ? `MongoDB • ${lastSyncedAt}` : `Cached ${lastSyncedAt}`}
              </Text>
            </View>
            {user && (
              <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
                <Ionicons name="log-out-outline" size={18} color={Colors.textOnDark} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Role-based Auth Switcher */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.roleRow}>
          {ROLES.map((r) => {
            const active = role === r.id;
            return (
              <TouchableOpacity
                key={r.id}
                style={[styles.roleChip, active && styles.roleChipActive]}
                onPress={() => {
                  setRole(r.id);
                  if (r.id === 'admin') onOpenAdmin();
                }}
              >
                <Text style={[styles.roleText, active && styles.roleTextActive]}>
                  {r.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Daily Rate Ticker */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>TODAY&apos;S MARKET RATES</Text>
        <Text style={styles.liveDot}>● LIVE</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tickerScroll}>
        {tickerRates.map((item) => {
          const isUp = item.delta >= 0;
          return (
            <View key={item.id} style={styles.tickerCard}>
              <Text style={styles.tickerLabel}>{item.label}</Text>
              <View style={styles.tickerRateRow}>
                <Text style={styles.tickerRate}>{item.rate}</Text>
                <Text style={[styles.tickerDelta, { color: isUp ? Colors.danger : Colors.success }]}>
                  {isUp ? `▲ ${item.delta}%` : `▼ ${Math.abs(item.delta)}%`}
                </Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* SKU / Size / Brand Search */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={20} color={Colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search SKU, 12mm, OPC 53, Bosch, GI 1&quot;..."
          placeholderTextColor={Colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={20} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Quick Category Tiles */}
      <Text style={styles.sectionTitle}>CORE CATEGORIES</Text>
      <View style={styles.categoryGrid}>
        {CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={styles.categoryTile}
            onPress={() => onSelectCategory(cat.id)}
            activeOpacity={0.8}
          >
            <View style={styles.catIconWrap}>
              <MaterialCommunityIcons name={cat.icon as any} size={26} color={Colors.primary} />
            </View>
            <Text style={styles.catTitle}>{cat.label}</Text>
            <Text style={styles.catSub}>{cat.sub}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Brand Pills */}
      <Text style={styles.sectionTitle}>TOP BRANDS</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.brandScroll}>
        {BRAND_PILLS.map((brand) => {
          const active = selectedBrand === brand;
          return (
            <TouchableOpacity
              key={brand}
              style={[styles.brandPill, active && styles.brandPillActive]}
              onPress={() => setSelectedBrand(brand)}
            >
              <Text style={[styles.brandPillText, active && styles.brandPillTextActive]}>
                {brand}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Matching Products */}
      <Text style={styles.sectionTitle}>
        {search || selectedBrand !== 'All'
          ? `MATCHING ITEMS (${filtered.length})`
          : 'POPULAR SUPPLY ITEMS'}
      </Text>
      {filtered.slice(0, search || selectedBrand !== 'All' ? 20 : 6).map((p) => (
        <TouchableOpacity
          key={p.id}
          style={styles.productCard}
          onPress={() => onSelectProduct(p)}
          activeOpacity={0.85}
        >
          <View style={styles.productTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.productSku}>
                {p.brand.toUpperCase()} • {p.sku}
              </Text>
              <Text style={styles.productName}>{p.name}</Text>
            </View>
            <View style={styles.priceBadge}>
              <Text style={styles.priceValue}>{formatINR(p.basePricePerUnit)}</Text>
              <Text style={styles.priceUnit}>/ {p.defaultUnit}</Text>
            </View>
          </View>
          <View style={styles.productMetaRow}>
            <Text style={styles.metaText}>HSN {p.hsnCode} • GST {p.gstPercent}%</Text>
            <Text style={styles.metaStock}>
              {p.warehouseStocks[0]?.warehouse.split(' ')[0]}: {p.warehouseStocks[0]?.qty}{' '}
              {p.warehouseStocks[0]?.unitLabel}
            </Text>
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg, paddingBottom: 40 },
  headerCard: {
    backgroundColor: Colors.secondary,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  appTitle: { color: Colors.textOnDark, fontSize: 22, fontWeight: '800', letterSpacing: 0.5 },
  appSub: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  cacheBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.successLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
    gap: 4,
  },
  cacheText: { color: Colors.success, fontSize: 11, fontWeight: '700' },
  logoutBtn: {
    padding: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.secondaryLight,
  },
  roleRow: { marginTop: Spacing.md },
  roleChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.secondaryLight,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  roleChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  roleText: { color: '#CBD5E1', fontSize: 13, fontWeight: '700' },
  roleTextActive: { color: Colors.textOnDark },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
    marginTop: Spacing.sm,
  },
  liveDot: { fontSize: 11, fontWeight: '800', color: Colors.danger },
  tickerScroll: { marginBottom: Spacing.lg },
  tickerCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    marginRight: 10,
    minWidth: 145,
  },
  tickerLabel: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  tickerRateRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  tickerRate: { fontSize: 16, fontWeight: '800', color: Colors.text },
  tickerDelta: { fontSize: 11, fontWeight: '800' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    height: 50,
    marginBottom: Spacing.lg,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, color: Colors.text },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  categoryTile: {
    width: '48.5%',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  catIconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  catTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  catSub: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  brandScroll: { marginBottom: Spacing.lg },
  brandPill: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.full,
    marginRight: 8,
  },
  brandPillActive: { backgroundColor: Colors.secondary, borderColor: Colors.secondary },
  brandPillText: { fontSize: 13, fontWeight: '700', color: Colors.text },
  brandPillTextActive: { color: Colors.textOnDark },
  productCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  productTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  productSku: { fontSize: 11, fontWeight: '800', color: Colors.primary },
  productName: { fontSize: 16, fontWeight: '700', color: Colors.text, marginTop: 2 },
  priceBadge: { alignItems: 'flex-end' },
  priceValue: { fontSize: 18, fontWeight: '800', color: Colors.secondary },
  priceUnit: { fontSize: 11, color: Colors.textMuted, fontWeight: '600' },
  productMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceAlt,
  },
  metaText: { fontSize: 12, color: Colors.textMuted, fontWeight: '600' },
  metaStock: { fontSize: 12, color: Colors.success, fontWeight: '700' },
});
