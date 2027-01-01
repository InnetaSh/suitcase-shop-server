import type { PrismaClient } from '@prisma/client';

export async function recalculateSuitcaseRating(
  prisma: PrismaClient,
  suitcaseModelId: string,
  stats: { avgRating: number; reviewsCount: number },
) {
  await prisma.suitcaseModel.update({
    where: { id: suitcaseModelId },
    data: {
      avgRating: Number(stats.avgRating.toFixed(2)),
      reviewsCount: stats.reviewsCount,
    },
  });
}
