import 'dotenv/config';
import { env } from './config/env.js';
import { app } from './app.js';
import { prisma, disconnectPrisma } from './lib/prisma.js';
import { connectMongo, disconnectMongo } from './lib/mongo.js';
import { cleanupRunner } from './workers/cleanupWorker.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function closeResources(): Promise<void> {
  const results = await Promise.allSettled([
    cleanupRunner.stop(),
    disconnectMongo(),
    disconnectPrisma(),
  ]);

  for (const res of results) {
    if (res.status === 'rejected') {
      console.error('[Server] Cleanup error:', res.reason);
    }
  }
}

async function startServer(): Promise<void> {
  let server: ReturnType<typeof app.listen> | undefined;
  let isShuttingDown = false;

  const shutdown = async (signal: string, exitCode = 0) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`[Server] Received ${signal}, shutting down gracefully...`);

    const forceTimer = setTimeout(() => {
      console.error('[Server] Shutdown timed out, forcing exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    if (server) {
      await new Promise<void>((resolve) => {
        server!.close((err) => {
          if (err) {
            console.error('[Server] Error closing HTTP server:', err);
          }
          resolve();
        });
        server!.closeIdleConnections?.();
      });
    }

    await closeResources();
    clearTimeout(forceTimer);
    process.exit(exitCode);
  };

  try {
    await connectMongo();
    await prisma.$queryRaw`SELECT 1`;
    console.log('🐘 Connected to PostgreSQL');

    server = app.listen(env.PORT, () => {
      console.log(`Server is running on http://localhost:${env.PORT}`);
    });

    cleanupRunner.start();

    process.on('SIGTERM', () => void shutdown('SIGTERM', 0));
    process.on('SIGINT', () => void shutdown('SIGINT', 0));
  } catch (error) {
    console.error('❌ Failed to start the server:', error);
    await closeResources();
    process.exit(1);
  }
}

void startServer();