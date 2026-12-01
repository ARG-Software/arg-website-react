import type { SupabaseClient } from '@supabase/supabase-js';

import type { ILogger } from '../../../logger/ilogger.js';
import type { IRateLimitRepository } from '../../../security/ratelimit.js';

const KEEP_HITS_MS = 2 * 86_400_000;

export class SupabaseRateLimitRepository implements IRateLimitRepository {
  constructor(
    private readonly supabase: SupabaseClient,
    private readonly table: string,
    private readonly logger?: ILogger
  ) {}

  // Returns 0 when the store fails, so the request goes through instead of locking everyone out.
  async hit(bucket: string): Promise<number> {
    const { error: insertError } = await this.supabase.from(this.table).insert({ bucket });

    if (insertError) {
      this.logger?.error('Rate limit repository failed open', { error: insertError, table: this.table });
      return 0;
    }

    const { count, error } = await this.supabase
      .from(this.table)
      .select('bucket', { count: 'exact', head: true })
      .eq('bucket', bucket);

    if (error) {
      this.logger?.error('Rate limit repository failed open', { error, table: this.table });
      return 0;
    }

    // Bucket names carry their window, so old rows never count again; clear them now and then.
    if (Math.random() < 0.02) {
      await this.supabase
        .from(this.table)
        .delete()
        .lt('created_at', new Date(Date.now() - KEEP_HITS_MS).toISOString());
    }

    return count ?? 0;
  }
}
