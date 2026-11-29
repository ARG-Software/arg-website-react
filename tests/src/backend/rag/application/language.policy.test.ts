import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveLanguagePolicy } from '../../../../../src/backend/rag/domain/assistant/languagepolicy.js';

test('language policy answers in the detected language when nothing is requested', () => {
  assert.deepEqual(
    resolveLanguagePolicy({ detectedLanguage: 'pt-PT', languageRequest: 'none', answerLanguage: '' }),
    { responseLanguage: 'pt-PT', preferenceAction: 'none' }
  );
});

test('language policy saves a language requested from now on', () => {
  assert.deepEqual(
    resolveLanguagePolicy({ detectedLanguage: 'en', languageRequest: 'always', answerLanguage: 'ja' }),
    { responseLanguage: 'ja', preferenceAction: 'set', preferredLanguage: 'ja' }
  );
});

test('language policy uses a one-off language without saving it', () => {
  assert.deepEqual(
    resolveLanguagePolicy({
      detectedLanguage: 'en',
      preferredLanguage: 'fr',
      languageRequest: 'once',
      answerLanguage: 'es',
    }),
    { responseLanguage: 'es', preferenceAction: 'none' }
  );
});

test('language policy uses the saved preference when there is no explicit change', () => {
  assert.equal(
    resolveLanguagePolicy({
      detectedLanguage: 'en',
      preferredLanguage: 'es',
      languageRequest: 'none',
      answerLanguage: '',
    }).responseLanguage,
    'es'
  );
});

test('language policy clears the saved preference and answers in the detected language', () => {
  assert.deepEqual(
    resolveLanguagePolicy({
      detectedLanguage: 'en',
      preferredLanguage: 'es',
      languageRequest: 'clear',
      answerLanguage: '',
    }),
    { responseLanguage: 'en', preferenceAction: 'clear' }
  );
});
