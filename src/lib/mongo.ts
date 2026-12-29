import mongoose from 'mongoose';
import { env } from '../config/env.js';

const MAX_RETRIES = 5;
const BASE_DELAY_MS = 1000;

let listenersRegistered = false;
let isShuttingDown = false;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('error', (err) => {
    console.error('[MongoDB] connection error:', err);
  });

  mongoose.connection.on('disconnected', () => {
    if (!isShuttingDown) {
      console.warn('[MongoDB] disconnected unexpectedly');
    }
  });

  mongoose.connection.on('reconnected', () => {
    console.info('[MongoDB] reconnected');
  });
}

export async function connectMongo(uri = env.MONGODB_URI): Promise<void> {
  if (!uri) {
    throw new Error('MONGODB_URI is not defined');
  }

  registerConnectionListeners();
  isShuttingDown = false;

  if (mongoose.connection.readyState === 1) {
    return;
  }

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await mongoose.connect(uri);
      return;
    } catch (err) {
      console.error(`[MongoDB] connect attempt ${attempt}/${MAX_RETRIES} failed:`, err);

      if (attempt === MAX_RETRIES) {
        throw err;
      }

      const delay = BASE_DELAY_MS * 2 ** (attempt - 1);
      await sleep(delay);
    }
  }
}

export async function disconnectMongo(): Promise<void> {
  isShuttingDown = true;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}