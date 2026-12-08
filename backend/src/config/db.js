import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('sanitizeFilter', true);

export async function connectDB(uri = env.mongoUri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}
