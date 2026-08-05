import mongoose from 'mongoose';

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/nestboard';

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log('Connected to MongoDB');
    return;
  } catch (err) {
    console.warn('Local MongoDB unavailable, starting in-memory database for development...');
  }

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const memory = await MongoMemoryServer.create();
  await mongoose.connect(memory.getUri());
  console.log('Connected to in-memory MongoDB (dev mode)');
}
