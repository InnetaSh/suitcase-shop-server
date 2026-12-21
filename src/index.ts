import 'dotenv/config';
import { env } from './config/env.js';
import { app } from './app.js';
import { prisma } from './lib/prisma.js';
import { connectMongo } from './lib/mongo.js';

const startServer = async () => {
  try {
    await connectMongo();
    await prisma.$queryRaw`SELECT 1`;
    console.log('🐘 Connected to PostgreSQL');

    app.listen(env.PORT, () => {
      console.log(`Server is running on http://localhost:${env.PORT}`);
    });
  } catch (error) {
    console.error('❌ Failed to start the server:', error);
    process.exit(1);
  }
};

startServer();