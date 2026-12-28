import * as Linking from 'expo-linking';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { CartItem, Order } from '../types/catalog';
import { calculateCartTotals, formatINR } from './pricing';

function buildItemsTableHtml(items: CartItem[]): string {
  return items
    .map((item, idx) => {
      const unitRate = item.negotiatedPrice ?? item.unitPrice;
      const lineBase = unitRate * item.quantity;
      const lineGst = Math.round((lineBase * item.product.gstPercent) / 100);
      return `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${item.product.name}</strong><br/><small>SKU: ${item.product.sku} | ${item.warehouse}</small></td>
          <td>${item.product.hsnCode}</td>
          <td>${item.quantity} ${item.unit}</td>
          <td>${formatINR(unitRate)}</td>
          <td>${item.product.gstPercent}% (${formatINR(lineGst)})</td>
          <td style="text-align:right"><strong>${formatINR(lineBase + lineGst)}</strong></td>
        </tr>
      `;
    })
    .join('');
}

export async function generateAndShareQuotePDF(
  items: CartItem[],
  customerName: string,
  notes?: string
): Promise<void> {
  const totals = calculateCartTotals(items);
  const quoteNo = `QT-${Math.floor(10000 + Math.random() * 90000)}`;
  const html = `
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #0F172A; }
          .header { display: flex; justify-content: space-between; border-bottom: 3px solid #EA580C; padding-bottom: 12px; }
          .brand { font-size: 22px; font-weight: bold; color: #EA580C; }
          table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 12px; }
          th, td { border: 1px solid #CBD5E1; padding: 8px; text-align: left; }
          th { background: #F1F5F9; }
          .totals { margin-top: 16px; text-align: right; font-size: 14px; }
          .footer { margin-top: 24px; font-size: 11px; color: #64748B; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">SRT BUILDMART</div>
            <div>Cement • TMT Steel • Power Tools • MS/GI Pipes</div>
            <div>GSTIN: 33AABCS9988M1Z2</div>
          </div>
          <div style="text-align:right">
            <strong>QUOTATION: ${quoteNo}</strong><br/>
            Date: ${new Date().toLocaleDateString()}<br/>
            Customer: ${customerName || 'Walk-in Buyer'}
          </div>
        </div>
        <table>
          <thead>
            <tr><th>#</th><th>Item & Depot</th><th>HSN</th><th>Qty</th><th>Rate</th><th>GST</th><th>Total</th></tr>
          </thead>
          <tbody>${buildItemsTableHtml(items)}</tbody>
        </table>
        <div class="totals">
          <div>Taxable Subtotal: <strong>${formatINR(totals.subtotal)}</strong></div>
          <div>Total GST: <strong>${formatINR(totals.gstTotal)}</strong></div>
          <div style="font-size:18px; color:#EA580C; margin-top:6px;">Estimated Grand Total: <strong>${formatINR(totals.grandTotal)}</strong></div>
        </div>
        ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ''}
        <div class="footer">Rates valid for 24 hours. Subject to daily steel & cement market fluctuations.</div>
      </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Share Quote ${quoteNo} via WhatsApp`,
      UTI: 'com.adobe.pdf',
    });
  }
}

export async function generateAndShareInvoicePDF(order: Order): Promise<void> {
  const html = `
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #0F172A; }
          .header { display: flex; justify-content: space-between; border-bottom: 3px solid #0F172A; padding-bottom: 12px; }
          .brand { font-size: 22px; font-weight: bold; color: #EA580C; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
          th, td { border: 1px solid #CBD5E1; padding: 8px; text-align: left; }
          th { background: #F1F5F9; }
          .totals { margin-top: 16px; text-align: right; font-size: 14px; }
          .ship { margin-top: 14px; padding: 10px; background: #F8FAFC; border: 1px solid #CBD5E1; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">SRT BUILDMART — TAX INVOICE</div>
            <div>GSTIN: 33AABCS9988M1Z2 | Chennai Central Depot</div>
          </div>
          <div style="text-align:right">
            <strong>Invoice: ${order.invoiceNumber}</strong><br/>
            Order: ${order.id}<br/>
            ${order.ewayBillNo ? `E-Way Bill: <strong>${order.ewayBillNo}</strong><br/>` : ''}
            Date: ${order.createdAt}
          </div>
        </div>
        <p><strong>Billed To:</strong> ${order.customerName} (${order.phone})<br/>
        <strong>Delivery:</strong> ${order.deliveryAddress} — PIN ${order.pinCode}</p>
        <table>
          <thead>
            <tr><th>#</th><th>Item & Depot</th><th>HSN</th><th>Qty</th><th>Rate</th><th>GST</th><th>Total</th></tr>
          </thead>
          <tbody>${buildItemsTableHtml(order.items)}</tbody>
        </table>
        <div class="totals">
          <div>Taxable Subtotal: <strong>${formatINR(order.subtotal)}</strong></div>
          <div>GST Total: <strong>${formatINR(order.gstTotal)}</strong></div>
          <div style="font-size:18px; color:#15803D; margin-top:6px;">Grand Total (${order.paymentStatus}): <strong>${formatINR(order.grandTotal)}</strong></div>
          <div>Payment: ${order.paymentMethod} | Ref: ${order.paymentRef}</div>
        </div>
        <div class="ship">
          <strong>Dispatch & Split Shipments:</strong><br/>
          ${order.shipments.map((s) => `• ${s.warehouse}: ${s.itemsSummary} | Truck ${s.vehicleNo} (${s.eta})`).join('<br/>')}
        </div>
      </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Share Tax Invoice ${order.invoiceNumber}`,
      UTI: 'com.adobe.pdf',
    });
  }
}

export async function openWhatsAppSummary(text: string, phone?: string): Promise<void> {
  const cleanPhone = phone ? phone.replace(/[^0-9]/g, '') : '';
  const url = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
  await Linking.openURL(url);
}
