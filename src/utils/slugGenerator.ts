import { randomBytes } from 'node:crypto';

export function generateSlug(name: string): string {
  const cleanName = name
    .trim()
    .toLowerCase()
    .replace(/[^a-zа-яёіїєґ0-9\s-]/g, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return cleanName || 'item';
}

export function withSlugSuffix(baseSlug: string, attempt: number): string {
  if (attempt === 0) return baseSlug;
  if (attempt <= 3) return `${baseSlug}-${attempt + 1}`;
  const suffix = randomBytes(2).toString('hex'); // например, a1b2
  return `${baseSlug}-${suffix}`;
}
