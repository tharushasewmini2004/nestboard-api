import mongoose from 'mongoose';

export async function connectDatabase() {
  const isProd = process.env.NODE_ENV === 'production';
  const uri = process.env.MONGODB_URI ?? (isProd ? undefined : 'mongodb://127.0.0.1:27017/nestboard');

  if (!uri) {
    throw new Error('MONGODB_URI is required in production');
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: isProd ? 10000 : 3000 });
    console.log('Connected to MongoDB');
    return;
  } catch (err) {
    if (isProd) {
      throw new Error(`MongoDB connection failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    console.warn('Local MongoDB unavailable, starting in-memory database for development...');
  }

  // Variable specifier avoids tsc resolving this dev-only package in production builds.
  const devMemoryServerPkg = 'mongodb-memory-server';
  const { MongoMemoryServer } = (await import(devMemoryServerPkg)) as {
    MongoMemoryServer: { create(): Promise<{ getUri(): string }> };
  };
  const memory = await MongoMemoryServer.create();
  await mongoose.connect(memory.getUri());
  console.log('Connected to in-memory MongoDB (dev mode)');
}
