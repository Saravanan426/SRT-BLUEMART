import mongoose from 'mongoose';

export async function connectMongoDB(uri: string): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  mongoose.connection.on('connected', () => {
    console.log('[MongoDB] Connected successfully');
  });

  mongoose.connection.on('error', (err) => {
    console.error('[MongoDB] Connection error:', err.message);
  });

  await mongoose.connect(uri);
}
