import type { IRetrievalItemResult } from '../../domain/routing/retrievalitems.js';
import { isCompanyEntity } from '../../domain/technologies/technologynames.js';

export function buildAnswerQuestion(
  originalQuestion: string,
  results: IRetrievalItemResult[]
): string {
  if (results.length <= 1) {
    const resolvedQuestion = results[0]?.retrievalQuestion;

    if (resolvedQuestion && resolvedQuestion !== originalQuestion) {
      return [
        originalQuestion,
        '',
        `Resolved current-page reference: ${resolvedQuestion}`,
      ].join('\n');
    }

    return originalQuestion;
  }

  const parts = results
    .map((result, index) => {
      let status = result.contexts.length > 0 ? 'context retrieved' : 'no context retrieved';
      const isCompanyTechnologyPart =
        result.plan.topic === 'technology' &&
        Boolean(result.plan.technology) &&
        (!result.plan.entity.trim() || isCompanyEntity(result.plan.entity));
      if (result.contexts.length === 0 && isCompanyTechnologyPart) {
        status = `no context retrieved; ${result.plan.technology} is not part of our usual stack, so say that and that the stack is not a blocker`;
      }
      return `${index + 1}. ${result.retrievalQuestion} (${status})`;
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
