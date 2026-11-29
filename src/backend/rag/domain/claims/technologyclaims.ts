import type { RagSourceType } from '../sources/ragsource.types.js';
import type { IRetrievedContext } from '../sources/retrievedcontext.types.js';
import type { IRetrievalRoute } from '../routing/retrievalroute.types.js';
import { isCompanyEntity } from '../technologies/technologynames.js';
import {
  getTechnologyEvidencePattern,
  isDisqualifyingTechnologyEvidence,
  removeIdioms,
} from '../technologies/technologyevidence.js';

export const AUTHORITATIVE_TECHNOLOGY_SOURCE_TYPES: RagSourceType[] = [
  'working_with_us',
  'project',
  'faq',
  'homepage',
  'about',
];
export const TECHNICAL_WRITING_SOURCE_TYPES: RagSourceType[] = ['blog_post', 'pattern'];

const SOURCE_TYPE_PRIORITY = new Map(
  AUTHORITATIVE_TECHNOLOGY_SOURCE_TYPES.map((sourceType, index) => [sourceType, index])
);

export function filterExactTechnologyEvidence(
  contexts: IRetrievedContext[],
  technology: string | undefined
): IRetrievedContext[] {
  if (!technology) {
    return contexts;
  }

  const technologyPattern = getTechnologyEvidencePattern(technology);
  return contexts.filter(context => {
    const content = removeIdioms(context.content);
    return technologyPattern.test(content) && !isDisqualifyingTechnologyEvidence(content, technology);
  });
}

export function shouldUseBlogTechnologyEvidence(
  route: IRetrievalRoute,
  person: unknown | null,
  entitySource: unknown | null
): boolean {
  if (person || (entitySource && !isCompanyEntity(route.entity))) {
    return false;
  }

  return Boolean(route.technology) || route.topic === 'architecture';
}

export function getTechnologySourcePriority(sourceType: RagSourceType): number {
  return SOURCE_TYPE_PRIORITY.get(sourceType) ?? Number.MAX_SAFE_INTEGER;
}
