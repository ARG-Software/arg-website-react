import type { RagSourceMetadata } from '../sources/ragsource.types.js';

export function getPersonKey(metadata: RagSourceMetadata | null | undefined): string | null {
  return typeof metadata?.person_key === 'string' ? metadata.person_key : null;
}
