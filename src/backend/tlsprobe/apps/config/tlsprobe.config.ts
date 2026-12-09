import { TlsProbeError } from '../../application/errors.js';
import type { IRateLimitConfig } from '../../../shared/security/ratelimit.js';

const DEFAULT_RATE_LIMIT_SALT = 'arg-tls-probe-rate-limit';

interface ITlsProbeConfigValues {
  databaseUrl: string;
  databaseServiceRoleKey: string;
  rateLimitPerMinute: number;
  rateLimitPerDay: number;
  globalRateLimitPerDay: number;
  rateLimitSalt: string;
}

export class TlsProbeConfig {
  private constructor(private readonly values: ITlsProbeConfigValues) {}

  static load(env: NodeJS.ProcessEnv = process.env): TlsProbeConfig {
    return new TlsProbeConfig({
      databaseUrl: TlsProbeConfig.requiredEnv(env, 'ADMIN_DATABASE_URL'),
      databaseServiceRoleKey: TlsProbeConfig.requiredEnv(env, 'ADMIN_DATABASE_SERVICE_ROLE_KEY'),
      // One audit makes one request; a queued batch of 10 audits stays well inside these.
      rateLimitPerMinute: TlsProbeConfig.positiveNumberEnv(env, 'TLS_PROBE_RATE_LIMIT_PER_MINUTE', 20),
      rateLimitPerDay: TlsProbeConfig.positiveNumberEnv(env, 'TLS_PROBE_RATE_LIMIT_PER_DAY', 300),
      // Every request opens six connections to a host someone else chose, so the whole endpoint has a daily budget.
      globalRateLimitPerDay: TlsProbeConfig.positiveNumberEnv(env, 'TLS_PROBE_GLOBAL_RATE_LIMIT_PER_DAY', 5_000),
      rateLimitSalt: env.TLS_PROBE_RATE_LIMIT_SALT || DEFAULT_RATE_LIMIT_SALT,
    });
  }

  getDatabaseUrl(): string {
    return this.values.databaseUrl;
  }

  getDatabaseServiceRoleKey(): string {
    return this.values.databaseServiceRoleKey;
  }

  getRateLimitConfig(): IRateLimitConfig {
    return {
      name: 'tls-probe',
      perMinute: this.values.rateLimitPerMinute,
      perDay: this.values.rateLimitPerDay,
      globalDaily: this.values.globalRateLimitPerDay,
      salt: this.values.rateLimitSalt,
    };
  }

  private static requiredEnv(env: NodeJS.ProcessEnv, name: string): string {
    const value = env[name];
    if (!value) {
      throw new TlsProbeError(503, 'configuration_error', 'TLS probe unavailable', `Missing required environment variable: ${name}`);
    }
    return value;
  }

  private static positiveNumberEnv(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
    const value = Number(env[name]);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }
}
