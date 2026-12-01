import { createHash } from 'node:crypto';

const MINUTE_SECONDS = 60;
const DAY_SECONDS = 86_400;

export type RateLimitScope = 'minute' | 'day' | 'global_day';

export interface IRateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
  scope?: RateLimitScope;
  // True only for the first request over the limit, so alerts fire once per block.
  firstBlock?: boolean;
}

export interface IRateLimiter {
  check(ip: string): Promise<IRateLimitResult>;
}

export interface IRateLimitRepository {
  // Records one request in the bucket and returns how many the bucket now holds.
  hit(bucket: string): Promise<number>;
}

// Per-IP limits shared by the public write endpoints unless an env variable overrides them.
export const DEFAULT_IP_LIMITS = { perMinute: 6, perDay: 30 };

export interface IRateLimitConfig {
  // The endpoint the limiter protects. Its global bucket is its own, so endpoints sharing a table never block each other.
  name: string;
  perMinute: number;
  perDay: number;
  // Daily cap across all IPs, only for endpoints with a real daily budget.
  globalDaily?: number;
  salt: string;
}

export class RateLimiter implements IRateLimiter {
  constructor(
    private readonly repository: IRateLimitRepository,
    private readonly config: IRateLimitConfig
  ) {}

  async check(ip: string): Promise<IRateLimitResult> {
    const { name, perMinute, perDay, globalDaily, salt } = this.config;
    const ipHash = hashIp(ip, salt);
    const checks: { bucket: string; windowSeconds: number; limit: number; scope: RateLimitScope }[] = [
      {
        bucket: getMinuteBucket(name, ipHash),
        windowSeconds: MINUTE_SECONDS,
        limit: perMinute,
        scope: 'minute',
      },
      {
        bucket: getDayBucket(name, ipHash),
        windowSeconds: DAY_SECONDS,
        limit: perDay,
        scope: 'day',
      },
    ];

    if (globalDaily) {
      checks.push({
        bucket: getGlobalDayBucket(name),
        windowSeconds: DAY_SECONDS,
        limit: globalDaily,
        scope: 'global_day',
      });
    }

    // One check at a time, so a request blocked per IP never reaches the global count.
    for (const check of checks) {
      const count = await this.repository.hit(check.bucket);

      if (count > check.limit) {
        const nowSeconds = Math.floor(Date.now() / 1000);
        return {
          allowed: false,
          retryAfterSeconds: check.windowSeconds - (nowSeconds % check.windowSeconds),
          scope: check.scope,
          firstBlock: count === check.limit + 1,
        };
      }
    }

    return { allowed: true };
  }
}

export function hashIp(ip: string, salt: string): string {
  return createHash('sha256').update(`${ip}|${salt}`).digest('hex').slice(0, 16);
}

export function getMinuteBucket(name: string, ipHash: string): string {
  const minute = Math.floor(Date.now() / (MINUTE_SECONDS * 1000));
  return `ip:${name}:${ipHash}:m:${minute}`;
}

export function getDayBucket(name: string, ipHash: string): string {
  const day = Math.floor(Date.now() / (DAY_SECONDS * 1000));
  return `ip:${name}:${ipHash}:d:${day}`;
}

export function getGlobalDayBucket(name: string): string {
  const day = Math.floor(Date.now() / (DAY_SECONDS * 1000));
  return `global:${name}:d:${day}`;
}
