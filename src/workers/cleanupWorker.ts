import { CleanupJobType } from '@prisma/client';
import { logger } from '../lib/logger.js';
import { cleanupJobRepository as defaultCleanupJobRepo } from '../repositories/cleanupJobRepository.js';
import { suitcaseRepository as defaultSuitcaseRepo } from '../repositories/suitcaseRepository.js';
import { reviewRepository as defaultReviewRepo } from '../repositories/reviewRepository.js';
import { cloudinaryService as defaultCloudinaryService } from '../services/cloudinaryService.js';

export interface CleanupWorkerDeps {
  cleanupJobRepository: typeof defaultCleanupJobRepo;
  suitcaseRepository: typeof defaultSuitcaseRepo;
  reviewRepository: typeof defaultReviewRepo;
  cloudinaryService: typeof defaultCloudinaryService;
}

const defaultDeps: CleanupWorkerDeps = {
  cleanupJobRepository: defaultCleanupJobRepo,
  suitcaseRepository: defaultSuitcaseRepo,
  reviewRepository: defaultReviewRepo,
  cloudinaryService: defaultCloudinaryService,
};

export function createCleanupWorker(deps: CleanupWorkerDeps = defaultDeps) {
  const {
    cleanupJobRepository,
    suitcaseRepository,
    reviewRepository,
    cloudinaryService,
  } = deps;

  return {
    async processCleanupJobs(batchSize = 20) {
      const jobs = await cleanupJobRepository.claimDueJobs(batchSize);

      for (const job of jobs) {
        try {
          if (job.type === CleanupJobType.DELETE_REVIEWS) {
            const payload = job.payload as { suitcaseId?: string };
            if (!payload?.suitcaseId) {
              throw new Error('Missing suitcaseId in DELETE_REVIEWS payload');
            }
            await reviewRepository.deleteAllBySuitcaseId(payload.suitcaseId);
          } else if (job.type === CleanupJobType.DELETE_CLOUDINARY_IMAGE) {
            const payload = job.payload as { url?: string };
            if (!payload?.url) {
              throw new Error('Missing url in DELETE_CLOUDINARY_IMAGE payload');
            }
            const stillUsed = await suitcaseRepository.isImageUrlInUse(payload.url);
            if (!stillUsed) {
              await cloudinaryService.deleteImage(payload.url);
            }
          } else {
            throw new Error(`Unsupported cleanup job type: ${String(job.type)}`);
          }

          await cleanupJobRepository.markDone(job.id);
        } catch (error) {
          logger.error(
            {
              err: error,
              jobId: job.id,
              jobType: job.type,
              attempts: job.attempts,
              maxAttempts: job.maxAttempts,
            },
            'Cleanup job failed'
          );
          await cleanupJobRepository.markRetryOrFailed(
            job.id,
            job.attempts,
            job.maxAttempts,
            error
          );
        }
      }

      return jobs.length;
    },
  };
}

export function createCleanupRunner(
  worker = createCleanupWorker(),
  options: { intervalMs?: number; batchSize?: number } = {}
) {
  const intervalMs = options.intervalMs ?? 30_000;
  const batchSize = options.batchSize ?? 20;

  let timer: NodeJS.Timeout | null = null;
  let activeRun: Promise<number> | null = null;
  let stopping = false;

  const runOnce = async () => {
    if (stopping) return 0;
    if (activeRun) return await activeRun;

    activeRun = worker.processCleanupJobs(batchSize).finally(() => {
      activeRun = null;
    });

    return await activeRun;
  };

  return {
    start() {
      if (timer) return;
      stopping = false;

      const tick = () => {
        if (stopping) return;
        void runOnce().catch((err) => {
          logger.error({ err }, '[CleanupRunner] tick failed');
        });
      };

      tick();
      timer = setInterval(tick, intervalMs);
      timer.unref?.();
    },

    async stop() {
      stopping = true;
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      if (activeRun) {
        await activeRun.catch(() => undefined);
      }
    },
  };
}

export const cleanupWorker = createCleanupWorker();
export const cleanupRunner = createCleanupRunner(cleanupWorker);