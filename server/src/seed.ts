import dotenv from 'dotenv';
import { INITIAL_KYC_LIST, INITIAL_PRODUCTS } from '../../src/data/mockCatalog.js';
import { connectMongoDB } from './db.js';
import { CustomerKYCModel } from './models/CustomerKYC.js';
import { ProductModel } from './models/Product.js';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/srt_buildmart';

export async function seedDatabase(): Promise<void> {
  await connectMongoDB(MONGODB_URI);

  for (const product of INITIAL_PRODUCTS) {
    await ProductModel.updateOne({ id: product.id }, { $setOnInsert: product }, { upsert: true });
  }

  for (const kyc of INITIAL_KYC_LIST) {
    await CustomerKYCModel.updateOne({ id: kyc.id }, { $setOnInsert: kyc }, { upsert: true });
  }

  console.log(`[Seed] Upserted ${INITIAL_PRODUCTS.length} products and ${INITIAL_KYC_LIST.length} KYC records.`);
}

// Run directly via `npm run seed`
if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}
