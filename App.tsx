import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ProductDetailModal } from './src/components/ProductDetailModal';
import { AppProvider, useApp } from './src/context/AppContext';
import { AdminScreen } from './src/screens/AdminScreen';
import { CartCheckoutScreen } from './src/screens/CartCheckoutScreen';
import { CatalogScreen } from './src/screens/CatalogScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { Colors } from './src/theme/colors';
import { CategoryId, Product } from './src/types/catalog';

type TabKey = 'home' | 'catalog' | 'cart' | 'admin';

function MainShell() {
  const { user, cart } = useApp();
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [activeCategory, setActiveCategory] = useState<CategoryId>('cement');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <StatusBar style="light" />
        <LoginScreen />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.screenArea}>
        {activeTab === 'home' && (
          <HomeScreen
            onSelectCategory={(cat) => {
              setActiveCategory(cat);
              setActiveTab('catalog');
            }}
            onSelectProduct={setSelectedProduct}
            onOpenAdmin={() => setActiveTab('admin')}
          />
        )}
        {activeTab === 'catalog' && (
          <CatalogScreen
            activeCategory={activeCategory}
            onChangeCategory={setActiveCategory}
            onSelectProduct={setSelectedProduct}
          />
        )}
        {activeTab === 'cart' && <CartCheckoutScreen />}
        {activeTab === 'admin' && <AdminScreen />}
      </View>

      {/* Bottom Tab Navigation */}
      <View style={styles.bottomBar}>
        <TabButton
          icon="home"
          label="Home"
          active={activeTab === 'home'}
          onPress={() => setActiveTab('home')}
        />
        <TabButton
          icon="grid"
          label="Catalog"
          active={activeTab === 'catalog'}
          onPress={() => setActiveTab('catalog')}
        />
        <TabButton
          icon="cart"
          label={`Cart${cart.length > 0 ? ` (${cart.length})` : ''}`}
          active={activeTab === 'cart'}
          onPress={() => setActiveTab('cart')}
        />
        <TabButton
          icon="shield-checkmark"
          label="Admin"
          active={activeTab === 'admin'}
          onPress={() => setActiveTab('admin')}
        />
      </View>

      <ProductDetailModal
        key={selectedProduct?.id ?? 'none'}
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </SafeAreaView>
  );
}

function TabButton({
  icon,
  label,
  active,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.tabItem} onPress={onPress} activeOpacity={0.8}>
      <Ionicons
        name={icon}
        size={22}
        color={active ? Colors.primary : Colors.textMuted}
      />
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <MainShell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  screenArea: { flex: 1 },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderTopWidth: 1.5,
    borderTopColor: Colors.border,
    paddingVertical: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  tabLabel: { fontSize: 11, fontWeight: '700', color: Colors.textMuted, marginTop: 2 },
  tabLabelActive: { color: Colors.primary },
});
