import type { IRetrievalItemResult } from '../../domain/routing/retrievalitems.js';
import type { RagSourceType } from '../../domain/sources/ragsource.types.js';
import { isCompanyEntity } from '../../domain/technologies/technologynames.js';

// Writing that discusses a technology without showing it in ARG's own stack.
const ARTICLE_SOURCE_TYPES = new Set<RagSourceType>(['blog_post', 'pattern', 'external_page']);

export function buildAnswerQuestion(
  originalQuestion: string,
  results: IRetrievalItemResult[]
): string {
  if (results.length <= 1) {
    const result = results[0];
    const lines = [originalQuestion];

    if (result && result.retrievalQuestion !== originalQuestion) {
      lines.push('', `Resolved current-page reference: ${result.retrievalQuestion}`);
    }

    const stackNote = result ? getUnlistedTechnologyNote(result) : '';

    if (stackNote) {
      lines.push('', `Stack note: ${stackNote}.`);
    }

    return lines.join('\n');
  }

  const parts = results
    .map((result, index) => {
      const status = result.contexts.length > 0 ? 'context retrieved' : 'no context retrieved';
      const stackNote = getUnlistedTechnologyNote(result);
      return `${index + 1}. ${result.retrievalQuestion} (${stackNote ? `${status}; ${stackNote}` : status})`;
    })
    .join('\n');

  return [
    originalQuestion,
    '',
    'The user asked a multi-part question. Answer each part separately and concisely. If a part has no retrieved context, say what we cannot confirm for that part only.',
    'Subquestions:',
    parts,
  ].join('\n');
}

// A question about ARG's stack that no project, FAQ, or policy confirms: say it is outside the usual stack.
function getUnlistedTechnologyNote(result: IRetrievalItemResult): string {
  const { plan, contexts } = result;
  const isCompanyTechnology =
    plan.topic === 'technology' && Boolean(plan.technology) && (!plan.entity.trim() || isCompanyEntity(plan.entity));

  if (!isCompanyTechnology || contexts.some(context => !ARTICLE_SOURCE_TYPES.has(context.sourceType))) {
    return '';
  }

  if (contexts.length === 0) {
    return `${plan.technology} is not part of our usual stack, so say that and that the stack is not a blocker`;
  }

  return `${plan.technology} appears only in our articles, not in our projects, FAQ, or policy, so say it is not part of our usual stack and that the stack is not a blocker; the articles show our knowledge of it, not delivery experience`;
}
