import { CleanupJobStatus, CleanupJobType, Prisma, PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../lib/prisma.js';

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface EnqueueCleanupJobInput {
  type: CleanupJobType;
  payload: Prisma.InputJsonValue;
  maxAttempts?: number;
}

export function createCleanupJobRepository(db: PrismaClient = defaultPrisma) {
  return {
    async enqueueMany(jobs: EnqueueCleanupJobInput[], tx?: DbClient) {
      if (jobs.length === 0) return;
      const client = tx ?? db;

      await client.cleanupJob.createMany({
        data: jobs.map((job) => ({
          type: job.type,
          payload: job.payload,
          status: CleanupJobStatus.PENDING,
          maxAttempts: job.maxAttempts ?? 5,
          nextRunAt: new Date(),
        })),
      });
    },

    async claimDueJobs(limit = 20, staleBeforeMs = 5 * 60 * 1000) {
      const now = new Date();
      const staleBefore = new Date(now.getTime() - staleBeforeMs);

      const candidates = await db.cleanupJob.findMany({
        where: {
          OR: [
            { status: CleanupJobStatus.PENDING, nextRunAt: { lte: now } },
            { status: CleanupJobStatus.PROCESSING, updatedAt: { lte: staleBefore } },
          ],
        },
        orderBy: { createdAt: 'asc' },
        take: limit,
      });

      const claimed = [];
      for (const job of candidates) {
        const updated = await db.cleanupJob.updateMany({
          where: {
            id: job.id,
            status: job.status,
          },
          data: {
            status: CleanupJobStatus.PROCESSING,
          },
        });
        if (updated.count > 0) {
          claimed.push(job);
        }
      }
      return claimed;
    },

    async markDone(id: string) {
      await db.cleanupJob.update({
        where: { id },
        data: {
          status: CleanupJobStatus.DONE,
          lastError: null,
        },
      });
    },

    async markRetryOrFailed(
      id: string,
      currentAttempts: number,
      maxAttempts: number,
      error: unknown
    ) {
      const nextAttempts = currentAttempts + 1;
      const message = error instanceof Error ? error.message : String(error);

      if (nextAttempts >= maxAttempts) {
        await db.cleanupJob.update({
          where: { id },
          data: {
            status: CleanupJobStatus.FAILED,
            attempts: nextAttempts,
            lastError: message.slice(0, 1000),
          },
        });
        return;
      }

      // Экспоненциальный backoff: 10s, 30s, 90s, 270s...
      const delaySec = Math.min(3600, 10 * 3 ** currentAttempts);
      const nextRunAt = new Date(Date.now() + delaySec * 1000);

      await db.cleanupJob.update({
        where: { id },
        data: {
          status: CleanupJobStatus.PENDING,
          attempts: nextAttempts,
          nextRunAt,
          lastError: message.slice(0, 1000),
        },
      });
    },
  };
}

export const cleanupJobRepository = createCleanupJobRepository();