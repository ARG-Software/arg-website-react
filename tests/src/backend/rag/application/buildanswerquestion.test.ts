import assert from 'node:assert/strict';
import test from 'node:test';

import { buildAnswerQuestion } from '../../../../../src/backend/rag/application/answering/buildanswerquestion.js';
import type { IRetrievalItemResult } from '../../../../../src/backend/rag/domain/routing/retrievalitems.js';
import type { IRetrievedContext } from '../../../../../src/backend/rag/domain/sources/retrievedcontext.types.js';
import type { RagSourceType } from '../../../../../src/backend/rag/domain/sources/ragsource.types.js';

function javaResult(sourceTypes: RagSourceType[], entity = ''): IRetrievalItemResult {
  return {
    retrievalQuestion: 'Does ARG Software work with Java?',
    plan: {
      query: 'Does ARG Software work with Java?',
      mode: 'direct_evidence',
      entity,
      subject: 'Java',
      technology: 'Java',
      topic: 'technology',
      category: 'general',
      currentPage: false,
    },
    route: { kind: 'technology_quality' },
    contexts: sourceTypes.map(sourceType => ({ sourceType }) as IRetrievedContext),
  } as IRetrievalItemResult;
}

test('a stack question answered only by articles says the technology is outside the usual stack', () => {
  const question = buildAnswerQuestion('Vocês trabalham com Java?', [javaResult(['blog_post'])]);

  assert.match(question, /Stack note: Java appears only in our articles/);
});

test('a stack question with project or FAQ evidence gets no stack note', () => {
  assert.doesNotMatch(buildAnswerQuestion('Vocês trabalham com Java?', [javaResult(['blog_post', 'faq'])]), /Stack note/);
});

test('a technology question about a named person gets no stack note', () => {
  assert.doesNotMatch(buildAnswerQuestion('Does Rui know Java?', [javaResult(['blog_post'], 'Rui Rocha')]), /Stack note/);
});
