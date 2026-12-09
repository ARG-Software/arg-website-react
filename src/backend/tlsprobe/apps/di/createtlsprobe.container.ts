import { createClient } from '@supabase/supabase-js';

import { SupabaseRateLimitRepository } from '../../../shared/infrastructure/repositories/supabase/supabaseratelimit.repository.js';
import { ConsoleLogger } from '../../../shared/logger/console.logger.js';
import { RateLimiter } from '../../../shared/security/ratelimit.js';
import { CheckTlsPostureUseCase } from '../../application/usecases/checktlsposture.usecase.js';
import { NodeTlsPostureProvider } from '../../infrastructure/tls/nodetlsposture.provider.js';
import { TlsProbeConfig } from '../config/tlsprobe.config.js';

export function createTlsProbeContainer() {
  const logger = new ConsoleLogger();
  const config = TlsProbeConfig.load();
  const serviceClient = createClient(config.getDatabaseUrl(), config.getDatabaseServiceRoleKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  return {
    checkTlsPostureUseCase: new CheckTlsPostureUseCase(new NodeTlsPostureProvider()),
    // Shares the admin hits table: bucket names carry the limiter name, so endpoints never count each other.
    rateLimiter: new RateLimiter(
      new SupabaseRateLimitRepository(serviceClient, 'admin_rate_limit_hits', logger),
      config.getRateLimitConfig()
    ),
  };
}
