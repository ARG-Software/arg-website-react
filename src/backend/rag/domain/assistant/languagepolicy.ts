import type { LanguageRequest } from '../conversation/questionintent.types.js';

export type LanguagePreferenceAction = 'none' | 'set' | 'clear';

export interface ILanguagePolicyResult {
  responseLanguage: string;
  preferenceAction: LanguagePreferenceAction;
  preferredLanguage?: string;
}

// The intent classifier reads the message in any language; this decides which language answers and what to remember.
export function resolveLanguagePolicy({
  detectedLanguage,
  preferredLanguage,
  languageRequest,
  answerLanguage,
}: {
  detectedLanguage: string;
  preferredLanguage?: string;
  languageRequest: LanguageRequest;
  answerLanguage: string;
}): ILanguagePolicyResult {
  if (languageRequest === 'clear') {
    return { responseLanguage: detectedLanguage, preferenceAction: 'clear' };
  }

  if (answerLanguage && languageRequest === 'always') {
    return { responseLanguage: answerLanguage, preferenceAction: 'set', preferredLanguage: answerLanguage };
  }

  if (answerLanguage && languageRequest === 'once') {
    return { responseLanguage: answerLanguage, preferenceAction: 'none' };
  }

  return { responseLanguage: preferredLanguage || detectedLanguage, preferenceAction: 'none' };
}
