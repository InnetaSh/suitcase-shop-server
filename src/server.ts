import dotenv from 'dotenv';
import { app } from './app.js';
import { connectMongo, disconnectMongo } from './lib/mongo.js';
import { prisma } from './lib/prisma.js';
import { cleanupRunner } from './workers/cleanupWorker.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  try {
    await connectMongo();

    const server = app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });

    cleanupRunner.start();

    const shutdown = async (signal: string) => {
      console.log(`[Server] Received ${signal}, shutting down gracefully...`);

      server.close(async (err) => {
        if (err) {
          console.error('[Server] Error closing HTTP server:', err);
        }

        try {
          await cleanupRunner.stop();
          await disconnectMongo();
          await prisma.$disconnect();
          process.exit(0);
        } catch (cleanupErr) {
          console.error('[Server] Error during shutdown:', cleanupErr);
          process.exit(1);
        }
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('[Server] Failed to start:', err);

    try {
      await cleanupRunner.stop();
      await disconnectMongo();
      await prisma.$disconnect();
    } finally {
      process.exit(1);
    }
  }
}

void start();