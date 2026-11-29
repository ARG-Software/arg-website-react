import { normalizeName } from '../shared/text.js';

export function isCompanyEntity(entity: string): boolean {
  const normalizedEntity = normalizeName(entity);
  return normalizedEntity === 'arg' || normalizedEntity === 'arg software';
}
