import type { IRetrievalItemResult } from '../routing/retrievalitems.js';
import { isCompanyEntity } from '../technologies/technologynames.js';

export function createUnconfirmedTechnologyAnswer(
  results: IRetrievalItemResult[],
  responseLanguage: string
): string | null {
  if (results.length !== 1 || !isEnglishResponseLanguage(responseLanguage)) {
    return null;
  }

  const { plan } = results[0];

  if (plan.topic === 'location') {
    return 'We are remote-first, with headquarters in Garajau, Caniço, Madeira, and Aldoar, Porto. For in-person meetings, exact addresses, or walk-ins, please book a meeting or email hello@arg.software so we can coordinate the right location.';
  }

  if (plan.topic === 'industry') {
    return [
      'We cannot confirm specific published experience in that industry from the available public material.',
      'That does not mean we would reject it: we have worked successfully across different industries and domains, and we adapt when the problem, constraints, and delivery setup make sense.',
      'Our motivation is to offer the right software solution rather than be blocked by industry-specific context, so the best next step is to share the requirements and let us assess the fit properly.',
    ].join(' ');
  }

  if (plan.topic !== 'technology' || !plan.technology) {
    return null;
  }

  // A named person or project without evidence is answered by the model, not as ARG's stack.
  if (plan.entity.trim() && !isCompanyEntity(plan.entity)) {
    return null;
  }

  return [
    `${plan.technology} is not part of our usual or preferred stack.`,
    'Our preferred production stack is TypeScript, JavaScript, and C#, and we also use Python when it fits the problem.',
    `That said, the language or tool is just the vehicle for the outcome, not a bottleneck. If ${plan.technology} is the right fit for your project, we can assess and adapt.`,
  ].join(' ');
}

function isEnglishResponseLanguage(responseLanguage: string): boolean {
  if (!responseLanguage) {
    return true;
  }

  const normalizedLanguage = responseLanguage.toLowerCase();
  return normalizedLanguage.includes('english') || normalizedLanguage.startsWith('en');
}
