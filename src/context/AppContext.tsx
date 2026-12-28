import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  INITIAL_KYC_LIST,
  INITIAL_PRODUCTS,
  INITIAL_TICKER_RATES,
} from '../data/mockCatalog';
import { mongoApi } from '../services/api';
import {
  AuthUser,
  CartItem,
  CustomerKYC,
  Order,
  PaymentGateway,
  Product,
  RFQRequest,
  TickerRate,
  UnitType,
  UserRole,
  WarehouseName,
} from '../types/catalog';
import { calculateCartTotals, getUnitPrice } from '../utils/pricing';

const STORAGE_KEYS = {
  PRODUCTS: '@srt_catalog_cache_v1',
  CART: '@srt_cart_v1',
  ORDERS: '@srt_orders_v1',
  RFQS: '@srt_rfqs_v1',
  ROLE: '@srt_role_v1',
  KYC: '@srt_kyc_v1',
  USER: '@srt_auth_user_v1',
};

interface PlaceOrderPayload {
  customerName: string;
  phone: string;
  pinCode: string;
  deliveryAddress: string;
  unloadingNotes?: string;
  paymentMethod: PaymentGateway;
  paymentRef: string;
  deliveryFee: number;
}

interface AppContextValue {
  user: AuthUser | null;
  loginUser: (authUser: AuthUser) => void;
  logout: () => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  products: Product[];
  tickerRates: TickerRate[];
  cart: CartItem[];
  orders: Order[];
  rfqs: RFQRequest[];
  kycList: CustomerKYC[];
  isOfflineCached: boolean;
  isMongoConnected: boolean;
  lastSyncedAt: string;

  addToCart: (product: Product, unit: UnitType, quantity: number, warehouse: WarehouseName) => void;
  updateCartQty: (cartItemId: string, delta: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;

  submitRFQ: (customerName: string, targetTotal: number, notes: string) => RFQRequest;
  placeOrder: (payload: PlaceOrderPayload) => Order;

  // Admin actions
  updateProductPrice: (productId: string, newBasePrice: number) => void;
  applyCsvPriceSheet: (csvText: string) => { updated: number; errors: number };
  attachTestCertificate: (productId: string, uri: string, name: string) => void;
  updateOrderApproval: (orderId: string, status: 'Approved' | 'Rejected') => void;
  updateKycStatus: (kycId: string, status: 'Verified' | 'Rejected') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [role, setRoleState] = useState<UserRole>('retail');
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [tickerRates, setTickerRates] = useState<TickerRate[]>(INITIAL_TICKER_RATES);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [rfqs, setRfqs] = useState<RFQRequest[]>([]);
  const [kycList, setKycList] = useState<CustomerKYC[]>(INITIAL_KYC_LIST);
  const [isOfflineCached, setIsOfflineCached] = useState<boolean>(false);
  const [isMongoConnected, setIsMongoConnected] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('Just now');

  // Hydrate from offline-tolerant AsyncStorage cache, then sync from MongoDB API
  useEffect(() => {
    (async () => {
      try {
        const [pJson, cJson, oJson, rJson, roleStr, kJson, uJson] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.PRODUCTS),
          AsyncStorage.getItem(STORAGE_KEYS.CART),
          AsyncStorage.getItem(STORAGE_KEYS.ORDERS),
          AsyncStorage.getItem(STORAGE_KEYS.RFQS),
          AsyncStorage.getItem(STORAGE_KEYS.ROLE),
          AsyncStorage.getItem(STORAGE_KEYS.KYC),
          AsyncStorage.getItem(STORAGE_KEYS.USER),
        ]);
        if (pJson) setProducts(JSON.parse(pJson));
        else await AsyncStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(INITIAL_PRODUCTS));

        if (cJson) setCart(JSON.parse(cJson));
        if (oJson) setOrders(JSON.parse(oJson));
        if (rJson) setRfqs(JSON.parse(rJson));
        if (roleStr) setRoleState(roleStr as UserRole);
        if (kJson) setKycList(JSON.parse(kJson));
        if (uJson) {
          const parsedUser = JSON.parse(uJson) as AuthUser;
          setUser(parsedUser);
          setRoleState(parsedUser.role);
        }

        setIsOfflineCached(true);
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      } catch {
        // Fallback to in-memory defaults seamlessly
      }

      // Background sync with MongoDB backend
      try {
        const health = await mongoApi.health();
        if (health.ok && health.mongoConnected) {
          const [remoteProducts, remoteOrders, remoteRfqs, remoteKyc] = await Promise.all([
            mongoApi.getProducts(),
            mongoApi.getOrders(),
            mongoApi.getRfqs(),
            mongoApi.getKyc(),
          ]);
          if (remoteProducts.length > 0) {
            setProducts(remoteProducts);
            AsyncStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(remoteProducts)).catch(() => {});
          }
          if (remoteOrders.length > 0) {
            setOrders(remoteOrders);
            AsyncStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(remoteOrders)).catch(() => {});
          }
          if (remoteRfqs.length > 0) {
            setRfqs(remoteRfqs);
            AsyncStorage.setItem(STORAGE_KEYS.RFQS, JSON.stringify(remoteRfqs)).catch(() => {});
          }
          if (remoteKyc.length > 0) {
            setKycList(remoteKyc);
            AsyncStorage.setItem(STORAGE_KEYS.KYC, JSON.stringify(remoteKyc)).catch(() => {});
          }
          setIsMongoConnected(true);
          setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        }
      } catch {
        setIsMongoConnected(false);
      }
    })();
  }, []);

  const persist = async (key: string, value: unknown) => {
    try {
      await AsyncStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    } catch {
      // ignore storage errors
    }
  };

  const setRole = (nextRole: UserRole) => {
    setRoleState(nextRole);
    persist(STORAGE_KEYS.ROLE, nextRole);
  };

  const loginUser = (authUser: AuthUser) => {
    setUser(authUser);
    setRoleState(authUser.role);
    persist(STORAGE_KEYS.USER, authUser);
    persist(STORAGE_KEYS.ROLE, authUser.role);
  };

  const logout = () => {
    setUser(null);
    AsyncStorage.removeItem(STORAGE_KEYS.USER).catch(() => {});
  };

  const addToCart = (
    product: Product,
    unit: UnitType,
    quantity: number,
    warehouse: WarehouseName
  ) => {
    const unitPrice = getUnitPrice(product, unit);
    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (i) => i.product.id === product.id && i.unit === unit && i.warehouse === warehouse
      );
      let next: CartItem[];
      if (existingIdx >= 0) {
        next = prev.map((item, idx) =>
          idx === existingIdx ? { ...item, quantity: item.quantity + quantity } : item
        );
      } else {
        next = [
          ...prev,
          {
            id: `${product.id}-${unit}-${Date.now()}`,
            product,
            unit,
            quantity,
            unitPrice,
            warehouse,
          },
        ];
      }
      persist(STORAGE_KEYS.CART, next);
      return next;
    });
  };

  const updateCartQty = (cartItemId: string, delta: number) => {
    setCart((prev) => {
      const next = prev
        .map((item) =>
          item.id === cartItemId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0);
      persist(STORAGE_KEYS.CART, next);
      return next;
    });
  };

  const removeFromCart = (cartItemId: string) => {
    setCart((prev) => {
      const next = prev.filter((item) => item.id !== cartItemId);
      persist(STORAGE_KEYS.CART, next);
      return next;
    });
  };

  const clearCart = () => {
    setCart([]);
    persist(STORAGE_KEYS.CART, []);
  };

  const submitRFQ = (customerName: string, targetTotal: number, notes: string): RFQRequest => {
    const rfq: RFQRequest = {
      id: `RFQ-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toLocaleString(),
      customerName: customerName || 'Walk-in Contractor',
      role,
      items: [...cart],
      targetTotal,
      notes,
      status: 'Pending',
    };
    setRfqs((prev) => {
      const next = [rfq, ...prev];
      persist(STORAGE_KEYS.RFQS, next);
      return next;
    });
    mongoApi.createRfq(rfq).catch(() => {});
    return rfq;
  };

  const placeOrder = (payload: PlaceOrderPayload): Order => {
    const totals = calculateCartTotals(cart);
    const grandTotal = totals.grandTotal + payload.deliveryFee;

    // Group items by warehouse for split shipments
    const warehouseMap = new Map<WarehouseName, CartItem[]>();
    for (const item of cart) {
      const list = warehouseMap.get(item.warehouse) ?? [];
      list.push(item);
      warehouseMap.set(item.warehouse, list);
    }

    const shipments = Array.from(warehouseMap.entries()).map(([warehouse, items], idx) => ({
      shipmentId: `SHP-${Date.now().toString().slice(-4)}-${idx + 1}`,
      warehouse,
      itemsSummary: items.map((i) => `${i.product.brand} (${i.quantity} ${i.unit})`).join(', '),
      vehicleNo: idx === 0 ? 'TN-09-CR-4821 (Tata 407)' : 'TN-01-BL-9104 (Eicher 14ft)',
      driverPhone: idx === 0 ? '+91 98400 11223' : '+91 98400 44556',
      status: 'Dispatched' as const,
      eta: warehouse.includes('Local') ? 'Today, 4:30 PM' : 'Today, 6:15 PM',
    }));

    const newOrder: Order = {
      id: `ORD-${Math.floor(10000 + Math.random() * 90000)}`,
      invoiceNumber: `SRT/26-27/${Math.floor(100 + Math.random() * 899)}`,
      ewayBillNo: grandTotal >= 50000 ? `EWB-${Math.floor(100000000000 + Math.random() * 899999999999)}` : undefined,
      createdAt: new Date().toLocaleString(),
      customerName: payload.customerName,
      phone: payload.phone,
      pinCode: payload.pinCode,
      deliveryAddress: payload.deliveryAddress,
      unloadingNotes: payload.unloadingNotes,
      items: [...cart],
      subtotal: totals.subtotal,
      gstTotal: totals.gstTotal,
      grandTotal,
      paymentMethod: payload.paymentMethod,
      paymentRef: payload.paymentRef,
      paymentStatus: payload.paymentMethod === 'B2B_CREDIT' ? 'Credit Ledger' : 'Paid',
      approvalStatus: payload.paymentMethod === 'B2B_CREDIT' ? 'Pending Approval' : 'Approved',
      shipments,
    };

    setOrders((prev) => {
      const next = [newOrder, ...prev];
      persist(STORAGE_KEYS.ORDERS, next);
      return next;
    });
    mongoApi.createOrder(newOrder).catch(() => {});
    clearCart();
    return newOrder;
  };

  const updateProductPrice = (productId: string, newBasePrice: number) => {
    setProducts((prev) => {
      const next = prev.map((p) => {
        if (p.id !== productId) return p;
        const delta = p.basePricePerUnit > 0
          ? Number((((newBasePrice - p.basePricePerUnit) / p.basePricePerUnit) * 100).toFixed(1))
          : 0;
        return { ...p, basePricePerUnit: newBasePrice, priceChangePercent: delta };
      });
      persist(STORAGE_KEYS.PRODUCTS, next);
      return next;
    });
    setTickerRates((prev) =>
      prev.map((t) => {
        const matched = products.find((p) => p.id === productId);
        if (matched && t.label.toLowerCase().includes(matched.brand.toLowerCase())) {
          return { ...t, rate: `₹${newBasePrice}/${matched.defaultUnit}` };
        }
        return t;
      })
    );
    mongoApi.updateProductPrice(productId, newBasePrice).catch(() => {});
  };

  const applyCsvPriceSheet = (csvText: string) => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    let updated = 0;
    let errors = 0;
    const priceMap = new Map<string, number>();

    for (const line of lines) {
      if (line.toLowerCase().startsWith('sku,')) continue;
      const [sku, priceStr] = line.split(',').map((s) => s.trim());
      const parsed = Number(priceStr);
      if (sku && !Number.isNaN(parsed) && parsed > 0) {
        priceMap.set(sku.toUpperCase(), parsed);
      } else {
        errors++;
      }
    }

    setProducts((prev) => {
      const next = prev.map((p) => {
        const nextPrice = priceMap.get(p.sku.toUpperCase());
        if (nextPrice !== undefined) {
          updated++;
          return { ...p, basePricePerUnit: nextPrice };
        }
        return p;
      });
      persist(STORAGE_KEYS.PRODUCTS, next);
      return next;
    });

    const bulkUpdates = Array.from(priceMap.entries()).map(([sku, basePricePerUnit]) => ({
      sku,
      basePricePerUnit,
    }));
    if (bulkUpdates.length > 0) {
      mongoApi.bulkUpdatePrices(bulkUpdates).catch(() => {});
    }

    return { updated, errors };
  };

  const attachTestCertificate = (productId: string, uri: string, name: string) => {
    setProducts((prev) => {
      const next = prev.map((p) =>
        p.id === productId ? { ...p, testCertUri: uri, testCertName: name } : p
      );
      persist(STORAGE_KEYS.PRODUCTS, next);
      return next;
    });
    mongoApi.attachCertificate(productId, uri, name).catch(() => {});
  };

  const updateOrderApproval = (orderId: string, status: 'Approved' | 'Rejected') => {
    setOrders((prev) => {
      const next = prev.map((o) => (o.id === orderId ? { ...o, approvalStatus: status } : o));
      persist(STORAGE_KEYS.ORDERS, next);
      return next;
    });
    mongoApi.updateOrderApproval(orderId, status).catch(() => {});
  };

  const updateKycStatus = (kycId: string, status: 'Verified' | 'Rejected') => {
    setKycList((prev) => {
      const next = prev.map((k) => (k.id === kycId ? { ...k, status } : k));
      persist(STORAGE_KEYS.KYC, next);
      return next;
    });
    mongoApi.updateKycStatus(kycId, status).catch(() => {});
  };

  return (
    <AppContext.Provider
      value={{
        user,
        loginUser,
        logout,
        role,
        setRole,
        products,
        tickerRates,
        cart,
        orders,
        rfqs,
        kycList,
        isOfflineCached,
        isMongoConnected,
        lastSyncedAt,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        submitRFQ,
        placeOrder,
        updateProductPrice,
        applyCsvPriceSheet,
        attachTestCertificate,
        updateOrderApproval,
        updateKycStatus,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
