import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { seedMongoIfEmpty } from '../models/mongoStore.js';

dotenv.config();

let isConnectedToMongo = false;

export const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (mongoUri && mongoUri.trim() !== '') {
    try {
      console.log('Connecting to MongoDB cluster...');
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 10,
      });
      isConnectedToMongo = true;
      console.log('MongoDB connected successfully.');
      const seedRes = await seedMongoIfEmpty().catch((e) => ({ seeded: false, reason: e.message }));
      if (seedRes?.seeded) {
        console.log(`Initialized empty MongoDB Atlas database with synthetic baseline data (${seedRes.users} users, ${seedRes.doctors} doctors).`);
      }
      return true;
    } catch (err) {
      // Never print the URI or embedded credentials in logs
      console.error(`MongoDB connection error: ${err.message}`);
      isConnectedToMongo = false;
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Failed to connect to MongoDB Atlas in production mode.');
      }
      console.warn('Operating in non-persistent IN_MEMORY_DEV_ONLY mode (development only).');
      return false;
    }
  } else {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: MONGODB_URI is required in production mode. Silent fallback to in-memory storage is disabled.');
    }
    console.log('MONGODB_URI not specified. Operating in non-persistent IN_MEMORY_DEV_ONLY mode.');
    isConnectedToMongo = false;
    return false;
  }
};

export const disconnectDB = async () => {
  if (isConnectedToMongo) {
    await mongoose.disconnect();
    isConnectedToMongo = false;
    console.log('MongoDB disconnected cleanly.');
  }
};

export const getDbStatus = () => ({
  mode: isConnectedToMongo ? 'MONGODB_ATLAS' : 'IN_MEMORY_DEV_ONLY',
  connected: isConnectedToMongo,
  persistent: isConnectedToMongo,
  timestamp: new Date().toISOString(),
});
