import { Platform } from 'react-native';
import { AuthUser, CustomerKYC, Order, Product, RFQRequest, UserRole } from '../types/catalog';

const DEFAULT_BASE_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000/api' : 'http://localhost:4000/api';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || DEFAULT_BASE_URL;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers ?? {}),
      },
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error((errBody as { error?: string }).error || `HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export const mongoApi = {
  health: () => request<{ ok: boolean; mongoConnected: boolean }>('/health'),

  requestOtp: (name: string, phone: string, role: UserRole) =>
    request<{ ok: boolean; phone: string; expiresInSec: number; demoOtp: string }>(
      '/auth/request-otp',
      { method: 'POST', body: JSON.stringify({ name, phone, role }) }
    ),

  verifyOtp: (phone: string, otp: string) =>
    request<{ ok: boolean; user: AuthUser }>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, otp }),
    }),
  getProducts: () => request<Product[]>('/products'),
  getOrders: () => request<Order[]>('/orders'),
  getRfqs: () => request<RFQRequest[]>('/rfqs'),
  getKyc: () => request<CustomerKYC[]>('/kyc'),

  createOrder: (order: Order) =>
    request<Order>('/orders', { method: 'POST', body: JSON.stringify(order) }),

  createRfq: (rfq: RFQRequest) =>
    request<RFQRequest>('/rfqs', { method: 'POST', body: JSON.stringify(rfq) }),

  updateProductPrice: (productId: string, basePricePerUnit: number) =>
    request<Product>(`/products/${productId}/price`, {
      method: 'PATCH',
      body: JSON.stringify({ basePricePerUnit }),
    }),

  bulkUpdatePrices: (updates: { sku: string; basePricePerUnit: number }[]) =>
    request<{ updated: number }>('/products/bulk-prices', {
      method: 'POST',
      body: JSON.stringify({ updates }),
    }),

  attachCertificate: (productId: string, testCertUri: string, testCertName: string) =>
    request<Product>(`/products/${productId}/certificate`, {
      method: 'PATCH',
      body: JSON.stringify({ testCertUri, testCertName }),
    }),

  updateOrderApproval: (orderId: string, approvalStatus: 'Approved' | 'Rejected') =>
    request<Order>(`/orders/${orderId}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ approvalStatus }),
    }),

  updateKycStatus: (kycId: string, status: 'Verified' | 'Rejected') =>
    request<CustomerKYC>(`/kyc/${kycId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
};
