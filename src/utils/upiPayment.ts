import * as Linking from 'expo-linking';
import { PaymentGateway } from '../types/catalog';

export interface UpiLaunchResult {
  launched: boolean;
  referenceId: string;
  gateway: PaymentGateway;
}

/**
 * Launches a standard UPI Intent deep link (GPay, PhonePe, Paytm, BHIM)
 * or simulates Razorpay / Cashfree hosted checkout in demo mode.
 */
export async function initiatePaymentGateway(
  gateway: PaymentGateway,
  amountInr: number,
  orderNote: string
): Promise<UpiLaunchResult> {
  const refPrefix =
    gateway === 'RAZORPAY' ? 'pay_RZP' : gateway === 'CASHFREE' ? 'cf_TXN' : 'UPI';
  const referenceId = `${refPrefix}_${Date.now().toString().slice(-8)}`;

  if (gateway === 'UPI_INTENT') {
    const upiUrl =
      `upi://pay?pa=srtbuildmart@icici` +
      `&pn=${encodeURIComponent('SRT BuildMart')}` +
      `&am=${amountInr.toFixed(2)}` +
      `&cu=INR` +
      `&tn=${encodeURIComponent(orderNote)}`;

    try {
      const supported = await Linking.canOpenURL(upiUrl);
      if (supported) {
        await Linking.openURL(upiUrl);
        return { launched: true, referenceId, gateway };
      }
    } catch {
      // Simulator / Web fallback
    }
  }

  return { launched: false, referenceId, gateway };
}
