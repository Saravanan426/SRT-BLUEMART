import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { Colors, Radius, Spacing } from '../theme/colors';
import { CategoryId, Product } from '../types/catalog';
import { formatINR } from '../utils/pricing';

interface CatalogScreenProps {
  activeCategory: CategoryId;
  onChangeCategory: (cat: CategoryId) => void;
  onSelectProduct: (product: Product) => void;
}

const CAT_TABS: { id: CategoryId; label: string }[] = [
  { id: 'cement', label: 'Cement' },
  { id: 'steel', label: 'Steel TMT' },
  { id: 'tools', label: 'Power Tools' },
  { id: 'pipes', label: 'Pipes' },
];

export function CatalogScreen({
  activeCategory,
  onChangeCategory,
  onSelectProduct,
}: CatalogScreenProps) {
  const { products } = useApp();
  const [subFilter, setSubFilter] = useState<string>('All');

  const filterChips = useMemo(() => {
    switch (activeCategory) {
      case 'cement':
        return ['All', 'OPC 43', 'OPC 53', 'PPC', 'PSC'];
      case 'steel':
        return ['All', '8mm', '10mm', '12mm', '16mm', '20mm', '25mm'];
      case 'tools':
        return ['All', 'Drill', 'Angle Grinder', 'Cutter', 'Hammer', 'Accessory'];
      case 'pipes':
        return ['All', 'GI', 'MS/Iron', 'Light (A)', 'Medium (B)', 'Heavy (C)'];
    }
  }, [activeCategory]);

  const items = useMemo(() => {
    return products.filter((p) => {
      if (p.category !== activeCategory) return false;
      if (subFilter === 'All') return true;
      if (activeCategory === 'cement') return p.cementGrade === subFilter;
      if (activeCategory === 'steel') return `${p.steelSizeMm}mm` === subFilter;
      if (activeCategory === 'tools') return p.toolType === subFilter;
      if (activeCategory === 'pipes') {
        return p.pipeType === subFilter || p.pipeClass === subFilter;
      }
      return true;
    });
  }, [products, activeCategory, subFilter]);

  return (
    <View style={styles.container}>
      {/* Category Tabs */}
      <View style={styles.tabBar}>
        {CAT_TABS.map((tab) => {
          const active = activeCategory === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
              onPress={() => {
                onChangeCategory(tab.id);
                setSubFilter('All');
              }}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Spec / Grade / Size Filter Chips */}
      <View style={styles.filterWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {filterChips.map((chip) => {
            const active = subFilter === chip;
            return (
              <TouchableOpacity
                key={chip}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSubFilter(chip)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{chip}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        {items.map((p) => (
          <TouchableOpacity
            key={p.id}
            style={styles.card}
            onPress={() => onSelectProduct(p)}
            activeOpacity={0.85}
          >
            <View style={styles.cardRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.brandTag}>
                  {p.brand.toUpperCase()} • {p.sku}
                </Text>
                <Text style={styles.title}>{p.name}</Text>
                <Text style={styles.desc} numberOfLines={2}>
                  {p.description}
                </Text>
              </View>
              <View style={styles.priceBox}>
                <Text style={styles.price}>{formatINR(p.basePricePerUnit)}</Text>
                <Text style={styles.unit}>/{p.defaultUnit}</Text>
              </View>
            </View>

            <View style={styles.specRow}>
              {p.cementGrade && <Text style={styles.specBadge}>{p.cementGrade}</Text>}
              {p.steelSizeMm && (
                <Text style={styles.specBadge}>
                  {p.steelSizeMm}mm • {p.kgPerBar} kg/bar
                </Text>
              )}
              {p.wattage && (
                <Text style={styles.specBadge}>
                  {p.wattage} • {p.warranty}
                </Text>
              )}
              {p.pipeDiameter && (
                <Text style={styles.specBadge}>
                  {p.pipeType} • {p.pipeDiameter} • {p.pipeGauge} • {p.pipeClass}
                </Text>
              )}
              <Text style={styles.gstBadge}>GST {p.gstPercent}%</Text>
            </View>
          </TouchableOpacity>
        ))}
        {items.length === 0 && (
          <Text style={styles.emptyText}>No items match the selected filter.</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Colors.secondary,
    padding: 8,
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: Colors.primary },
  tabText: { color: '#CBD5E1', fontWeight: '700', fontSize: 13 },
  tabTextActive: { color: Colors.textOnDark },
  filterWrap: {
    backgroundColor: Colors.surface,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: Colors.secondary, borderColor: Colors.secondary },
  chipText: { fontSize: 13, fontWeight: '700', color: Colors.text },
  chipTextActive: { color: Colors.textOnDark },
  listContent: { padding: Spacing.lg, paddingBottom: 40 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  brandTag: { fontSize: 11, fontWeight: '800', color: Colors.primary },
  title: { fontSize: 16, fontWeight: '800', color: Colors.text, marginTop: 2 },
  desc: { fontSize: 12, color: Colors.textSecondary, marginTop: 4 },
  priceBox: { alignItems: 'flex-end' },
  price: { fontSize: 18, fontWeight: '800', color: Colors.secondary },
  unit: { fontSize: 11, color: Colors.textMuted, fontWeight: '700' },
  specRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceAlt,
  },
  specBadge: {
    backgroundColor: Colors.accentLight,
    color: Colors.accent,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  gstBadge: {
    backgroundColor: Colors.surfaceAlt,
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  emptyText: { textAlign: 'center', color: Colors.textMuted, marginTop: 40, fontSize: 15 },
});
