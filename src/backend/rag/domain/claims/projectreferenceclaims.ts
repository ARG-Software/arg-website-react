import type { RagSourceMetadata } from '../sources/ragsource.types.js';

export function getReferenceRank(metadata: RagSourceMetadata | null | undefined): number {
  const rank = metadata?.reference_rank;
  return typeof rank === 'number' ? rank : Number.POSITIVE_INFINITY;
}
