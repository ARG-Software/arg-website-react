import assert from 'node:assert/strict';
import test from 'node:test';

import { parseIntentResponse, parseRetrievalPlan } from '../../../../../src/backend/rag/application/llm/outputparsers.js';

test('intent parser accepts conversation transform tasks', () => {
  const result = parseIntentResponse(
    JSON.stringify({
      intent: 'conversation_transform',
      task: 'shorten_previous_answer',
      response: '',
      language: 'en',
    })
  );

  assert.deepEqual(result, {
    intent: 'conversation_transform',
    purpose: 'general',
    contactNeed: 'none',
    task: 'shorten_previous_answer',
    response: '',
    language: 'en',
    languageRequest: 'none',
    answerLanguage: '',
  });
});

test('intent parser accepts canonical purpose independent of visitor language', () => {
  const result = parseIntentResponse(
    JSON.stringify({
      intent: 'rag_question',
      purpose: 'capability_evaluation',
      response: '',
      language: 'zh-CN',
    })
  );

  assert.equal(result.purpose, 'capability_evaluation');
  assert.equal(result.language, 'zh-CN');
});

test('intent parser accepts known contact needs and defaults the rest to none', () => {
  const parse = (contactNeed: unknown) =>
    parseIntentResponse(JSON.stringify({ intent: 'rag_question', contactNeed, response: '', language: 'es' })).contactNeed;

  assert.equal(parse('careers'), 'careers');
  assert.equal(parse('book_everything'), 'none');
  assert.equal(parse(undefined), 'none');
});

test('retrieval plan parser accepts known categories and defaults the rest to general', () => {
  const parse = (category: unknown) =>
    parseRetrievalPlan(JSON.stringify({ questions: [{ query: 'q', mode: 'direct_evidence', category }] })).category;

  assert.equal(parse('careers'), 'careers');
  assert.equal(parse('hiring'), 'general');
  assert.equal(parse(undefined), 'general');
});

test('intent parser defaults malformed transform tasks to simplification', () => {
  const result = parseIntentResponse(
    JSON.stringify({
      intent: 'conversation_transform',
      task: 'unknown_task',
      response: '',
      language: 'en',
    })
  );

  assert.equal(result.task, 'simplify_previous_answer');
});
