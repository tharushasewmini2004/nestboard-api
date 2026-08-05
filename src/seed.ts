import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { seedDatabase } from './db/seedDatabase.js';

dotenv.config();

async function main() {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/nestboard');
  await seedDatabase(true);
  console.log('Seed complete!');
  console.log('  admin@nestboard.com / password123 (ADMIN)');
  console.log('  guest@nestboard.com / password123 (USER)');
  await mongoose.disconnect();
}

main().catch((err) => { console.error(err); process.exit(1); });
