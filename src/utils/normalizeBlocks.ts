import { BadRequestException } from '../errors/BadRequestException';

export function normalizeBlocks(blocks: unknown): string[] | undefined {
  if (blocks === undefined) {
    return undefined;
  }

  if (Array.isArray(blocks)) {
    return blocks.filter((item): item is string => typeof item === 'string');
  }

  if (typeof blocks === 'string') {
    const trimmed = blocks.trim();
    if (!trimmed) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === 'string');
      }
    } catch {
      return [trimmed];
    }
  }

  throw new BadRequestException('Invalid blocks format: expected string[]');
}
