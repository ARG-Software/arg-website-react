import { normalizeName } from '../shared/text.js';

// True for ARG itself or its team however the planner names it ("ARG Software", "the team", "you").
export function isCompanyOrTeamEntity(entity: string): boolean {
  return /\b(?:arg|company|team|studio|we|us|you|your)\b/iu.test(entity);
}

export function isCompanyEntity(entity: string): boolean {
  const normalizedEntity = normalizeName(entity);
  return normalizedEntity === 'arg' || normalizedEntity === 'arg software';
}
