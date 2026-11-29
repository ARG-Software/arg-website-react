import type { IRetrievedContext } from '../sources/retrievedcontext.types.js';
import type { IRetrievalRoute } from '../routing/retrievalroute.types.js';

export function isTechnicalCapabilityRoute(route: IRetrievalRoute): boolean {
  return route.kind === 'technology_quality' || Boolean(route.technology);
}

export function filterIndividualContextsForCompanyLevelQuestion(
  contexts: IRetrievedContext[],
  excludeNamedIndividualContent = false
): IRetrievedContext[] {
  return contexts.filter(
    context => !isIndividualEvidenceContext(context, excludeNamedIndividualContent)
  );
}

export function isIndividualEvidenceContext(
  context: IRetrievedContext,
  excludeNamedIndividualContent: boolean
): boolean {
  const evidenceScope = context.sourceMetadata.evidence_scope;
  return (
    typeof context.sourceMetadata.person_key === 'string' ||
    (typeof evidenceScope === 'string' && evidenceScope.startsWith('individual_')) ||
    (excludeNamedIndividualContent && isNamedAboutContent(context))
  );
}

// The About story is told through the founders, so it is not company-level stack evidence.
function isNamedAboutContent(context: IRetrievedContext): boolean {
  return context.sourceKey === 'about';
}
