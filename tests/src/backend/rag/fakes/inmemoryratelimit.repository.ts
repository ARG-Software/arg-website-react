import type { IRateLimitRepository } from '../../../../../src/backend/shared/security/ratelimit.js';

export class InMemoryRateLimitRepository implements IRateLimitRepository {
  private readonly counts = new Map<string, number>();

  async hit(bucket: string): Promise<number> {
    const count = (this.counts.get(bucket) ?? 0) + 1;
    this.counts.set(bucket, count);
    return count;
  }
}
