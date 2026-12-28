import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import mongoose from 'mongoose';
import { connectMongoDB } from './db.js';
import { CustomerKYCModel } from './models/CustomerKYC.js';
import { OrderModel } from './models/Order.js';
import { ProductModel } from './models/Product.js';
import { RFQModel } from './models/RFQ.js';
import { UserModel } from './models/User.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

const PORT = Number(process.env.PORT) || 4000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/srt_buildmart';

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    mongoConnected: mongoose.connection.readyState === 1,
    dbName: mongoose.connection.name || null,
  });
});

// Auth: Request OTP (Register / Login with Name + Mobile)
app.post('/api/auth/request-otp', async (req, res) => {
  try {
    const { name, phone, role } = req.body as {
      name?: string;
      phone?: string;
      role?: 'retail' | 'contractor' | 'sales' | 'admin';
    };

    const cleanPhone = (phone || '').replace(/[^0-9]/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      return res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
    }
    const cleanName = (name || '').trim();
    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Enter your full name (at least 2 characters).' });
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    const existing = await UserModel.findOne({ phone: cleanPhone });
    if (existing) {
      existing.name = cleanName;
      if (role) existing.role = role;
      existing.otpCode = otpCode;
      existing.otpExpiresAt = otpExpiresAt;
      await existing.save();
    } else {
      await UserModel.create({
        id: `USR-${Date.now().toString().slice(-6)}`,
        name: cleanName,
        phone: cleanPhone,
        role: role || 'retail',
        otpCode,
        otpExpiresAt,
        isVerified: false,
      });
    }

    res.json({
      ok: true,
      phone: cleanPhone,
      expiresInSec: 300,
      demoOtp: otpCode,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Auth: Verify OTP
app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const { phone, otp } = req.body as { phone?: string; otp?: string };
    const cleanPhone = (phone || '').replace(/[^0-9]/g, '').slice(-10);
    const cleanOtp = (otp || '').trim();

    const user = await UserModel.findOne({ phone: cleanPhone });
    if (!user || !user.otpCode) {
      return res.status(400).json({ error: 'OTP not requested for this number.' });
    }
    if (user.otpExpiresAt && user.otpExpiresAt.getTime() < Date.now()) {
      return res.status(400).json({ error: 'OTP expired. Please request a new OTP.' });
    }
    if (user.otpCode !== cleanOtp) {
      return res.status(401).json({ error: 'Invalid OTP. Please check and try again.' });
    }

    user.isVerified = true;
    user.otpCode = null;
    user.otpExpiresAt = null;
    user.lastLoginAt = new Date();
    await user.save();

    res.json({
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        isVerified: user.isVerified,
      },
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Products
app.get('/api/products', async (_req, res) => {
  try {
    const products = await ProductModel.find({}, { _id: 0, __v: 0 }).lean();
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.patch('/api/products/:id/price', async (req, res) => {
  try {
    const { basePricePerUnit } = req.body as { basePricePerUnit: number };
    const existing = await ProductModel.findOne({ id: req.params.id });
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    const delta =
      existing.basePricePerUnit > 0
        ? Number(
            (((basePricePerUnit - existing.basePricePerUnit) / existing.basePricePerUnit) * 100).toFixed(1)
          )
        : 0;

    existing.basePricePerUnit = basePricePerUnit;
    existing.priceChangePercent = delta;
    await existing.save();

    res.json(existing.toObject());
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.patch('/api/products/:id/certificate', async (req, res) => {
  try {
    const { testCertUri, testCertName } = req.body as {
      testCertUri: string;
      testCertName: string;
    };
    const updated = await ProductModel.findOneAndUpdate(
      { id: req.params.id },
      { $set: { testCertUri, testCertName } },
      { new: true, projection: { _id: 0, __v: 0 } }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Product not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/products/bulk-prices', async (req, res) => {
  try {
    const { updates } = req.body as { updates: { sku: string; basePricePerUnit: number }[] };
    let updated = 0;
    for (const item of updates || []) {
      const result = await ProductModel.updateOne(
        { sku: item.sku.toUpperCase() },
        { $set: { basePricePerUnit: item.basePricePerUnit } }
      );
      if (result.matchedCount > 0) updated++;
    }
    res.json({ updated });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Orders
app.get('/api/orders', async (_req, res) => {
  try {
    const orders = await OrderModel.find({}, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const order = await OrderModel.create(req.body);
    res.status(201).json(order.toObject());
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.patch('/api/orders/:id/approval', async (req, res) => {
  try {
    const { approvalStatus } = req.body as { approvalStatus: 'Approved' | 'Rejected' };
    const updated = await OrderModel.findOneAndUpdate(
      { id: req.params.id },
      { $set: { approvalStatus } },
      { new: true, projection: { _id: 0, __v: 0 } }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Order not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// RFQs
app.get('/api/rfqs', async (_req, res) => {
  try {
    const rfqs = await RFQModel.find({}, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).lean();
    res.json(rfqs);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/rfqs', async (req, res) => {
  try {
    const rfq = await RFQModel.create(req.body);
    res.status(201).json(rfq.toObject());
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Customer KYC
app.get('/api/kyc', async (_req, res) => {
  try {
    const kyc = await CustomerKYCModel.find({}, { _id: 0, __v: 0 }).lean();
    res.json(kyc);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.patch('/api/kyc/:id/status', async (req, res) => {
  try {
    const { status } = req.body as { status: 'Verified' | 'Rejected' };
    const updated = await CustomerKYCModel.findOneAndUpdate(
      { id: req.params.id },
      { $set: { status } },
      { new: true, projection: { _id: 0, __v: 0 } }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'KYC record not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

connectMongoDB(MONGODB_URI)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`[SRT Server] Listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('[SRT Server] MongoDB connection failed:', err.message);
    process.exit(1);
  });
